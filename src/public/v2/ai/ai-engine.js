import { PieceType, PLAYER_COLORS, GameStatus } from '../utils/constants.js'
import { getNeighborPositions, isNeighbor } from '../model/hex-grid.js'
import { getAvailableMoves } from '../model/rules/movement.js'
import { getAvailablePlacementPositions, mustPlaceQueen, hasQueenOnBoard } from '../model/rules/placement.js'
import { isHiveConnected, checkWinCondition } from '../model/rules/hive-rules.js'
import { getPiecesAt, getHand } from '../model/game-state.js'

/**
 * Deep clone a game state without JSON overhead.
 * Pieces are flat objects so a manual clone is ~3-5x faster than JSON.parse/stringify.
 */
export function fastCloneState(state) {
  const clonePiece = (p) => ({
    id: p.id,
    type: p.type,
    color: p.color,
    col: p.col,
    row: p.row,
    stackIndex: p.stackIndex,
    deployed: p.deployed,
  })

  return {
    boardPieces: state.boardPieces.map(clonePiece),
    player1Hand: state.player1Hand.map(clonePiece),
    player2Hand: state.player2Hand.map(clonePiece),
    currentPlayer: state.currentPlayer,
    turnNumber: state.turnNumber,
    player1Turns: state.player1Turns,
    player2Turns: state.player2Turns,
    status: state.status,
    winner: state.winner,
  }
}

/**
 * Enumerate all legal moves for a player: placements + board movements.
 * Deduplicates placements of same-type pieces (placing Ant #1 vs Ant #2 at same spot is identical).
 */
export function getAllMoves(state, playerIdx) {
  const moves = []
  const hand = getHand(state, playerIdx)

  // Placement moves (deduplicated by type)
  if (hand.length > 0) {
    const positions = getAvailablePlacementPositions(state, playerIdx)
    const forceQueen = mustPlaceQueen(state, playerIdx)
    const seenTypes = new Set()

    for (const piece of hand) {
      if (forceQueen && piece.type !== PieceType.QUEEN) continue
      if (seenTypes.has(piece.type)) continue
      seenTypes.add(piece.type)

      for (const [col, row] of positions) {
        moves.push({ action: 'place', pieceId: piece.id, col, row, type: piece.type })
      }
    }
  }

  // Board movement moves (only if queen is on board)
  if (hasQueenOnBoard(state, playerIdx)) {
    const playerColor = PLAYER_COLORS[playerIdx]
    const playerPieces = state.boardPieces.filter((p) => p.color === playerColor)

    for (const piece of playerPieces) {
      // Only top pieces can move
      const piecesAtPos = getPiecesAt(state, piece.col, piece.row)
      const maxStack = Math.max(...piecesAtPos.map((p) => p.stackIndex))
      if (piece.stackIndex < maxStack) continue

      // Temporarily remove piece to check connectivity
      const boardIdx = state.boardPieces.indexOf(piece)
      state.boardPieces.splice(boardIdx, 1)

      if (!isHiveConnected(state)) {
        state.boardPieces.splice(boardIdx, 0, piece)
        continue
      }

      const destinations = getAvailableMoves(state, piece)

      // Restore piece
      state.boardPieces.splice(boardIdx, 0, piece)

      for (const [col, row] of destinations) {
        moves.push({ action: 'move', pieceId: piece.id, col, row, type: piece.type })
      }
    }
  }

  return moves
}

/**
 * Apply a move to a state (mutates it). State should already be cloned.
 * Simplified version of GameController logic without validation.
 */
export function applyMove(state, move) {
  if (move.action === 'place') {
    const hand = getHand(state, state.currentPlayer)
    const handIdx = hand.findIndex((p) => p.id === move.pieceId)
    const piece = hand[handIdx]
    hand.splice(handIdx, 1)

    piece.col = move.col
    piece.row = move.row
    piece.stackIndex = 0
    piece.deployed = true
    state.boardPieces.push(piece)
  } else {
    // move action
    const boardIdx = state.boardPieces.findIndex((p) => p.id === move.pieceId)
    const piece = state.boardPieces[boardIdx]
    state.boardPieces.splice(boardIdx, 1)

    const piecesAtDest = getPiecesAt(state, move.col, move.row)
    if (piecesAtDest.length > 0) {
      piece.stackIndex = Math.max(...piecesAtDest.map((p) => p.stackIndex)) + 1
    } else {
      piece.stackIndex = 0
    }

    piece.col = move.col
    piece.row = move.row
    state.boardPieces.push(piece)
  }

  // Sort board pieces by stack
  state.boardPieces.sort((a, b) => a.stackIndex - b.stackIndex)

  // Check win
  const result = checkWinCondition(state)
  if (result.isDraw) {
    state.status = GameStatus.DRAW
    state.winner = null
  } else if (result.winner !== null) {
    state.status = GameStatus.WIN
    state.winner = result.winner
  }

  // Advance turn
  if (state.currentPlayer === 0) {
    state.player1Turns++
  } else {
    state.player2Turns++
  }
  state.currentPlayer = state.currentPlayer === 0 ? 1 : 0
  state.turnNumber++
}

