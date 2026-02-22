import express from "express";
import http from "http";
import { WebSocketServer } from "ws";
import path from "path";
import { fileURLToPath } from "url";
import pino from "pino";
import pinoHttp from "pino-http";

const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  ...(process.env.NODE_ENV !== "production" && {
    transport: { target: "pino-pretty" },
  }),
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

app.use(pinoHttp({
  logger,
  serializers: {
    req(req) {
      return { method: req.method, url: req.url };
    },
    res(res) {
      return { statusCode: res.statusCode };
    },
  },
}));
app.use(express.static(path.join(__dirname, "public")));

const wss = new WebSocketServer({ server });

// --- Matchmaking & Relay state ---
const MOVE_TIMEOUT_MS = 60_000;
const waitingQueue = []; // FIFO queue of sockets waiting for a match
const rooms = new Map(); // roomId → { sockets: [ws|null, ws|null], playerIds: [string, string], moveDeadline: number|null, reconnectTimer: timerId|null }
const socketToRoom = new Map(); // ws → { roomId, playerIndex }
const playerIdToRoom = new Map(); // playerId → { roomId, playerIndex }
let nextRoomId = 1;

function generatePlayerId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function destroyRoom(roomId) {
  const room = rooms.get(roomId);
  if (!room) return;
  if (room.reconnectTimer) clearTimeout(room.reconnectTimer);
  for (const pid of room.playerIds) {
    playerIdToRoom.delete(pid);
  }
  for (const sock of room.sockets) {
    if (sock) socketToRoom.delete(sock);
  }
  rooms.delete(roomId);
  logger.info({ roomId }, "Room destroyed");
}

function cleanupSocket(ws) {
  // Remove from queue
  const queueIdx = waitingQueue.indexOf(ws);
  if (queueIdx !== -1) {
    waitingQueue.splice(queueIdx, 1);
  }

  // Handle room disconnect with reconnect grace period
  const info = socketToRoom.get(ws);
  if (info) {
    const { roomId, playerIndex } = info;
    const room = rooms.get(roomId);
    socketToRoom.delete(ws);
    if (room) {
      room.sockets[playerIndex] = null;

      const otherIdx = playerIndex === 0 ? 1 : 0;
      const otherSocket = room.sockets[otherIdx];

      // Calculate grace period from remaining move time
      let gracePeriod = MOVE_TIMEOUT_MS;
      if (room.moveDeadline) {
        gracePeriod = Math.max(0, room.moveDeadline - Date.now());
      }

      // Notify opponent that player is reconnecting (not gone yet)
      if (otherSocket) {
        send(otherSocket, { type: "game:opponent_reconnecting" });
      }

      logger.info({ roomId, playerIndex, gracePeriod }, "Player disconnected, starting reconnect grace period");

      // Clear any existing reconnect timer (e.g. if both players disconnect simultaneously)
      if (room.reconnectTimer) clearTimeout(room.reconnectTimer);

      // Start grace timer — if player doesn't reconnect in time, destroy room
      room.reconnectTimer = setTimeout(() => {
        room.reconnectTimer = null;
        if (otherSocket && otherSocket.readyState === otherSocket.OPEN) {
          send(otherSocket, { type: "game:opponent_disconnected" });
        }
        destroyRoom(roomId);
      }, gracePeriod);
    }
  }
}

