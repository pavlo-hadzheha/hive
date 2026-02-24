import { GameStatus } from '../utils/constants.js'
import { fastCloneState } from './ai-engine.js'
import { showAlert, AlertType } from '../ui/alert.js'

/**
 * AI Controller — wraps GameController to add AI opponent behavior.
 * Follows the same pattern as NetworkController: stores original method refs,
 * wraps placePiece/movePiece to block human moves on AI turn, and executes
 * AI moves via the original unwrapped methods.
 */
export class AIController {
  constructor(gameController, onStatusChange) {
    this.gc = gameController
    this.onStatusChange = onStatusChange

    this.status = 'idle' // idle | setup | thinking | playing
    this.aiPlayerIndex = null // 0 or 1
    this.difficulty = 'medium'
    this.worker = null

    // Setup overlay state
    this.selectedColor = 0 // 0 = player wants white (AI is 1), 1 = player wants black (AI is 0)
    this.selectedDifficulty = 'medium'

    // Store original prototype methods
    this._origPlacePiece = gameController.placePiece
    this._origMovePiece = gameController.movePiece
  }

  get isActive() {
    return this.status === 'thinking' || this.status === 'playing'
  }

  get isSetup() {
    return this.status === 'setup'
  }

  /**
   * Enter setup mode (show overlay)
   */
  enterSetup() {
    this.status = 'setup'
    this.selectedColor = 0
    this.selectedDifficulty = 'medium'
    this.onStatusChange()
  }

  /**
   * Cancel setup, return to idle
   */
  cancelSetup() {
    this.status = 'idle'
    this.onStatusChange()
  }

  /**
   * Start the AI game with selected settings
   */
  start() {
    // Guard: don't start if methods are already wrapped (e.g., by NetworkController)
    if (this.gc.placePiece !== this._origPlacePiece) {
      showAlert('Cannot start AI while online game is active', AlertType.WARNING)
      return
    }

    // AI player index is opposite of what human selected
    this.aiPlayerIndex = this.selectedColor === 0 ? 1 : 0
    this.difficulty = this.selectedDifficulty

    // Reset game
    this.gc.reset()

    // Wrap methods
    this._wrapMethods()

    // Spawn worker
    this.worker = new Worker(
      new URL('./ai-worker.js', import.meta.url),
      { type: 'module' }
    )

    this.worker.onmessage = (e) => {
      this._handleWorkerMessage(e.data)
    }

    this.worker.onerror = () => {
      showAlert('AI error occurred', AlertType.WARNING)
      this.stop()
    }

    this.status = 'playing'
    this.onStatusChange()

    // If AI goes first, trigger its move
    if (this.gc.state.currentPlayer === this.aiPlayerIndex) {
      this._requestAIMove()
    }
  }

  /**
   * Stop AI game, clean up
   */
  stop() {
    if (this.worker) {
      this.worker.terminate()
      this.worker = null
    }
    this._unwrapMethods()
    this.status = 'idle'
    this.aiPlayerIndex = null
    this.onStatusChange()
  }

  /**
   * Request AI to compute its next move
   */
  _requestAIMove() {
    if (!this.worker) return
    if (this.gc.state.status !== GameStatus.PLAYING) return

    this.status = 'thinking'
    this.onStatusChange()

    const state = fastCloneState(this.gc.state)
    this.worker.postMessage({
      type: 'compute',
      state,
      aiPlayerIndex: this.aiPlayerIndex,
      difficulty: this.difficulty,
    })
  }

  /**
   * Handle response from the AI worker
   */
  _handleWorkerMessage(data) {
    // Guard: game may have ended or been stopped while AI was thinking
    if (this.status !== 'thinking') return
    if (this.gc.state.status !== GameStatus.PLAYING) {
      this.status = 'playing'
      this.onStatusChange()
      return
    }

    // Small delay for natural feel
    const delay = 300 + Math.random() * 300
    setTimeout(() => {
      if (this.status !== 'thinking') return

      if (data.type === 'move') {
        if (data.action === 'place') {
          this._origPlacePiece.call(this.gc, data.pieceId, data.col, data.row)
        } else if (data.action === 'move') {
          this._origMovePiece.call(this.gc, data.pieceId, data.col, data.row)
        }
      } else if (data.type === 'pass') {
        // AI has no moves — advance turn manually
        this._passTurn()
      }

      this.status = 'playing'
      this.onStatusChange()
    }, delay)
  }

  /**
   * Pass the AI's turn when it has no legal moves
   */
  _passTurn() {
    this.gc.passTurn()
    showAlert('AI has no valid moves — turn passed', AlertType.INFO)
  }

  /**
   * Wrap GameController methods to block human moves on AI's turn
   */
  _wrapMethods() {
    const self = this
    const gc = this.gc

    gc.placePiece = function (pieceId, col, row) {
      if (gc.state.currentPlayer === self.aiPlayerIndex) {
        return { success: false, reason: "It's the AI's turn" }
      }
      const result = self._origPlacePiece.call(gc, pieceId, col, row)
      if (result.success) {
        // After human move, check if game is still going and trigger AI
        if (gc.state.status === GameStatus.PLAYING && gc.state.currentPlayer === self.aiPlayerIndex) {
          self._requestAIMove()
        }
      }
      return result
    }

    gc.movePiece = function (pieceId, destCol, destRow) {
      if (gc.state.currentPlayer === self.aiPlayerIndex) {
        return { success: false, reason: "It's the AI's turn" }
      }
      const result = self._origMovePiece.call(gc, pieceId, destCol, destRow)
      if (result.success) {
        if (gc.state.status === GameStatus.PLAYING && gc.state.currentPlayer === self.aiPlayerIndex) {
          self._requestAIMove()
        }
      }
      return result
    }
  }

  /**
   * Restore original GameController methods
   */
  _unwrapMethods() {
    this.gc.placePiece = this._origPlacePiece
    this.gc.movePiece = this._origMovePiece
  }
}
