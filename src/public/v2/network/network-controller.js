import {
  MSG_QUEUE_JOIN,
  MSG_QUEUE_LEAVE,
  MSG_GAME_ACTION,
  MSG_GAME_RESIGN,
  MSG_GAME_TIMEOUT,
  MSG_GAME_RECONNECT,
  MSG_QUEUE_WAITING,
  MSG_GAME_MATCHED,
  MSG_GAME_OPPONENT_DISCONNECTED,
  MSG_GAME_OPPONENT_RESIGNED,
  MSG_GAME_OPPONENT_TIMED_OUT,
  MSG_GAME_RECONNECTED,
  MSG_GAME_RECONNECT_FAILED,
  MSG_GAME_OPPONENT_RECONNECTING,
  MSG_GAME_OPPONENT_RECONNECTED,
} from './protocol.js'
import { showAlert, AlertType } from '../ui/alert.js'
import { MOVE_TIMEOUT_MS } from '../utils/constants.js'

const SESSION_KEY = 'hive-v2-online-session'

/**
 * Manages WebSocket connection and bridges network ↔ GameController.
 * Wraps gameController.placePiece / movePiece to add turn enforcement and network relay.
 */
export class NetworkController {
  constructor(gameController, onStatusChange) {
    this.gc = gameController
    this.onStatusChange = onStatusChange

    this.ws = null
    this.status = 'disconnected' // disconnected | connecting | queued | playing
    this.localPlayerIndex = null
    this.roomId = null
    this._playerId = null

    // Store references to prototype methods for wrapping/unwrapping
    this._origPlacePiece = gameController.placePiece
    this._origMovePiece = gameController.movePiece

    this._moveTimerId = null
    this._moveDeadline = null // timestamp when current turn expires
  }

  get isOnline() {
    return this.status === 'queued' || this.status === 'playing'
  }

  connect() {
    if (this.ws) return

    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${protocol}//${location.host}`

    this.status = 'connecting'
    this.onStatusChange()

    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      this.joinQueue()
    }

