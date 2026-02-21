import { PieceType, AXIAL_DIRECTIONS } from '../../utils/constants.js'
import { offsetToAxial, axialToOffset, getNeighborPositions, getAdjacentDirections } from '../hex-grid.js'
import { isOccupied, getNeighborPieces } from '../game-state.js'
import { uniqBy } from '../../utils/helpers.js'

/**
 * Check if a one-tile move is valid (sliding gate check)
 */
export function isValidOneTileMove(state, destCol, destRow, origCol, origRow, piece, canStack = false) {
  const [axialOrigCol, axialOrigRow] = offsetToAxial(origCol, origRow)

  const adjacentDirs = getAdjacentDirections(origCol, origRow, destCol, destRow, true)
  if (!adjacentDirs || adjacentDirs.length === 0) return false

  if (canStack && piece.stackIndex > 0) return true

  const validNeighborDirs = adjacentDirs.filter(([dx, dy]) => {
    const [nx, ny] = axialToOffset(axialOrigCol + dx, axialOrigRow + dy)
    return isOccupied(state, nx, ny) || (canStack && isOccupied(state, destCol, destRow))
  })

  if (canStack || !isOccupied(state, destCol, destRow)) {
    if (canStack) return validNeighborDirs.length > 0
    return validNeighborDirs.length === 1
  }

  return false
}

/**
 * Queen moves: 1-tile slide
 */
export function getQueenMoves(state, piece) {
  const neighbors = getNeighborPositions(piece.col, piece.row)
  return neighbors.filter(([col, row]) =>
    isValidOneTileMove(state, col, row, piece.col, piece.row, piece)
  )
}

/**
 * Ant moves: unlimited sliding (BFS)
 */
export function getAntMoves(state, piece) {
  const visited = new Set()
  visited.add(`${piece.col},${piece.row}`)

  let currentPositions = [[piece.col, piece.row]]
  const validMoves = []

  while (currentPositions.length > 0) {
    const nextPositions = []

    for (const [x, y] of currentPositions) {
      const neighbors = getNeighborPositions(x, y)

      const valid = neighbors.filter(([nx, ny]) => {
        if (visited.has(`${nx},${ny}`)) return false
        return isValidOneTileMove(state, nx, ny, x, y, piece)
      })

      for (const [nx, ny] of valid) {
        validMoves.push([nx, ny])
        visited.add(`${nx},${ny}`)
        nextPositions.push([nx, ny])
      }
    }

    currentPositions = nextPositions
  }

  return validMoves
}

/**
 * Spider moves: exactly 3-step BFS
 */
export function getSpiderMoves(state, piece) {
  const visited = new Set()
  visited.add(`${piece.col},${piece.row}`)

  let currentPositions = [[piece.col, piece.row]]

  for (let step = 1; step <= 3; step++) {
    const nextPositions = []

    for (const [x, y] of currentPositions) {
      const neighbors = getNeighborPositions(x, y).filter(([nx, ny]) => {
        if (visited.has(`${nx},${ny}`)) return false
        return isValidOneTileMove(state, nx, ny, x, y, piece)
      })

      for (const [nx, ny] of neighbors) {
        visited.add(`${nx},${ny}`)
        nextPositions.push([nx, ny])
      }
    }

    currentPositions = nextPositions

    if (step === 3) {
      return currentPositions
    }
  }

  return []
}

/**
 * Grasshopper moves: ray cast in 6 directions, jump over pieces
 */
export function getGrasshopperMoves(state, piece) {
  const validMoves = []
  const [startQ, startR] = offsetToAxial(piece.col, piece.row)

  for (const [dq, dr] of AXIAL_DIRECTIONS) {
    let q = startQ + dq
    let r = startR + dr

    const [nextX, nextY] = axialToOffset(q, r)
    if (!isOccupied(state, nextX, nextY)) continue

    let foundLanding = false
    while (!foundLanding) {
      q += dq
      r += dr
      const [landX, landY] = axialToOffset(q, r)
      if (!isOccupied(state, landX, landY)) {
        validMoves.push([landX, landY])
        foundLanding = true
      }
    }
  }

  return validMoves
}

