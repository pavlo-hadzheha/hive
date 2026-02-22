// Piece types enum
export const PieceType = Object.freeze({
  QUEEN: 'Queen',
  ANT: 'Ant',
  SPIDER: 'Spider',
  GRASSHOPPER: 'Grasshopper',
  STAG_BEETLE: 'StagBeetle',
  LADYBUG: 'Ladybug',
  MOSQUITO: 'Mosquito',
})

// Game status enum
export const GameStatus = Object.freeze({
  PLAYING: 'playing',
  WIN: 'win',
  DRAW: 'draw',
})

// Player colors
export const PLAYER_COLORS = ['#f5e6c8', '#2a2a2a']

// Starting pieces inventory (per player)
export const STARTING_PIECES = [
  { type: PieceType.QUEEN, count: 1 },
  { type: PieceType.ANT, count: 3 },
  { type: PieceType.GRASSHOPPER, count: 3 },
  { type: PieceType.SPIDER, count: 2 },
  { type: PieceType.STAG_BEETLE, count: 2 },
  { type: PieceType.LADYBUG, count: 1 },
  { type: PieceType.MOSQUITO, count: 1 },
]

// Hex geometry
export const HEX_SIZE = 48
export const HEX_SIDES = 6
export const HEX_ANGLE = Math.PI / 3
export const WHEEL_SENSITIVITY = 1

// Stack rendering offsets
export const STACKED_X_OFFSET_MULTIPLIER = 2
export const STACKED_Y_OFFSET_MULTIPLIER = -2

// Dark theme — board
export const BOARD_BG_COLOR = '#1a1a2e'
export const GRID_HEX_COLOR = '#2a2a3e'
export const GRID_HEX_ALT_COLOR = '#252540'
export const GRID_HEX_STROKE = '#3a3a5e'
export const ORIGIN_HEX_COLOR = '#4a3a1e'

// Dark theme — panel
export const PANEL_BG_COLOR = '#16162a'
export const PANEL_HEX_COLOR = '#1e1e36'
export const PANEL_HEX_ALT_COLOR = '#1a1a30'

// Highlights
export const AVAILABLE_MOVE_HEX_COLOR = 'rgba(0, 255, 128, 0.25)'
export const AVAILABLE_MOVE_HOVER_COLOR = 'rgba(0, 255, 128, 0.5)'

// Piece emoji icons
export const PIECE_ICONS = Object.freeze({
  [PieceType.QUEEN]: '\u{1F451}',
  [PieceType.ANT]: '\u{1F41C}',
  [PieceType.SPIDER]: '\u{1F577}\uFE0F',
  [PieceType.GRASSHOPPER]: '\u{1F997}',
  [PieceType.STAG_BEETLE]: '\u{1FAB2}',
  [PieceType.LADYBUG]: '\u{1F41E}',
  [PieceType.MOSQUITO]: '\u{1F99F}',
})

// Piece 3D gradient colors [innerColor, outerColor] per player
export const PIECE_GRADIENT_COLORS = [
  ['#fff8e8', '#c8b080'],
  ['#5a5a5a', '#1a1a1a'],
]

// Move timeout (online play)
export const MOVE_TIMEOUT_MS = 60_000

// Axial directions for hex neighbor calculation
export const AXIAL_DIRECTIONS = [
  [0, -1],
  [1, -1],
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
]

// Adjacent axial directions lookup
export const ADJACENT_AXIAL_DIRECTIONS = {
  '0,-1': [[-1, 0], [1, -1]],
  '1,-1': [[0, -1], [1, 0]],
  '1,0': [[1, -1], [0, 1]],
  '0,1': [[1, 0], [-1, 1]],
  '-1,1': [[0, 1], [-1, 0]],
  '-1,0': [[0, -1], [-1, 1]],
}