    this.ws.onmessage = (event) => {
      let msg
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }
      this._handleMessage(msg)
    }

    this.ws.onerror = () => {
      showAlert('Connection failed', AlertType.WARNING)
    }

    this.ws.onclose = () => {
      if (!this.ws) return // already cleaned up via disconnect()
      this._unwrapMethods()
      this.ws = null
      // If we were playing, keep session data so page reload can reconnect
      if (this.status !== 'playing') {
        this.status = 'disconnected'
        this.localPlayerIndex = null
        this.roomId = null
        this._playerId = null
      }
      this.onStatusChange()
    }
  }

  disconnect() {
    this._clearMoveTimer()
    this._unwrapMethods()
    this._clearSession()
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.status = 'disconnected'
    this.localPlayerIndex = null
    this.roomId = null
    this._playerId = null
    this.onStatusChange()
  }

  joinQueue() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    this._send({ type: MSG_QUEUE_JOIN })
  }

  leaveQueue() {
    if (!this.ws) return
    this._send({ type: MSG_QUEUE_LEAVE })
    this.disconnect()
  }

  resign() {
    if (!this.ws) return
    this._send({ type: MSG_GAME_RESIGN })
    this.disconnect()
  }

  /**
   * Attempt to reconnect to an existing game after a page refresh.
   * Returns true if a session was found and reconnection is being attempted.
   */
  reconnect() {
    const session = this._loadSession()
    if (!session) return false

    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${protocol}//${location.host}`

    this.status = 'connecting'
    this.onStatusChange()

    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      this._send({ type: MSG_GAME_RECONNECT, playerId: session.playerId })
    }

    this.ws.onmessage = (event) => {
      let msg
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }
      this._handleMessage(msg)
    }

    this.ws.onerror = () => {
      showAlert('Reconnection failed', AlertType.WARNING)
    }

    this.ws.onclose = () => {
      if (!this.ws) return
      this._unwrapMethods()
      this.ws = null
      if (this.status !== 'playing') {
        this._clearSession()
        this.status = 'disconnected'
        this.localPlayerIndex = null
        this.roomId = null
        this._playerId = null
      }
      this.onStatusChange()
    }

    return true
  }

  hasSession() {
    return this._loadSession() !== null
  }

  getRemainingTime() {
    if (!this._moveDeadline) return null
    return Math.max(0, this._moveDeadline - Date.now())
  }

  _startMoveTimer() {
    this._clearMoveTimer()
    this._moveDeadline = Date.now() + MOVE_TIMEOUT_MS
    this._moveTimerId = setTimeout(() => {
      if (this.status !== 'playing') return
      const isLocalTurn = this.gc.state.currentPlayer === this.localPlayerIndex
      if (isLocalTurn) {
        // Local player ran out of time — notify opponent and disconnect
        this._send({ type: MSG_GAME_TIMEOUT })
        showAlert('You ran out of time!', AlertType.WARNING)
        this.disconnect()
      }
    }, MOVE_TIMEOUT_MS)
  }

  _clearMoveTimer() {
    if (this._moveTimerId !== null) {
      clearTimeout(this._moveTimerId)
      this._moveTimerId = null
    }
    this._moveDeadline = null
  }

  _send(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg))
    }
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case MSG_QUEUE_WAITING:
        this.status = 'queued'
        this.onStatusChange()
        break

      case MSG_GAME_MATCHED:
        this.roomId = msg.roomId
        this.localPlayerIndex = msg.playerIndex
        this._playerId = msg.playerId

        // Reset game for fresh synced state
        this.gc.reset()

        // Wrap methods to add network behavior
        this._wrapMethods()

        this.status = 'playing'
        this._saveSession()
        this.onStatusChange()
        this._startMoveTimer()
        break

      case MSG_GAME_ACTION:
        // Opponent's move — apply directly using original methods
        if (msg.action === 'place') {
          this._origPlacePiece.call(this.gc, msg.pieceId, msg.col, msg.row)
        } else if (msg.action === 'move') {
          this._origMovePiece.call(this.gc, msg.pieceId, msg.col, msg.row)
        }
        this._startMoveTimer()
        break

      case MSG_GAME_OPPONENT_DISCONNECTED:
        showAlert('Opponent disconnected', AlertType.WARNING)
        this.disconnect()
        break

      case MSG_GAME_OPPONENT_RESIGNED:
        showAlert('Opponent resigned', AlertType.WARNING)
        this.disconnect()
        break

      case MSG_GAME_OPPONENT_TIMED_OUT:
        showAlert('Opponent ran out of time — you win!', AlertType.SUCCESS)
        this.disconnect()
        break

      case MSG_GAME_RECONNECTED:
        // Successfully reconnected to existing game
        this.roomId = msg.roomId
        this.localPlayerIndex = msg.playerIndex
        this._playerId = this._loadSession()?.playerId ?? null

        // Wrap methods for online play
        this._wrapMethods()

        this.status = 'playing'
        this.onStatusChange()

        // Restore move timer from server-provided deadline
        if (msg.moveDeadline) {
          const remaining = Math.max(0, msg.moveDeadline - Date.now())
          this._clearMoveTimer()
          this._moveDeadline = msg.moveDeadline
          this._moveTimerId = setTimeout(() => {
            if (this.status !== 'playing') return
            const isLocalTurn = this.gc.state.currentPlayer === this.localPlayerIndex
            if (isLocalTurn) {
              this._send({ type: MSG_GAME_TIMEOUT })
              showAlert('You ran out of time!', AlertType.WARNING)
              this.disconnect()
            }
          }, remaining)
        } else {
          this._startMoveTimer()
        }

        showAlert('Reconnected!', AlertType.SUCCESS)
        break

      case MSG_GAME_RECONNECT_FAILED:
        this._clearSession()
        this.status = 'disconnected'
        this.localPlayerIndex = null
        this.roomId = null
        this._playerId = null
        this.onStatusChange()
        showAlert('Could not reconnect to game', AlertType.WARNING)
        break

      case MSG_GAME_OPPONENT_RECONNECTING:
        showAlert('Opponent reconnecting...', AlertType.INFO)
        break

      case MSG_GAME_OPPONENT_RECONNECTED:
        showAlert('Opponent reconnected', AlertType.SUCCESS)
        break
    }
  }

  _wrapMethods() {
    const self = this
    const gc = this.gc

    gc.placePiece = function (pieceId, col, row) {
      // Defense-in-depth: DragController also blocks interaction on opponent's turn
      if (gc.state.currentPlayer !== self.localPlayerIndex) {
        return { success: false, reason: "It's your opponent's turn" }
      }
      const result = self._origPlacePiece.call(gc, pieceId, col, row)
      if (result.success) {
        self._send({ type: MSG_GAME_ACTION, action: 'place', pieceId, col, row })
        self._startMoveTimer()
      }
      return result
    }

    gc.movePiece = function (pieceId, destCol, destRow) {
      // Defense-in-depth: DragController also blocks interaction on opponent's turn
      if (gc.state.currentPlayer !== self.localPlayerIndex) {
        return { success: false, reason: "It's your opponent's turn" }
      }
      const result = self._origMovePiece.call(gc, pieceId, destCol, destRow)
      if (result.success) {
        self._send({ type: MSG_GAME_ACTION, action: 'move', pieceId, col: destCol, row: destRow })
        self._startMoveTimer()
      }
      return result
    }
  }

  _unwrapMethods() {
    // Restore original prototype methods
    this.gc.placePiece = this._origPlacePiece
    this.gc.movePiece = this._origMovePiece
  }

  _saveSession() {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        playerId: this._playerId,
        roomId: this.roomId,
        playerIndex: this.localPlayerIndex,
      }))
    } catch (_) { /* storage unavailable */ }
  }

  _clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch (_) { /* storage unavailable */ }
  }

  _loadSession() {
    try {
      const json = sessionStorage.getItem(SESSION_KEY)
      if (json) return JSON.parse(json)
    } catch (_) { /* corrupted or unavailable */ }
    return null
  }
}