/**
 * Stag Beetle moves: 1-tile with stacking allowed
 */
export function getStagBeetleMoves(state, piece) {
  const neighbors = getNeighborPositions(piece.col, piece.row)
  return neighbors.filter(([x, y]) =>
    isValidOneTileMove(state, x, y, piece.col, piece.row, piece, true)
  )
}

/**
 * Ladybug moves: 2 on top of hive + 1 down
 */
export function getLadybugMoves(state, piece) {
  const visited = new Set()
  const startPos = [piece.col, piece.row]
  visited.add(`${startPos[0]},${startPos[1]}`)

  // First move: onto an occupied neighbor
  const firstMovePositions = getNeighborPositions(startPos[0], startPos[1]).filter(([nx, ny]) => {
    if (!isOccupied(state, nx, ny)) return false
    return isValidOneTileMove(state, nx, ny, startPos[0], startPos[1], piece, true)
  })

  // Second move: to another occupied neighbor (not start)
  const secondMovePositions = []
  for (const [x, y] of firstMovePositions) {
    const secondNeighbors = getNeighborPositions(x, y).filter(([nx, ny]) => {
      if (!isOccupied(state, nx, ny)) return false
      if (nx === startPos[0] && ny === startPos[1]) return false
      return true
    })
    for (const [nx, ny] of secondNeighbors) {
      secondMovePositions.push([nx, ny])
    }
  }

  // Third move: down to an unoccupied neighbor that has other neighbors
  const validMoves = []
  for (const [x, y] of secondMovePositions) {
    const thirdNeighbors = getNeighborPositions(x, y).filter(([nx, ny]) => {
      if (isOccupied(state, nx, ny)) return false
      const hasNeighbors = getNeighborPieces(state, nx, ny).length > 0
      if (!hasNeighbors) return false
      const posKey = `${nx},${ny}`
      if (visited.has(posKey)) return false
      return true
    })

    for (const [nx, ny] of thirdNeighbors) {
      validMoves.push([nx, ny])
      visited.add(`${nx},${ny}`)
    }
  }

  return validMoves
}

/**
 * Mosquito moves: copies movement of adjacent pieces' types
 */
export function getMosquitoMoves(state, piece) {
  // If stacked, act as Stag Beetle
  if (piece.stackIndex > 0) {
    return getStagBeetleMoves(state, piece)
  }

  const neighborInsects = getNeighborPieces(state, piece.col, piece.row, true)
  const allMoves = []
  const processedTypes = new Set()

  for (const neighbor of neighborInsects) {
    if (neighbor.type === PieceType.MOSQUITO) continue

    if (!processedTypes.has(neighbor.type)) {
      processedTypes.add(neighbor.type)
      const moves = getMovesForType(state, piece, neighbor.type)
      allMoves.push(...moves)
    }
  }

  return uniqBy(allMoves, (move) => move.join(','))
}

/**
 * Get moves for a piece as if it were a given type
 */
function getMovesForType(state, piece, type) {
  switch (type) {
    case PieceType.QUEEN: return getQueenMoves(state, piece)
    case PieceType.ANT: return getAntMoves(state, piece)
    case PieceType.SPIDER: return getSpiderMoves(state, piece)
    case PieceType.GRASSHOPPER: return getGrasshopperMoves(state, piece)
    case PieceType.STAG_BEETLE: return getStagBeetleMoves(state, piece)
    case PieceType.LADYBUG: return getLadybugMoves(state, piece)
    case PieceType.MOSQUITO: return getMosquitoMoves(state, piece)
    default: return []
  }
}

/**
 * Dispatch to the correct movement function based on piece type
 */
export function getAvailableMoves(state, piece) {
  return getMovesForType(state, piece, piece.type)
}