/**
 * Heuristic evaluation of a game state from the AI player's perspective.
 * Positive = good for AI, negative = good for opponent.
 */
export function evaluate(state, aiPlayerIdx) {
  const oppIdx = 1 - aiPlayerIdx
  const aiColor = PLAYER_COLORS[aiPlayerIdx]
  const oppColor = PLAYER_COLORS[oppIdx]

  // Terminal states
  if (state.status === GameStatus.WIN) {
    return state.winner === aiPlayerIdx ? 100000 : -100000
  }
  if (state.status === GameStatus.DRAW) {
    return 0
  }

  let score = 0

  // --- Queen safety (highest weight) ---
  const aiQueen = state.boardPieces.find((p) => p.type === PieceType.QUEEN && p.color === aiColor)
  const oppQueen = state.boardPieces.find((p) => p.type === PieceType.QUEEN && p.color === oppColor)

  if (oppQueen) {
    const oppQueenNeighbors = getNeighborPositions(oppQueen.col, oppQueen.row)
    const oppOccupied = oppQueenNeighbors.filter(([c, r]) =>
      state.boardPieces.some((p) => p.col === c && p.row === r)
    ).length
    score += oppOccupied * 50 // surrounding opponent queen is very good
  }

  if (aiQueen) {
    const aiQueenNeighbors = getNeighborPositions(aiQueen.col, aiQueen.row)
    const aiOccupied = aiQueenNeighbors.filter(([c, r]) =>
      state.boardPieces.some((p) => p.col === c && p.row === r)
    ).length
    score -= aiOccupied * 50 // our queen being surrounded is very bad
  }

  // --- Piece mobility ---
  const aiPiecesOnBoard = state.boardPieces.filter((p) => p.color === aiColor)
  const oppPiecesOnBoard = state.boardPieces.filter((p) => p.color === oppColor)

  // Count movable pieces (cheaper than counting all moves)
  if (hasQueenOnBoard(state, aiPlayerIdx)) {
    let aiMovable = 0
    for (const piece of aiPiecesOnBoard) {
      const piecesAt = getPiecesAt(state, piece.col, piece.row)
      const maxStack = Math.max(...piecesAt.map((p) => p.stackIndex))
      if (piece.stackIndex < maxStack) continue

      const idx = state.boardPieces.indexOf(piece)
      if (idx === -1) continue
      state.boardPieces.splice(idx, 1)
      const connected = isHiveConnected(state)
      state.boardPieces.splice(idx, 0, piece)
      if (connected) aiMovable++
    }
    score += aiMovable * 5
  }

  if (hasQueenOnBoard(state, oppIdx)) {
    let oppMovable = 0
    for (const piece of oppPiecesOnBoard) {
      const piecesAt = getPiecesAt(state, piece.col, piece.row)
      const maxStack = Math.max(...piecesAt.map((p) => p.stackIndex))
      if (piece.stackIndex < maxStack) continue

      const idx = state.boardPieces.indexOf(piece)
      if (idx === -1) continue
      state.boardPieces.splice(idx, 1)
      const connected = isHiveConnected(state)
      state.boardPieces.splice(idx, 0, piece)
      if (connected) oppMovable++
    }
    score -= oppMovable * 5
  }

  // --- Piece development ---
  const aiHand = getHand(state, aiPlayerIdx)
  const oppHand = getHand(state, oppIdx)
  score += (oppHand.length - aiHand.length) * 3

  // --- Queen placement bonus ---
  if (aiQueen) score += 10
  if (!oppQueen) score += 10

  // --- Key piece bonuses ---
  // Ants are very powerful (high mobility)
  const aiAnts = aiPiecesOnBoard.filter((p) => p.type === PieceType.ANT).length
  const oppAnts = oppPiecesOnBoard.filter((p) => p.type === PieceType.ANT).length
  score += (aiAnts - oppAnts) * 4

  // Stag beetles are strong for pinning
  const aiStags = aiPiecesOnBoard.filter((p) => p.type === PieceType.STAG_BEETLE).length
  const oppStags = oppPiecesOnBoard.filter((p) => p.type === PieceType.STAG_BEETLE).length
  score += (aiStags - oppStags) * 3

  return score
}

/**
 * Order moves to improve alpha-beta pruning.
 * Prioritizes: moves near opponent queen > queen escape > ant moves > placements > others
 */
