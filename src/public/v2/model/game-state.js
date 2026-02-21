import { createPlayerPieces } from './piece.js'
import { PLAYER_COLORS, GameStatus } from '../utils/constants.js'
import { isNeighbor } from './hex-grid.js'
import { groupBy, maxBy } from '../utils/helpers.js'

/**
 * Create a fresh game state
 */
export function createGameState() {
  return {
    boardPieces: [],
    player1Hand: createPlayerPieces(PLAYER_COLORS[0]),
    player2Hand: createPlayerPieces(PLAYER_COLORS[1]),
    currentPlayer: 0,
    turnNumber: 1,
    player1Turns: 0,
    player2Turns: 0,
    status: GameStatus.PLAYING,
    winner: null,
  }
}

/**
 * Get the hand for a given player index (0 or 1)
 */
export function getHand(state, playerIdx) {
  return playerIdx === 0 ? state.player1Hand : state.player2Hand
}

/**
 * Check if a board position is occupied
 */
export function isOccupied(state, col, row) {
  return state.boardPieces.some((p) => p.col === col && p.row === row)
}

/**
 * Get the top piece at a position (highest stackIndex)
 */
export function getPieceAt(state, col, row) {
  const piecesHere = state.boardPieces.filter((p) => p.col === col && p.row === row)
  if (piecesHere.length === 0) return null
  return maxBy(piecesHere, 'stackIndex')
}

/**
 * Get all pieces at a position
 */
export function getPiecesAt(state, col, row) {
  return state.boardPieces.filter((p) => p.col === col && p.row === row)
}

/**
 * Get neighbor pieces of a cell (visible only by default)
 */
export function getNeighborPieces(state, col, row, visibleOnly = true) {
  const pieces = visibleOnly ? getVisiblePieces(state) : state.boardPieces
  return pieces.filter((p) => isNeighbor(p.col, p.row, col, row))
}

/**
 * Get all visible pieces (top of each stack)
 */
export function getVisiblePieces(state) {
  const byPos = groupBy(state.boardPieces, (p) => `${p.col},${p.row}`)
  return Object.values(byPos).map((stack) => maxBy(stack, 'stackIndex'))
}

/**
 * Find a piece by ID across board and both hands
 */
export function findPieceById(state, pieceId) {
  const onBoard = state.boardPieces.find((p) => p.id === pieceId)
  if (onBoard) return { piece: onBoard, location: 'board' }

  const inHand1 = state.player1Hand.find((p) => p.id === pieceId)
  if (inHand1) return { piece: inHand1, location: 'hand', playerIdx: 0 }

  const inHand2 = state.player2Hand.find((p) => p.id === pieceId)
  if (inHand2) return { piece: inHand2, location: 'hand', playerIdx: 1 }

  return null
}

/**
 * Serialize game state to JSON string
 */
export function serialize(state) {
  return JSON.stringify(state)
}

/**
 * Deserialize JSON string to game state
 */
export function deserialize(json) {
  return JSON.parse(json)
}

/**
 * Deep clone a game state
 */
export function cloneState(state) {
  return JSON.parse(JSON.stringify(state))
}
