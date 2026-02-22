# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a browser-based implementation of the **Hive** board game — a two-player strategy game where insect pieces are placed and moved on a hexagonal grid. The game uses HTML5 Canvas for rendering and WebSockets (planned) for multiplayer.

## Commands

- **Dev server (with auto-reload):** `npm run dev`
- **Start server:** `npm start`
- Server runs on `http://localhost:3001` by default (configurable via `PORT` env var)

There are no tests, linting, or build steps configured.

## Architecture

### Server (`src/server.js`)
Express static file server + WebSocket relay server (ws library). Serves `src/public/` as static files. Handles matchmaking (pairing two players) and relaying move actions between paired clients. The server does **not** validate game rules — both clients run identical `GameController` logic and stay in sync via deterministic action replay.

### Client — Two Versions

There are two client implementations under `src/public/`:

- **v1** (`src/public/js/`) — Original OOP architecture (legacy)
- **v2** (`src/public/v2/`) — Refactored MVC architecture (active development)

Both use ES modules loaded via `<script type="module">` and render on a single `<canvas>` element.

---

### V2 Architecture (`src/public/v2/`) — Active

Clean MVC separation with pure functions and plain data objects (no class inheritance for game pieces).

```
model/
├── game-state.js      — centralized state object + query functions
├── piece.js           — piece factory functions (plain data, no classes)
├── hex-grid.js        — coordinate math (offset↔axial, neighbors, pixel conversion)
└── rules/
    ├── placement.js   — valid placement positions, queen placement rule
    ├── movement.js    — per-piece movement functions (queen, ant, spider, etc.)
    └── hive-rules.js  — one-hive connectivity check, win condition

controller/
├── game-controller.js — game orchestration: placePiece(), movePiece(), turn advancement
└── drag-controller.js — canvas mouse events, drag state, UI interaction bridge

renderer/
├── board-renderer.js  — main board drawing, view transform (pan/zoom), coordinate conversion
├── control-panel-renderer.js — side panel with undeployed piece inventory
├── piece-renderer.js  — individual piece drawing (3D hex + emoji icon)
├── hex.js             — low-level hexagon drawing primitives
├── button-renderer.js — button drawing
└── alert-renderer.js  — toast notification drawing

ui/
├── button.js          — button data model
└── alert.js           — alert queue with fade animation

network/
├── network-controller.js — WebSocket client, matchmaking, GameController method wrapping for online play
└── protocol.js           — message type constants shared between client modules

utils/
├── constants.js       — all magic numbers, enums (PieceType, GameStatus), colors
├── event-emitter.js   — pub/sub (available but unused in v2)
└── helpers.js         — groupBy(), maxBy(), uniqBy()
```

**Data flow (local):** User input → `DragController` → `GameController` mutates state → `onStateChange` callback → `saveState()` + `scheduleRedraw()` → renderers query state and draw.

**Data flow (online):** Same as local, but `NetworkController` wraps `GameController.placePiece/movePiece` to (1) reject moves when it's not the local player's turn, and (2) send successful moves over WebSocket to the opponent. Incoming opponent moves call the original unwrapped methods directly.

**Key design decisions:**
- Game state is a single plain object; rules are pure functions that query it
- Pieces are plain data objects created by factory functions (not class instances)
- Full canvas redraw each frame via `requestAnimationFrame()` (no incremental updates)
- State persisted to localStorage via `GameController.saveState()`/`loadState()`

---

### V1 Architecture (`src/public/js/`) — Legacy

OOP with class inheritance and EventEmitter pub/sub throughout.

```
EventEmitter
├── Board              — hex grid rendering, coordinate conversion, mouse event system
│   ├── Hive           — main game board with piece placement/movement logic, drag & drop
│   └── ControlPanel   — side panel showing undeployed pieces, drag to board
└── Button             — UI buttons (zoom +/-, reset view)

Hex                    — base hexagon drawing primitive
└── Insect             — base game piece with movement validation
    ├── Queen, Ant, Spider, Grasshooper, StagBeetle, Ladybug, Mosquito
```

### Coordinate Systems (both versions)
The board uses **offset coordinates** (col, row) for storage and converts to **axial coordinates** (q, r) for hex math (neighbor calculation, adjacency). Canvas pixel coordinates are converted to/from board coordinates via `boardToCanvasCoords()` and `canvasToBoardCoords()`.

### Key Conventions
- All client JS uses ES module imports/exports (no bundler)
- JSDoc type annotations are used throughout (no TypeScript)
- `Constants` holds all magic numbers and configuration values
- V1: `Pocket` class exists but is unused (superseded by `ControlPanel`); `Player` class is a stub

---

### WebSocket Protocol

All messages are JSON with a `type` field. The server is a stateless relay — it pairs players and forwards moves without understanding game rules.

**Server state (in-memory):** `waitingSocket` (single queued player), `rooms` Map (roomId → two sockets), `socketToRoom` Map (reverse lookup).

**Client → Server:**

| Type | Payload | Description |
|------|---------|-------------|
| `queue:join` | — | Join matchmaking queue |
| `queue:leave` | — | Leave queue |
| `game:action` | `{ action: "place"\|"move", pieceId, col, row }` | Send a move to relay to opponent |
| `game:resign` | — | Forfeit the game |

**Server → Client:**

| Type | Payload | Description |
|------|---------|-------------|
| `queue:waiting` | — | Confirmed in queue |
| `game:matched` | `{ roomId, playerIndex }` | Paired with opponent; playerIndex is 0 or 1 |
| `game:action` | `{ action, pieceId, col, row }` | Opponent's move (forwarded as-is) |
| `game:opponent_disconnected` | — | Opponent's WebSocket closed |
| `game:opponent_resigned` | — | Opponent forfeited |

**Connection lifecycle:** Connect → `queue:join` → wait/match → exchange `game:action` messages → disconnect/resign cleans up room.

**Piece ID determinism:** `resetPieceIdCounter()` is called on `GameController.reset()` so both clients generate identical piece IDs when starting a matched game.
