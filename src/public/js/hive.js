import { Button } from './button.js'
import { ControlPanel } from './control-panel.js'
import { Hex } from './hex.js'
import { Game } from './game.js'
import { Insect } from './insects.js'
import { groupBy, maxBy } from './utils.js'
import { Board } from './board.js'

// Canvas coordinates are the coordinates of the canvas (in px)
// Board coordinates are the coordinates of the board (in discrete integer units)

export class Hive extends Board {
  // Static Properties
  static ORIGIN_COLOR = 'orange'

  static AVAILABLE_MOVE_COLOR = 'lightgreen'

  static SELECTED_PIECE_COLOR = 'lightblue'

  /** @type {Insect?} */
  selectedPiece = null

  /** @type {[number, number][]} */
  availableMoves = []

  /** @type {ControlPanel} */
  controlPanel

  // Constructor
  /**
   * @param {string} canvasId
   * @param {Object} [opts] Rectangle parameters for positioning
   * @param {number} [opts.x=0] X coordinate of top-left corner
   * @param {number} [opts.y=0] Y coordinate of top-left corner
   * @param {number} [opts.width] Width of the board (defaults to 80% of canvas)
   * @param {number} [opts.height] Height of the board (defaults to canvas height)
   */
  constructor(canvas, { width, insects } = {}) {
    super(canvas, { width, insects })

    this.selectedPiece = null

    // Add center offset for panning/scrolling
    this.offsetX = 0
    this.offsetY = 0

    this.zoom = 1

    // Initialize control panel
    // this.controlPanel = new ControlPanel({ board: this, insects })

    // Initialize buttons array instead of single resetButton
    this.buttons = []

    // Add the reset button to the array
    this.buttons.push(
      new Button(
        this.x + this.width - 110, // Position from right edge
        this.y + 10, // Position from top
        100, // Width
        30, // Height
        'Reset View', // Text
        () => {
          // Action
          this.offsetX = 0
          this.offsetY = 0
          this.zoom = 1
          this.draw()
        }
      )
    )

    // Create array of control buttons
    this.buttons.push(
      new Button(
        this.x + this.width - 150, // Position from right edge
        this.y + 10, // Position from top
        30, // Width
        30, // Height
        '+', // Text
        () => {
          // Action
          this.zoom = Math.min(this.zoom + 0.1, 2)
          this.draw()
        }
      ),
      new Button(
        this.x + this.width - 190, // Position from right edge
        this.y + 10, // Position from top
        30, // Width
        30, // Height
        '-', // Text
        () => {
          // Action
          this.zoom = Math.max(this.zoom - 0.1, 0.7)
          this.draw()
        }
      )
    )
  }

