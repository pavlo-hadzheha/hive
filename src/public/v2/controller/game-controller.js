import { createGameState, findPieceById, getHand, isOccupied, getPiecesAt, serialize, deserialize } from '../model/game-state.js'
import { resetPieceIdCounter } from '../model/piece.js'
import { getAvailableMoves, getAvailablePlacementPositions, mustPlaceQueen, hasQueenOnBoard, isHiveConnected, checkWinCondition } from '../model/rules/index.js'
import { PLAYER_COLORS, GameStatus, PieceType } from '../utils/constants.js'

export class GameController {
  constructor(onStateChange) {
    this.state = createGameState()
    this.onStateChange = onStateChange || (() => {})
  }

  /**
   * Place a piece from hand onto the board
   */
  placePiece(pieceId, col, row) {
    const found = findPieceById(this.state, pieceId)
    if (!found || found.location !== 'hand') {
      return { success: false, reason: 'Piece not found in hand' }
    }

    const { piece, playerIdx } = found
    if (playerIdx !== this.state.currentPlayer) {
      return { success: false, reason: 'Not your turn' }
    }

    // Check queen deadline: must place queen if 4th turn
    if (mustPlaceQueen(this.state, playerIdx) && piece.type !== PieceType.QUEEN) {
      return { success: false, reason: 'Must place queen by turn 4' }
    }

    if (isOccupied(this.state, col, row)) {
      return { success: false, reason: 'Position is occupied' }
    }

    const validPositions = getAvailablePlacementPositions(this.state, playerIdx)
    const isValid = validPositions.some(([c, r]) => c === col && r === row)
    if (!isValid) {
      return { success: false, reason: 'Invalid placement position' }
    }

    // Remove from hand
    const hand = getHand(this.state, playerIdx)
    const handIdx = hand.findIndex((p) => p.id === pieceId)
    hand.splice(handIdx, 1)

    // Place on board
    piece.col = col
    piece.row = row
    piece.stackIndex = 0
    piece.deployed = true
    this.state.boardPieces.push(piece)

    // Sort board pieces
    this.#sortBoardPieces()

    // Check win
    this.#checkAndUpdateWin()

    // Advance turn
    this.#advanceTurn()

    this.onStateChange('place')
    return { success: true }
  }

  /**
   * Move a piece already on the board
   */
  movePiece(pieceId, destCol, destRow) {
    const found = findPieceById(this.state, pieceId)
    if (!found || found.location !== 'board') {
      return { success: false, reason: 'Piece not found on board' }
    }

    const { piece } = found
    const playerIdx = PLAYER_COLORS.indexOf(piece.color)
    if (playerIdx !== this.state.currentPlayer) {
      return { success: false, reason: 'Not your turn' }
    }

    // Must have queen on board before moving
    if (!hasQueenOnBoard(this.state, playerIdx)) {
      return { success: false, reason: 'Must place queen before moving pieces' }
    }

    // Temporarily remove piece to check connectivity and moves
    const boardIdx = this.state.boardPieces.findIndex((p) => p.id === pieceId)
    this.state.boardPieces.splice(boardIdx, 1)

    // Check hive connectivity without this piece
    if (!isHiveConnected(this.state)) {
      // Put it back
      this.state.boardPieces.splice(boardIdx, 0, piece)
      return { success: false, reason: 'Moving this piece would disconnect the hive' }
    }

    // Get available moves (piece is already removed from state)
    const moves = getAvailableMoves(this.state, piece)
    const isValid = moves.some(([c, r]) => c === destCol && r === destRow)

    if (!isValid) {
      // Put it back
      this.state.boardPieces.splice(boardIdx, 0, piece)
      return { success: false, reason: 'Invalid move' }
    }

    // Handle stacking (StagBeetle, Mosquito copying StagBeetle)
    const piecesAtDest = getPiecesAt(this.state, destCol, destRow)
    if (piecesAtDest.length > 0) {
      // Stack on top
      const maxStack = Math.max(...piecesAtDest.map((p) => p.stackIndex))
      piece.stackIndex = maxStack + 1
    } else {
      piece.stackIndex = 0
    }

    // Update piece position
    piece.col = destCol
    piece.row = destRow
    this.state.boardPieces.push(piece)

    // Update stack indices for pieces that were under this piece at old position
    // (no need — they keep their stackIndex)

    // Sort board pieces
    this.#sortBoardPieces()

    // Check win
    this.#checkAndUpdateWin()

    // Advance turn
    this.#advanceTurn()

    this.onStateChange('move')
    return { success: true }
  }

  /**
   * Get valid moves for a piece (for UI highlighting)
   */
  getMovesForPiece(pieceId) {
    const found = findPieceById(this.state, pieceId)
    if (!found) return []

    if (found.location === 'hand') {
      return getAvailablePlacementPositions(this.state, found.playerIdx)
    }

    const { piece } = found
    const playerIdx = PLAYER_COLORS.indexOf(piece.color)

    // Must have queen on board before moving
    if (!hasQueenOnBoard(this.state, playerIdx)) return []

    // Temporarily remove piece to check connectivity
    const boardIdx = this.state.boardPieces.findIndex((p) => p.id === pieceId)
    this.state.boardPieces.splice(boardIdx, 1)

    if (!isHiveConnected(this.state)) {
      this.state.boardPieces.splice(boardIdx, 0, piece)
      return []
    }

    const moves = getAvailableMoves(this.state, piece)

    // Re-insert the piece
    this.state.boardPieces.splice(boardIdx, 0, piece)

    return moves
  }

  /**
   * Get placement positions for current player
   */
  getPlacementPositions() {
    return getAvailablePlacementPositions(this.state, this.state.currentPlayer)
  }

  reset() {
    resetPieceIdCounter()
    this.state = createGameState()
    this.onStateChange('reset')
  }

  save() {
    return serialize(this.state)
  }

  load(json) {
    this.state = deserialize(json)
    this.onStateChange('load')
  }

  /**
   * Pass the current player's turn (no legal moves available)
   */
  passTurn() {
    this.#advanceTurn()
    this.onStateChange('move')
  }

  #advanceTurn() {
    if (this.state.currentPlayer === 0) {
      this.state.player1Turns++
    } else {
      this.state.player2Turns++
    }
    this.state.currentPlayer = this.state.currentPlayer === 0 ? 1 : 0
    this.state.turnNumber++
  }

  #checkAndUpdateWin() {
    const result = checkWinCondition(this.state)
    if (result.isDraw) {
      this.state.status = GameStatus.DRAW
      this.state.winner = null
    } else if (result.winner !== null) {
      this.state.status = GameStatus.WIN
      this.state.winner = result.winner
    }
  }

  #sortBoardPieces() {
    this.state.boardPieces.sort((a, b) => a.stackIndex - b.stackIndex)
  }
}