function orderMoves(moves, state, aiPlayerIdx) {
  const oppIdx = 1 - aiPlayerIdx
  const oppColor = PLAYER_COLORS[oppIdx]
  const aiColor = PLAYER_COLORS[aiPlayerIdx]
  const oppQueen = state.boardPieces.find((p) => p.type === PieceType.QUEEN && p.color === oppColor)
  const aiQueen = state.boardPieces.find((p) => p.type === PieceType.QUEEN && p.color === aiColor)

  return moves.map((move) => {
    let priority = 0

    // Moves adjacent to opponent queen are high priority
    if (oppQueen && isNeighbor(move.col, move.row, oppQueen.col, oppQueen.row)) {
      priority += 100
    }

    // Moving our queen away from danger
    if (aiQueen && move.action === 'move' && move.type === PieceType.QUEEN) {
      const aiQueenNeighbors = getNeighborPositions(aiQueen.col, aiQueen.row)
      const currentSurround = aiQueenNeighbors.filter(([c, r]) =>
        state.boardPieces.some((p) => p.col === c && p.row === r)
      ).length
      if (currentSurround >= 3) {
        priority += 80
      }
    }

    // Ant and ladybug moves are generally good
    if (move.type === PieceType.ANT) priority += 30
    if (move.type === PieceType.LADYBUG) priority += 25
    if (move.type === PieceType.STAG_BEETLE) priority += 20

    // Placements slightly lower priority than movements
    if (move.action === 'place') priority += 10

    return { move, priority }
  })
    .sort((a, b) => b.priority - a.priority)
    .map((m) => m.move)
}

/**
 * Minimax with alpha-beta pruning.
 */
export function minimax(state, depth, alpha, beta, maximizing, aiPlayerIdx) {
  if (depth === 0 || state.status !== GameStatus.PLAYING) {
    return evaluate(state, aiPlayerIdx)
  }

  const currentPlayerIdx = state.currentPlayer
  const moves = getAllMoves(state, currentPlayerIdx)

  // No moves available — pass turn
  if (moves.length === 0) {
    const clone = fastCloneState(state)
    // Advance turn without a move
    if (clone.currentPlayer === 0) clone.player1Turns++
    else clone.player2Turns++
    clone.currentPlayer = 1 - clone.currentPlayer
    clone.turnNumber++
    return minimax(clone, depth - 1, alpha, beta, !maximizing, aiPlayerIdx)
  }

  const orderedMoves = orderMoves(moves, state, aiPlayerIdx)

  if (maximizing) {
    let maxEval = -Infinity
    for (const move of orderedMoves) {
      const clone = fastCloneState(state)
      applyMove(clone, move)
      const eval_ = minimax(clone, depth - 1, alpha, beta, false, aiPlayerIdx)
      maxEval = Math.max(maxEval, eval_)
      alpha = Math.max(alpha, eval_)
      if (beta <= alpha) break
    }
    return maxEval
  } else {
    let minEval = Infinity
    for (const move of orderedMoves) {
      const clone = fastCloneState(state)
      applyMove(clone, move)
      const eval_ = minimax(clone, depth - 1, alpha, beta, true, aiPlayerIdx)
      minEval = Math.min(minEval, eval_)
      beta = Math.min(beta, eval_)
      if (beta <= alpha) break
    }
    return minEval
  }
}

/**
 * Find the best move for the AI player.
 * @param {object} state - current game state
 * @param {number} aiPlayerIdx - 0 or 1
 * @param {'easy'|'medium'|'hard'} difficulty
 * @returns {{ action, pieceId, col, row } | null} best move or null for pass
 */
export function findBestMove(state, aiPlayerIdx, difficulty) {
  const moves = getAllMoves(state, aiPlayerIdx)
  if (moves.length === 0) return null

  const depthMap = { easy: 1, medium: 2, hard: 3 }
  const depth = depthMap[difficulty] || 2

  if (difficulty === 'hard') {
    return iterativeDeepeningSearch(state, moves, aiPlayerIdx, depth)
  }

  // Score all moves
  const scored = []
  for (const move of moves) {
    const clone = fastCloneState(state)
    applyMove(clone, move)
    const score = minimax(clone, depth - 1, -Infinity, Infinity, false, aiPlayerIdx)
    scored.push({ move, score })
  }

  scored.sort((a, b) => b.score - a.score)

  // Easy mode: pick randomly among top 3
  if (difficulty === 'easy') {
    const top = scored.slice(0, Math.min(3, scored.length))
    const pick = top[Math.floor(Math.random() * top.length)]
    return pick.move
  }

  return scored[0].move
}

/**
 * Iterative deepening search with time limit for hard mode.
 */
function iterativeDeepeningSearch(state, moves, aiPlayerIdx, maxDepth) {
  const TIME_LIMIT = 3000 // 3 seconds
  const startTime = Date.now()
  let bestMove = moves[0]

  const orderedMoves = orderMoves(moves, state, aiPlayerIdx)

  for (let d = 1; d <= maxDepth; d++) {
    let bestScore = -Infinity
    let depthBestMove = orderedMoves[0]

    for (const move of orderedMoves) {
      if (Date.now() - startTime > TIME_LIMIT) {
        return bestMove // return best from previous completed depth
      }

      const clone = fastCloneState(state)
      applyMove(clone, move)
      const score = minimax(clone, d - 1, -Infinity, Infinity, false, aiPlayerIdx)

      if (score > bestScore) {
        bestScore = score
        depthBestMove = move
      }
    }

    bestMove = depthBestMove
  }

  return bestMove
}