  // Lifecycle Methods
  /**
   * @description Initializes the board and sets up event listeners
   */
  init() {
    super.init()

    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e))

    this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e))

    this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e))

    this.draw()
  }

  destroy() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

    // Clean up all buttons if they have event listeners
    for (const button of this.buttons) {
      if (typeof button.destroy === 'function') {
        button.destroy()
      }
    }
    this.buttons = []
  }

  // Event Handlers
  /**
   * @param {MouseEvent} event
   */
  onMouseDown(event) {
    // Get canvas coordinates
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    // Check if any button was clicked
    for (const button of this.buttons) {
      if (button.isPointInside(canvasX, canvasY)) {
        button.action()
        return
      }
    }

    // Check if click is within board boundaries
    if (!this.isWithinBoard(canvasX, canvasY, this.hexSize)) {
      return // Click outside board area
    }

    const selectedPieceIndex = this.pieces.findLastIndex((p) => {
      return this.isPieceUnderCursor(p.col, p.row, canvasX, canvasY)
    })

    if (selectedPieceIndex !== -1) {
      ;[this.selectedPiece] = this.pieces.splice(selectedPieceIndex, 1)
      this.selectedPiece.isDragging = true

      // Store the canvas position for dragging
      this.selectedPiece.x = canvasX
      this.selectedPiece.y = canvasY

      this.selectedPiece.lastTouched = Date.now()
      this.availableMoves = this.selectedPiece.getAvailableMoves(this)
      this.setBoardCursor(canvasX, canvasY)
      this.draw()
    }
  }

  onMouseMove(event) {
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    // Update button hover states
    let buttonStateChanged = false
    for (const button of this.buttons) {
      const wasHovered = button.isHovered
      button.isHovered = button.isPointInside(canvasX, canvasY)
      if (wasHovered !== button.isHovered) {
        buttonStateChanged = true
      }
    }

    // Redraw if any button's hover state changed
    if (buttonStateChanged) {
      this.draw()
    }

    this.setBoardCursor(canvasX, canvasY)

    if (this.selectedPiece) {
      // Update canvas position for dragging
      this.selectedPiece.setPosition(canvasX, canvasY)
      this.draw()
    }
  }

  /**
   * @param {MouseEvent} event
   */
  onMouseUp(event) {
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    // Handle button release if needed
    for (const button of this.buttons) {
      if (button.isPressed) {
        button.isPressed = false
        if (button.isPointInside(canvasX, canvasY)) {
          button.action()
        }
        this.draw()
        return
      }
    }

    if (this.selectedPiece) {
      // Update canvas position
      this.selectedPiece.x = canvasX
      this.selectedPiece.y = canvasY

      // Calculate cell coordinates
      const dropCellCoordinates = this.canvasToBoardCoords(canvasX, canvasY)

      const prevCoordinates = [this.selectedPiece.col, this.selectedPiece.row]

      this.selectedPiece.setCell(...dropCellCoordinates)

      if (!this.availableMoves.some(([ax, ay]) => ax === dropCellCoordinates[0] && ay === dropCellCoordinates[1])) {
        this.selectedPiece.setCell(...prevCoordinates)
      } else {
        const stackSize = this.pieces.filter(
          (p) => dropCellCoordinates[0] === p.col && dropCellCoordinates[1] === p.row
        ).length

        this.selectedPiece.setStackIndex(stackSize)
      }

      this.pieces.push(this.selectedPiece)
      this.selectedPiece = null
      this.availableMoves = []

      this.pieces = this.pieces.sort((a, b) => {
        if (a.stackIndex !== b.stackIndex) {
          return a.stackIndex - b.stackIndex
        }
        return b.lastTouched - a.lastTouched
      })
      this.pieces = this.pieces.sort((a, b) => a.stackIndex - b.stackIndex)
      this.setBoardCursor(canvasX, canvasY)
      this.draw()
    }
  }

  /**
   * Checks if a piece is under the cursor
   * @param {number} col - The cell X coordinate of the piece
   * @param {number} row - The cell Y coordinate of the piece
   * @param {number} x - The cursor X position in canvas coordinates
   * @param {number} y - The cursor Y position in canvas coordinates
   * @returns {boolean} True if the piece is under the cursor
   */
  isPieceUnderCursor(col, row, x, y) {
    // Convert the piece's cell coordinates to canvas coordinates
    const [pieceCanvasX, pieceCanvasY] = this.boardToCanvasCoords(col, row)

    // Calculate distance from cursor to piece center
    const distance = Math.sqrt(Math.pow(pieceCanvasX - x, 2) + Math.pow(pieceCanvasY - y, 2))

    // Check if the distance is less than the hex size (piece is under cursor)
    return distance < this.hexSize * 0.9 // Using 0.9 as a factor to provide some margin
  }

  /**
   * @param {number} _col
   * @param {number} _row
   * @returns {boolean}
   */
  isOccupied(_col, _row, axial = false) {
    return this.pieces.some((_p) => {
      if (axial) {
        const [col, row] = Board.offsetToAxial(_p.col, _p.row)
        return col === _col && row === _row
      }
      return _p.col === _col && _p.row === _row
    })
  }

  /**
   * @param {number} col
   * @param {number} row
   * @param {boolean} visibleOnly
   * @returns {Insect[]}
   */
  getNeighborInsects(col, row, visibleOnly = false) {
    const visiblePieces = visibleOnly ? this.getVisiblePieces() : this.pieces
    const neighbors = visiblePieces.filter((p) => Board.isNeighbor(p.col, p.row, col, row))

    return neighbors
  }

  /**
   * Returns all pieces that are visible (not blocked by other pieces in a stack)
   * @returns {Array} Array of visible pieces
   */
  getVisiblePieces() {
    const piecesByPosition = groupBy(this.pieces, (piece) => `${piece.col},${piece.row}`)
    return Object.values(piecesByPosition).map((stack) => maxBy(stack, 'stackIndex'))
  }

  // Core Functionality Methods
  /**
   * @param {Insect} piece
   * @returns {Set<Insect>}
   */
  getConnectedPiecesFrom(piece) {
    const visited = new Set()
    const queue = [piece]

    while (queue.length) {
      const { col, row, id } = queue.shift()
      if (visited.has(id)) {
        continue
      }
      visited.add(id)

      for (const _piece of this.pieces) {
        if (
          (Board.isNeighbor(_piece.col, _piece.row, col, row) && !visited.has(_piece.id)) ||
          (_piece.col === col && _piece.row === row)
        ) {
          queue.push(_piece)
        }
      }
    }

    return visited
  }

  /**
   * @returns {boolean}
   */
  isHiveDisconnected() {
    if (this.pieces.length < 2) return false
    const visited = this.getConnectedPiecesFrom(this.pieces.at(0))
    return visited.size !== this.pieces.length
  }

  /**
   * @param {Insect} piece
   * @returns {void}
   */
  addPiece(piece) {
    this.pieces.push(piece)
    piece.setBoard(this)
    this.draw()
  }

  drawGrid() {
    // Calculate the visible range in board coordinates
    const [minVisibleX, minVisibleY] = this.canvasToBoardCoords(this.x, this.y)
    const [maxVisibleX, maxVisibleY] = this.canvasToBoardCoords(this.x + this.width, this.y + this.height)

    // Round to integers and add padding
    const startX = minVisibleX - 2
    const endX = maxVisibleX + 2
    const startY = minVisibleY - 2
    const endY = maxVisibleY + 2

    // Draw the hexagons based on visible range
    for (let col = startX; col <= endX; col++) {
      for (let row = startY; row <= endY; row++) {
        const [x, y] = this.boardToCanvasCoords(col, row)

        // Check if the hex is within the board boundaries (with padding)
        if (this.isWithinBoard(x, y, this.hexSize)) {
          const hex = new Hex(x, y, this)
          hex.setSize(this.hexSize)

          // Highlight the origin (0,0) hex differently
          if (col === 0 && row === 0) {
            hex.setColor(Hive.ORIGIN_COLOR)
          }
          // Highlight available moves
          else if (this.availableMoves.some(([ax, ay]) => ax === col && ay === row)) {
            hex.setColor(Hive.AVAILABLE_MOVE_COLOR)
          } else {
            // Alternating colors for better grid visibility
            const color = (col + row) & 1 ? Hex.DEFAULT_COLOR : '#c3e6ff'
            hex.setColor(color)
          }

          this.ctx.beginPath()
          this.ctx.arc(x, y, 3, 0, Math.PI * 2)
          this.ctx.fillStyle = 'blue'
          this.ctx.fill()
          this.ctx.closePath()

          hex.draw()
        }
      }
    }

    // Draw axes lines through center
    const [originX, originY] = this.boardToCanvasCoords(0, 0)

    // X-axis
    this.ctx.beginPath()
    this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.3)'
    this.ctx.lineWidth = 1
    this.ctx.moveTo(this.x, originY)
    this.ctx.lineTo(this.x + this.width, originY)
    this.ctx.stroke()

    // Y-axis
    this.ctx.beginPath()
    this.ctx.strokeStyle = 'rgba(0, 0, 255, 0.3)'
    this.ctx.moveTo(originX, this.y)
    this.ctx.lineTo(originX, this.y + this.height)
    this.ctx.stroke()

    // Reset line width
    this.ctx.lineWidth = 1
  }

  /**
   * @description Draws the board and the pieces on it
   */
  draw() {
    this.clear()

    // Draw the grid
    this.drawGrid()

    this.pieces.forEach((piece) => {
      // Check if piece is within view bounds with some padding
      const [canvasX, canvasY] = this.boardToCanvasCoords(piece.col, piece.row)
      if (this.isWithinBoard(canvasX, canvasY, this.hexSize)) {
        piece.setSize(this.hexSize)
        piece.draw(canvasX, canvasY)
      }
    })

    // Draw the selected piece if there is one
    if (this.selectedPiece) {
      // Use stored canvas position for dragging
      this.selectedPiece.setSize(this.hexSize)
      this.selectedPiece.draw()
    }

    // Draw board border
    this.ctx.beginPath()
    this.ctx.rect(this.x, this.y, this.width, this.height)
    this.ctx.strokeStyle = 'black'
    this.ctx.stroke()
    this.ctx.closePath()

    // Draw original center point indicator
    this.ctx.beginPath()
    this.ctx.arc(this.centerX, this.centerY, 3, 0, Math.PI * 2)
    this.ctx.fillStyle = 'red'
    this.ctx.fill()
    this.ctx.closePath()

    // Draw effective center point (with offset) indicator
    this.ctx.beginPath()
    this.ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 3, 0, Math.PI * 2)
    this.ctx.fillStyle = 'blue'
    this.ctx.fill()
    this.ctx.closePath()

    // Draw coordinate info
    this.ctx.font = '12px Arial'
    this.ctx.fillStyle = 'black'
    this.ctx.textAlign = 'left'
    this.ctx.fillText(`Offset: (${Math.round(this.offsetX)}, ${Math.round(this.offsetY)})`, this.x + 10, this.y + 20)

    // Draw all buttons
    for (const button of this.buttons) {
      button.draw(this.ctx)
    }

    {
      if (this.y > 0) {
        this.ctx.beginPath()
        this.ctx.rect(0, 0, this.canvas.width, this.y)
        this.ctx.fillStyle = 'white'
        this.ctx.fill()
        this.ctx.closePath()
      }
      if (this.y + this.height < this.canvas.height) {
        this.ctx.beginPath()
        this.ctx.rect(0, this.y + this.height, this.canvas.width, this.canvas.height - (this.y + this.height))
        this.ctx.fillStyle = 'white'
        this.ctx.fill()
        this.ctx.closePath()
      }
      if (this.x > 0) {
        this.ctx.beginPath()
        this.ctx.rect(0, this.y, this.x, this.height)
        this.ctx.fillStyle = 'white'
        this.ctx.fill()
        this.ctx.closePath()
      }
      if (this.x + this.width < this.canvas.width) {
        this.ctx.beginPath()
        this.ctx.rect(this.x + this.width, this.y, this.canvas.width - (this.x + this.width), this.height)
        this.ctx.fillStyle = 'white'
        this.ctx.fill()
        this.ctx.closePath()
      }
    }

    // this.controlPanel.draw()
  }
}
