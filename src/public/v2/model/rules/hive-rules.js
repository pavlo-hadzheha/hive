import { isNeighbor, getNeighborPositions } from '../hex-grid.js'
import { PLAYER_COLORS, PieceType } from '../../utils/constants.js'

/**
 * Check if the hive is still connected after (optionally) excluding a piece.
 * Returns true if connected, false if disconnected.
 */
export function isHiveConnected(state, excludePieceId = null) {
  const pieces = excludePieceId != null
    ? state.boardPieces.filter((p) => p.id !== excludePieceId)
    : state.boardPieces

  if (pieces.length < 2) return true

  const visited = new Set()
  const queue = [pieces[0]]

  while (queue.length) {
    const { col, row, id } = queue.shift()
    if (visited.has(id)) continue
    visited.add(id)

    for (const piece of pieces) {
      if (
        !visited.has(piece.id) &&
        (isNeighbor(piece.col, piece.row, col, row) || (piece.col === col && piece.row === row))
      ) {
        queue.push(piece)
      }
    }
  }

  return visited.size === pieces.length
}

/**
 * Check win condition: a queen is surrounded when all 6 neighbors are occupied
 * Returns { winner: 0|1|null, isDraw: boolean }
 */
export function checkWinCondition(state) {
  const queens = []

  for (let playerIdx = 0; playerIdx < 2; playerIdx++) {
    const color = PLAYER_COLORS[playerIdx]
    const queen = state.boardPieces.find((p) => p.type === PieceType.QUEEN && p.color === color)
    if (queen) {
      queens.push({ playerIdx, queen })
    }
  }

  const surrounded = []
  for (const { playerIdx, queen } of queens) {
    const neighbors = getNeighborPositions(queen.col, queen.row)
    const allOccupied = neighbors.every(([col, row]) =>
      state.boardPieces.some((p) => p.col === col && p.row === row)
    )
    if (allOccupied) {
      surrounded.push(playerIdx)
    }
  }

  if (surrounded.length === 2) {
    return { winner: null, isDraw: true }
  }

  if (surrounded.length === 1) {
    // The winner is the OTHER player (whose queen is NOT surrounded)
    const loser = surrounded[0]
    return { winner: loser === 0 ? 1 : 0, isDraw: false }
  }

  return { winner: null, isDraw: false }
}
