import { PieceType, PLAYER_COLORS } from '../../utils/constants.js'
import { getNeighborPositions, isNeighbor } from '../hex-grid.js'
import { isOccupied, getVisiblePieces } from '../game-state.js'

/**
 * Get available positions where a player can place a new piece.
 * After each player's 1st piece, restrict to positions adjacent ONLY to same-color pieces.
 */
export function getAvailablePlacementPositions(state, playerIndex) {
  // First piece of the game goes at origin
  if (state.boardPieces.length === 0) {
    return [[0, 0]]
  }

  // Second piece (opponent's first): adjacent to any existing piece
  if (state.boardPieces.length === 1) {
    const piece = state.boardPieces[0]
    return getNeighborPositions(piece.col, piece.row).filter(
      ([col, row]) => !isOccupied(state, col, row)
    )
  }

  // After first moves: only adjacent to own color, not adjacent to opponent color
  // Use only top pieces of each stack (a Beetle on top masks the color beneath)
  const playerColor = PLAYER_COLORS[playerIndex]
  const visiblePieces = getVisiblePieces(state)
  const adjacentCells = new Set()

  // Gather all unoccupied neighbors of own-color visible pieces
  for (const piece of visiblePieces) {
    if (piece.color !== playerColor) continue
    const neighbors = getNeighborPositions(piece.col, piece.row)
    for (const [col, row] of neighbors) {
      if (!isOccupied(state, col, row)) {
        adjacentCells.add(`${col},${row}`)
      }
    }
  }

  // Filter out positions adjacent to opponent's visible pieces
  return Array.from(adjacentCells)
    .map((coord) => coord.split(',').map(Number))
    .filter(([col, row]) => {
      return !visiblePieces.some(
        (p) => p.color !== playerColor && isNeighbor(p.col, p.row, col, row)
      )
    })
}

/**
 * Check if placement is valid for a specific position
 */
export function isValidPlacement(state, col, row, playerIndex) {
  if (isOccupied(state, col, row)) return false
  const validPositions = getAvailablePlacementPositions(state, playerIndex)
  return validPositions.some(([c, r]) => c === col && r === row)
}

/**
 * Returns true if player must place their queen this turn (4th turn, queen not yet placed)
 */
export function mustPlaceQueen(state, playerIndex) {
  const playerTurns = playerIndex === 0 ? state.player1Turns : state.player2Turns
  if (playerTurns < 3) return false

  return !hasQueenOnBoard(state, playerIndex)
}

/**
 * Check if a player's queen is on the board
 */
export function hasQueenOnBoard(state, playerIndex) {
  const playerColor = PLAYER_COLORS[playerIndex]
  return state.boardPieces.some((p) => p.type === PieceType.QUEEN && p.color === playerColor)
}
