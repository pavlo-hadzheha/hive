import { PieceType, STARTING_PIECES } from '../utils/constants.js'

let nextId = 0

export function resetPieceIdCounter() {
  nextId = 0
}

/**
 * Create a piece data object
 */
export function createPiece(type, color) {
  return {
    id: nextId++,
    type,
    color,
    col: 0,
    row: 0,
    stackIndex: 0,
    deployed: false,
  }
}

/**
 * Create a full set of pieces for one player
 */
export function createPlayerPieces(color) {
  const pieces = []
  for (const { type, count } of STARTING_PIECES) {
    for (let i = 0; i < count; i++) {
      pieces.push(createPiece(type, color))
    }
  }
  return pieces
}

/**
 * Get the display label for a piece type
 */
export function getPieceLabel(type) {
  switch (type) {
    case PieceType.QUEEN: return 'Queen'
    case PieceType.ANT: return 'Ant'
    case PieceType.SPIDER: return 'Spider'
    case PieceType.GRASSHOPPER: return 'Hopper'
    case PieceType.STAG_BEETLE: return 'Stag'
    case PieceType.LADYBUG: return 'Ladybug'
    case PieceType.MOSQUITO: return 'Mosquito'
    default: return type
  }
}
