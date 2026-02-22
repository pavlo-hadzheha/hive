import {
  MSG_QUEUE_JOIN,
  MSG_QUEUE_LEAVE,
  MSG_GAME_ACTION,
  MSG_GAME_RESIGN,
  MSG_QUEUE_WAITING,
  MSG_GAME_MATCHED,
  MSG_GAME_OPPONENT_DISCONNECTED,
  MSG_GAME_OPPONENT_RESIGNED,
} from './protocol.js'
import { showAlert, AlertType } from '../ui/alert.js'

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

    // Store references to prototype methods for wrapping/unwrapping
    this._origPlacePiece = gameController.placePiece
    this._origMovePiece = gameController.movePiece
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
      this.status = 'disconnected'
      this.localPlayerIndex = null
      this.roomId = null
      this.onStatusChange()
    }
  }

  disconnect() {
    this._unwrapMethods()
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.status = 'disconnected'
    this.localPlayerIndex = null
    this.roomId = null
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

        // Reset game for fresh synced state
        this.gc.reset()

        // Wrap methods to add network behavior
        this._wrapMethods()

        this.status = 'playing'
        this.onStatusChange()
        break

      case MSG_GAME_ACTION:
        // Opponent's move — apply directly using original methods
        if (msg.action === 'place') {
          this._origPlacePiece.call(this.gc, msg.pieceId, msg.col, msg.row)
        } else if (msg.action === 'move') {
          this._origMovePiece.call(this.gc, msg.pieceId, msg.col, msg.row)
        }
        break

      case MSG_GAME_OPPONENT_DISCONNECTED:
        showAlert('Opponent disconnected', AlertType.WARNING)
        this.disconnect()
        break

      case MSG_GAME_OPPONENT_RESIGNED:
        showAlert('Opponent resigned', AlertType.WARNING)
        this.disconnect()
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
      }
      return result
    }
  }

  _unwrapMethods() {
    // Restore original prototype methods
    this.gc.placePiece = this._origPlacePiece
    this.gc.movePiece = this._origMovePiece
  }
}
