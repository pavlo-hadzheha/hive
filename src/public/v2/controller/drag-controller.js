import { WHEEL_SENSITIVITY, PLAYER_COLORS, GameStatus, PieceType } from '../utils/constants.js'
import { isPointInsideButton } from '../ui/button.js'
import { getHand, getPieceAt } from '../model/game-state.js'
import { mustPlaceQueen } from '../model/rules/placement.js'
import { showAlert, AlertType } from '../ui/alert.js'

export class DragController {
  constructor(canvas, gameController, boardRenderer, panelRenderer, buttons) {
    this.canvas = canvas
    this.gc = gameController
    this.boardRenderer = boardRenderer
    this.panelRenderer = panelRenderer
    this.buttons = buttons

    // Drag state
    this.draggedPiece = null // { piece, fromBoard, canvasX, canvasY }
    this.availableMoves = []
    this.drawAll = null // set by main.js
    this.disabled = false // when true, only button interactions work
    this.localPlayerIndex = null // set by NetworkController when online
    this.audioController = null // set by main.js
  }

  #playInvalid() {
    if (this.audioController) this.audioController.playSound('invalid')
  }

  init() {
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.#handleWheel(e) })
    this.canvas.addEventListener('mousedown', (e) => this.#handleMouseDown(e))
    this.canvas.addEventListener('mousemove', (e) => this.#handleMouseMove(e))
    this.canvas.addEventListener('mouseup', (e) => this.#handleMouseUp(e))
    this.canvas.addEventListener('mouseleave', (e) => this.#handleMouseLeave(e))
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  requestDraw() {
    this.boardRenderer.requestDraw(() => this.drawAll())
  }

  #handleWheel(event) {
    if (this.disabled) return

    const x = event.offsetX
    const y = event.offsetY

    if (!this.boardRenderer.isWithinBoard(x, y)) return

    // Pinch-to-zoom on trackpad (reported as wheel + ctrlKey)
    if (event.ctrlKey) {
      const zoomDelta = -event.deltaY * 0.01
      const newZoom = Math.max(0.7, Math.min(2, this.boardRenderer.zoom + zoomDelta))
      this.boardRenderer.setViewState(this.boardRenderer.offsetX, this.boardRenderer.offsetY, newZoom)
      this.#updateCursor(x, y)
      this.requestDraw()
      return
    }

    const sensitivity = WHEEL_SENSITIVITY
    let { offsetX, offsetY } = this.boardRenderer

    offsetX -= event.deltaX / sensitivity
    offsetY -= event.deltaY / sensitivity

    const maxOffset = this.boardRenderer.hexSize * 15
    offsetX = Math.max(-maxOffset, Math.min(maxOffset, offsetX))
    offsetY = Math.max(-maxOffset, Math.min(maxOffset, offsetY))

    this.boardRenderer.setViewState(offsetX, offsetY, this.boardRenderer.zoom)
    this.#updateCursor(x, y)
    this.requestDraw()
  }

  #handleMouseDown(event) {
    const x = event.offsetX
    const y = event.offsetY

    // Buttons always work (even when disabled — for Cancel, etc.)
    for (const button of this.buttons) {
      if (isPointInsideButton(button, x, y)) {
        button.action()
        return
      }
    }

    if (this.disabled) return
    if (this.gc.state.status !== GameStatus.PLAYING) return

    const state = this.gc.state
    const currentColor = PLAYER_COLORS[state.currentPlayer]
    const localColor = this.localPlayerIndex !== null ? PLAYER_COLORS[this.localPlayerIndex] : null
    const isOpponentTurn = this.localPlayerIndex !== null && state.currentPlayer !== this.localPlayerIndex

    // Check control panel pieces first
    if (this.panelRenderer.isWithinPanel(x, y)) {
      const piece = this.panelRenderer.getPieceAtCanvasPos(
        getHand(state, 0),
        getHand(state, 1),
        x, y
      )

      if (piece && isOpponentTurn) {
        if (piece.color === localColor) {
          showAlert("It's your opponent's turn", AlertType.WARNING)
          this.#playInvalid()
          this.requestDraw()
        }
        return
      }

      if (piece && piece.color !== currentColor) {
        if (this.localPlayerIndex === null) {
          showAlert(`It's Player ${state.currentPlayer + 1}'s turn`, AlertType.WARNING)
          this.#playInvalid()
          this.requestDraw()
        }
        return
      }

      if (piece && piece.color === currentColor) {
        if (mustPlaceQueen(state, state.currentPlayer) && piece.type !== PieceType.QUEEN) {
          showAlert('You must place your Queen this turn!', AlertType.WARNING)
          this.#playInvalid()
          this.requestDraw()
          return
        }
        const moves = this.gc.getPlacementPositions()
        if (moves.length === 0) {
          showAlert('No valid placement positions', AlertType.WARNING)
          this.#playInvalid()
          this.requestDraw()
          return
        }
        this.draggedPiece = { piece, fromBoard: false, canvasX: x, canvasY: y }
        this.availableMoves = moves
        this.requestDraw()
        return
      }
    }

    // Check board pieces — only the top piece at a position can be grabbed
    if (this.boardRenderer.isWithinBoard(x, y, this.boardRenderer.hexSize)) {
      const [boardCol, boardRow] = this.boardRenderer.canvasToBoardCoords(x, y)
      const topPiece = getPieceAt(state, boardCol, boardRow)
      if (topPiece && isOpponentTurn && this.boardRenderer.isPieceUnderCursor(boardCol, boardRow, x, y)) {
        if (topPiece.color === localColor) {
          showAlert("It's your opponent's turn", AlertType.WARNING)
          this.#playInvalid()
          this.requestDraw()
        }
        return
      }
      if (topPiece && topPiece.color !== currentColor && this.boardRenderer.isPieceUnderCursor(boardCol, boardRow, x, y)) {
        if (this.localPlayerIndex === null) {
          showAlert(`It's Player ${state.currentPlayer + 1}'s turn`, AlertType.WARNING)
          this.#playInvalid()
          this.requestDraw()
        }
        return
      }
      if (topPiece && topPiece.color === currentColor && this.boardRenderer.isPieceUnderCursor(boardCol, boardRow, x, y)) {
        const moves = this.gc.getMovesForPiece(topPiece.id)
        if (moves.length === 0) {
          showAlert('This piece has no valid moves', AlertType.INFO)
          this.requestDraw()
          return
        }
        this.draggedPiece = { piece: topPiece, fromBoard: true, canvasX: x, canvasY: y }
        this.availableMoves = moves
        this.requestDraw()
      }
    }

    this.#updateCursor(x, y)
  }

  #handleMouseMove(event) {
    const x = event.offsetX
    const y = event.offsetY

    // Update button hover states (always, even when disabled)
    let buttonChanged = false
    for (const button of this.buttons) {
      const wasHovered = button.isHovered
      button.isHovered = isPointInsideButton(button, x, y)
      if (wasHovered !== button.isHovered) buttonChanged = true
    }
    if (buttonChanged) this.requestDraw()

    if (this.disabled) {
      this.canvas.style.cursor = 'default'
      return
    }

    this.#updateCursor(x, y)

    if (this.draggedPiece) {
      this.draggedPiece.canvasX = x
      this.draggedPiece.canvasY = y

      // Recompute available moves (for placement, reorder so hovered is first)
      if (!this.draggedPiece.fromBoard) {
        this.availableMoves = this.gc.getPlacementPositions()

        if (this.boardRenderer.isWithinBoard(x, y)) {
          const [dropCol, dropRow] = this.boardRenderer.canvasToBoardCoords(x, y)
          const isValid = this.availableMoves.some(([c, r]) => c === dropCol && r === dropRow)
          if (isValid) {
            this.availableMoves = [
              [dropCol, dropRow],
              ...this.availableMoves.filter(([c, r]) => c !== dropCol || r !== dropRow),
            ]
          }
        }
      }

      this.requestDraw()
    }
  }

  #handleMouseUp(event) {
    const x = event.offsetX
    const y = event.offsetY

    // Handle button release
    for (const button of this.buttons) {
      if (button.isPressed) {
        button.isPressed = false
        if (isPointInsideButton(button, x, y)) {
          button.action()
        }
        this.requestDraw()
        return
      }
    }

    if (!this.draggedPiece) return

    const { piece, fromBoard } = this.draggedPiece

    if (this.boardRenderer.isWithinBoard(x, y)) {
      const [dropCol, dropRow] = this.boardRenderer.canvasToBoardCoords(x, y)
      const isValidDrop = this.availableMoves.some(([c, r]) => c === dropCol && r === dropRow)

      if (isValidDrop) {
        const result = fromBoard
          ? this.gc.movePiece(piece.id, dropCol, dropRow)
          : this.gc.placePiece(piece.id, dropCol, dropRow)

        if (!result.success) {
          showAlert(result.reason, AlertType.WARNING)
          this.#playInvalid()
        }
      }
    }

    this.draggedPiece = null
    this.availableMoves = []
    this.#updateCursor(x, y)
    this.requestDraw()
  }

  #handleMouseLeave(_event) {
    if (this.draggedPiece) {
      this.draggedPiece = null
      this.availableMoves = []
      this.requestDraw()
    }
  }

  #updateCursor(x, y) {
    const state = this.gc.state
    const currentColor = PLAYER_COLORS[state.currentPlayer]

    if (this.draggedPiece) {
      this.canvas.style.cursor = 'grabbing'
      return
    }

    // In online mode, no grab cursor when it's not our turn
    if (this.localPlayerIndex !== null && state.currentPlayer !== this.localPlayerIndex) {
      this.canvas.style.cursor = 'default'
      return
    }

    // Check board pieces
    const hasPieceUnder = state.boardPieces.some(
      (p) => p.color === currentColor && this.boardRenderer.isPieceUnderCursor(p.col, p.row, x, y)
    )
    if (hasPieceUnder) {
      this.canvas.style.cursor = 'grab'
      return
    }

    // Check panel pieces
    if (this.panelRenderer.isWithinPanel(x, y)) {
      const currentHand = getHand(state, state.currentPlayer)
      const piece = this.panelRenderer.getPieceAtCanvasPos(
        state.currentPlayer === 0 ? currentHand : [],
        state.currentPlayer === 1 ? currentHand : [],
        x, y
      )
      if (piece) {
        this.canvas.style.cursor = 'grab'
        return
      }
    }

    this.canvas.style.cursor = 'default'
  }
}