wss.on("connection", (ws) => {
  logger.info("Client connected");

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      logger.warn("Received invalid JSON from client");
      return;
    }

    switch (msg.type) {
      case "queue:join": {
        if (socketToRoom.has(ws)) return; // already in a game

        if (waitingQueue.includes(ws)) return; // already in queue

        // Try to match with the first waiting player
        let matched = null;
        while (waitingQueue.length > 0) {
          const candidate = waitingQueue.shift();
          if (candidate.readyState !== candidate.OPEN) {
            logger.debug("Discarding stale socket from queue");
            continue;
          }
          matched = candidate;
          break;
        }

        if (!matched) {
          waitingQueue.push(ws);
          send(ws, { type: "queue:waiting" });
          logger.info({ waiting: waitingQueue.length, connected: wss.clients.size, inGame: rooms.size * 2 }, "Player joined queue, waiting for opponent");
        } else {
          // Match found
          const roomId = String(nextRoomId++);
          const playerId0 = generatePlayerId();
          const playerId1 = generatePlayerId();
          const room = { sockets: [matched, ws], playerIds: [playerId0, playerId1], moveDeadline: null, reconnectTimer: null };
          rooms.set(roomId, room);
          socketToRoom.set(matched, { roomId, playerIndex: 0 });
          socketToRoom.set(ws, { roomId, playerIndex: 1 });
          playerIdToRoom.set(playerId0, { roomId, playerIndex: 0 });
          playerIdToRoom.set(playerId1, { roomId, playerIndex: 1 });

          send(matched, { type: "game:matched", roomId, playerIndex: 0, playerId: playerId0 });
          send(ws, { type: "game:matched", roomId, playerIndex: 1, playerId: playerId1 });

          logger.info({ roomId, waiting: waitingQueue.length, connected: wss.clients.size, inGame: rooms.size * 2 }, "Players matched, game starting");
        }
        break;
      }

      case "queue:leave": {
        const idx = waitingQueue.indexOf(ws);
        if (idx !== -1) {
          waitingQueue.splice(idx, 1);
          logger.info({ waiting: waitingQueue.length }, "Player left queue");
        }
        break;
      }

      case "game:action": {
        // Validate message shape (see src/public/v2/network/protocol.js)
        if (
          (msg.action !== "place" && msg.action !== "move") ||
          typeof msg.pieceId !== "number" ||
          typeof msg.col !== "number" ||
          typeof msg.row !== "number"
        ) return;

        const info = socketToRoom.get(ws);
        if (!info) return;
        const room = rooms.get(info.roomId);
        if (!room) return;

        // Track move deadline for reconnect grace period
        room.moveDeadline = Date.now() + MOVE_TIMEOUT_MS;

        const otherIdx = info.playerIndex === 0 ? 1 : 0;
        const otherSocket = room.sockets[otherIdx];
        if (otherSocket) {
          send(otherSocket, { type: "game:action", action: msg.action, pieceId: msg.pieceId, col: msg.col, row: msg.row });
          logger.debug({ roomId: info.roomId, action: msg.action, pieceId: msg.pieceId, col: msg.col, row: msg.row }, "Relaying game action");
        }
        break;
      }

      case "game:timeout": {
        const info = socketToRoom.get(ws);
        if (!info) return;
        const room = rooms.get(info.roomId);
        if (!room) return;
        const otherIdx = info.playerIndex === 0 ? 1 : 0;
        const otherSocket = room.sockets[otherIdx];
        if (otherSocket) {
          send(otherSocket, { type: "game:opponent_timed_out" });
        }
        destroyRoom(info.roomId);
        logger.info({ roomId: info.roomId }, "Player timed out");
        break;
      }

      case "game:resign": {
        const info = socketToRoom.get(ws);
        if (!info) return;
        const room = rooms.get(info.roomId);
        if (!room) return;
        const otherIdx = info.playerIndex === 0 ? 1 : 0;
        const otherSocket = room.sockets[otherIdx];
        if (otherSocket) {
          send(otherSocket, { type: "game:opponent_resigned" });
        }
        destroyRoom(info.roomId);
        logger.info({ roomId: info.roomId }, "Player resigned");
        break;
      }

      case "game:reconnect": {
        const { playerId } = msg;
        if (!playerId) return;

        const roomInfo = playerIdToRoom.get(playerId);
        if (!roomInfo) {
          send(ws, { type: "game:reconnect_failed" });
          logger.info("Reconnect failed: no room found for playerId");
          break;
        }

        const { roomId, playerIndex } = roomInfo;
        const room = rooms.get(roomId);
        if (!room) {
          playerIdToRoom.delete(playerId);
          send(ws, { type: "game:reconnect_failed" });
          logger.info({ roomId }, "Reconnect failed: room no longer exists");
          break;
        }

        // Replace the null socket slot with the new connection
        room.sockets[playerIndex] = ws;
        socketToRoom.set(ws, { roomId, playerIndex });

        // Clear the reconnect grace timer
        if (room.reconnectTimer) {
          clearTimeout(room.reconnectTimer);
          room.reconnectTimer = null;
        }

        // Send reconnected info to the reconnecting player
        send(ws, {
          type: "game:reconnected",
          roomId,
          playerIndex,
          moveDeadline: room.moveDeadline,
        });

        // Notify the opponent
        const otherIdx = playerIndex === 0 ? 1 : 0;
        const otherSocket = room.sockets[otherIdx];
        if (otherSocket) {
          send(otherSocket, { type: "game:opponent_reconnected" });
        }

        logger.info({ roomId, playerIndex }, "Player reconnected");
        break;
      }
    }
  });

  ws.on("close", () => {
    logger.info("Client disconnected");
    cleanupSocket(ws);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  logger.info(`Server is running on http://localhost:${PORT}`);
});
