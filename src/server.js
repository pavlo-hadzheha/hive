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
const waitingQueue = []; // FIFO queue of sockets waiting for a match
const rooms = new Map(); // roomId → { sockets: [ws0, ws1] }
const socketToRoom = new Map(); // ws → { roomId, playerIndex }
let nextRoomId = 1;

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function cleanupSocket(ws) {
  // Remove from queue
  const queueIdx = waitingQueue.indexOf(ws);
  if (queueIdx !== -1) {
    waitingQueue.splice(queueIdx, 1);
  }

  // Remove from room
  const info = socketToRoom.get(ws);
  if (info) {
    const { roomId, playerIndex } = info;
    const room = rooms.get(roomId);
    if (room) {
      const otherIdx = playerIndex === 0 ? 1 : 0;
      const otherSocket = room.sockets[otherIdx];
      if (otherSocket) {
        send(otherSocket, { type: "game:opponent_disconnected" });
        socketToRoom.delete(otherSocket);
      }
      rooms.delete(roomId);
    }
    socketToRoom.delete(ws);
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
          const room = { sockets: [matched, ws] };
          rooms.set(roomId, room);
          socketToRoom.set(matched, { roomId, playerIndex: 0 });
          socketToRoom.set(ws, { roomId, playerIndex: 1 });

          send(matched, { type: "game:matched", roomId, playerIndex: 0 });
          send(ws, { type: "game:matched", roomId, playerIndex: 1 });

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
          socketToRoom.delete(otherSocket);
        }
        rooms.delete(info.roomId);
        socketToRoom.delete(ws);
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
          socketToRoom.delete(otherSocket);
        }
        rooms.delete(info.roomId);
        socketToRoom.delete(ws);
        logger.info({ roomId: info.roomId }, "Player resigned");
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
