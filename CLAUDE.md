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
Express static file server + WebSocket server (ws library). WebSocket multiplayer is stubbed but not yet implemented. Serves `src/public/` as static files.

### Client (`src/public/`)
All game logic runs client-side using ES modules loaded via `<script type="module">` tags. Single `<canvas>` element (1300x800) renders everything.

### Class Hierarchy

```
EventEmitter
├── Board              — hex grid rendering, coordinate conversion, mouse event system
│   ├── Hive           — main game board with piece placement/movement logic, drag & drop
│   └── ControlPanel   — side panel showing undeployed pieces, drag to board
└── Button             — UI buttons (zoom +/-, reset view)

Hex                    — base hexagon drawing primitive
└── Insect             — base game piece with movement validation
    ├── Queen          — uses default 1-tile movement
    ├── Ant            — unlimited sliding movement (BFS)
    ├── Spider         — exactly 3-tile sliding movement
    ├── Grasshooper    — jumps over pieces in straight lines
    ├── StagBeetle     — 1-tile movement, can stack on top of others
    ├── Ladybug        — moves 2 on top of hive + 1 down
    └── Mosquito       — copies movement of adjacent pieces
```

### Coordinate Systems
The board uses **offset coordinates** (col, row) for grid positions and converts to **axial coordinates** (q, r) for hex math (neighbor calculation, adjacency). Key conversion methods are static on `Board`: `offsetToAxial()`, `axialToOffset()`, `getNeighborPositions()`, `isNeighbor()`.

Canvas pixel coordinates are converted to/from board coordinates via `boardToCanvasCoords()` and `canvasToBoardCoords()` on Board instances.

### Event System
`EventEmitter` (publish/subscribe) is used by `Board` and `Button`. Board events are defined in `BoardEvents` (e.g., `board:piece:dragstart`, `board:mousedown`). Hive subscribes to these events in `init()` to handle piece selection, dragging, and placement.

### Game Flow
- `main.js` creates a `Hive` (which contains the `Board` and `ControlPanel`), two `Player` instances, and a `Game`
- `Game.start()` calls `Hive.init()` which sets up canvas event listeners
- Pieces are dragged from the `ControlPanel` onto the `Hive` board
- Each `Insect` subclass implements `getAvailableMoves(board)` to enforce movement rules
- `Hive.getAvailablePlacementPositions()` determines valid positions for new pieces
- `Hive.isHiveDisconnected()` enforces the one-hive rule (all pieces must stay connected)

### Key Conventions
- All client JS uses ES module imports/exports (no bundler)
- JSDoc type annotations are used throughout (no TypeScript)
- `Constants` class holds all magic numbers and configuration values
- `Pocket` class exists but is unused (superseded by `ControlPanel`)
- `Player` class is a stub — game turn logic is not yet implemented
