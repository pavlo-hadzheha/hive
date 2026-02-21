import { Button } from './button.js'
import { ControlPanel } from './control-panel.js'
import { Insect } from './insects.js'
import { groupBy, maxBy } from './utils.js'
import { Board, BoardEvents } from './board.js'
import { Hex } from './hex.js'
import { Constants } from './constants.js'

export class HiveEvents {

}

// Canvas coordinates are the coordinates of the canvas (in px)
// Board coordinates are the coordinates of the board (in discrete integer units)

export class Hive extends Board {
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
   * @param {Insect[]} [opts.insects] Array of insects to display on the control panel
   *
   */
  constructor(canvas, opts) {
    super(canvas, opts)

    this.selectedPiece = null

    // Initialize control panel
    this.controlPanel = new ControlPanel(canvas, {
      x: this.width,
      y: 0,
      width: this.canvas.width - this.width,
      height: this.canvas.height,
      scrollable: false,
      hive: this, // Pass reference to this Hive instance
      insects: opts.insects,
    })

    // Initialize buttons array instead of single resetButton
    this.buttons = []

    // Add the reset button to the array
    this.buttons.push(
      new Button(
        this.x + this.width - 140, // Position from right edge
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
        this.x + this.width - 180, // Position from right edge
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
        this.x + this.width - 220, // Position from right edge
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
    // Register canvas events once — Hive is the single source of events
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.publish(BoardEvents.WHEEL, e) })
    this.canvas.addEventListener('mousedown', (e) => this.publish(BoardEvents.MOUSEDOWN, e))
    this.canvas.addEventListener('mousemove', (e) => this.publish(BoardEvents.MOUSEMOVE, e))
    this.canvas.addEventListener('mouseup', (e) => this.publish(BoardEvents.MOUSEUP, e))
    this.canvas.addEventListener('mouseleave', (e) => this.publish(BoardEvents.MOUSELEAVE, e))
    this.canvas.addEventListener('mouseenter', (e) => this.publish(BoardEvents.MOUSEENTER, e))
    this.canvas.addEventListener('click', (e) => this.publish(BoardEvents.CLICK, e))
    this.canvas.addEventListener('dblclick', (e) => this.publish(BoardEvents.DBLCLICK, e))
    this.canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); this.publish(BoardEvents.CONTEXTMENU, e) })

    // Scroll/zoom handling
    this.subscribe(BoardEvents.WHEEL, (event) => {
      if (!this.isWithinBoard(event.offsetX, event.offsetY)) return

      const sensitivity = Constants.WHEEL_SENSITIVITY

      if (this.scrollable === true || this.scrollable === 'horizontal') {
        this.offsetX -= event.deltaX / sensitivity
        const maxHorizontalOffset = this.hexSize * 15
        this.offsetX = Math.max(-maxHorizontalOffset, Math.min(maxHorizontalOffset, this.offsetX))
      }

      if (this.scrollable === true || this.scrollable === 'vertical') {
        this.offsetY -= event.deltaY / sensitivity
        const maxVerticalOffset = this.hexSize * 15
        this.offsetY = Math.max(-maxVerticalOffset, Math.min(maxVerticalOffset, this.offsetY))
      }

      this.setBoardCursor(event.offsetX, event.offsetY)
      this.requestDraw()
    })

    this.subscribe(BoardEvents.MOUSEDOWN, (event) => {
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
        return
      }

      const selectedPieceIndex = this.insects.findLastIndex((p) => {
        return this.isPieceUnderCursor(p.col, p.row, canvasX, canvasY)
      })

      if (selectedPieceIndex !== -1) {
        ;[this.selectedPiece] = this.insects.splice(selectedPieceIndex, 1)
        this.selectedPiece.isDragging = true

        // Store the canvas position for dragging
        this.selectedPiece.x = canvasX
        this.selectedPiece.y = canvasY

        this.selectedPiece.lastTouched = Date.now()

        // Initialize available moves for the selected piece
        this.availableMoves = this.selectedPiece.getAvailableMoves(this)
        this.requestDraw()
      }
      this.setBoardCursor(canvasX, canvasY)
    })

    this.subscribe(BoardEvents.MOUSEMOVE, (event) => {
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

      if (buttonStateChanged) {
        this.requestDraw()
      }

      this.setBoardCursor(canvasX, canvasY)

      if (this.selectedPiece) {
        this.selectedPiece.setPosition(canvasX, canvasY)

        if (this.selectedPiece.deployed) {
          this.availableMoves = this.selectedPiece.getAvailableMoves(this)
        } else {
          this.availableMoves = this.getAvailablePlacementPositions()
        }

        this.requestDraw()
      }
    })

    this.subscribe(BoardEvents.MOUSEUP, (event) => {
      const canvasX = event.offsetX
      const canvasY = event.offsetY

      // Handle button release if needed
      for (const button of this.buttons) {
        if (button.isPressed) {
          button.isPressed = false
          if (button.isPointInside(canvasX, canvasY)) {
            button.action()
          }
          this.requestDraw()
          return
        }
      }

      if (this.selectedPiece) {
        const [dropCol, dropRow] = this.canvasToBoardCoords(canvasX, canvasY)
        const prevCoordinates = [this.selectedPiece.col, this.selectedPiece.row]
        const isValidPlacement = this.availableMoves.some(([col, row]) => col === dropCol && row === dropRow)

        if (isValidPlacement && !this.isOccupied(dropCol, dropRow)) {
          this.selectedPiece.setCell(dropCol, dropRow)

          if (this.selectedPiece.fromControlPanel) {
            this.selectedPiece.deployed = true
            this.selectedPiece.fromControlPanel = false
          }

          this.insects.push(this.selectedPiece)
          this.selectedPiece = null

          this.insects = this.insects.toSorted((a, b) => {
            return a.stackIndex !== b.stackIndex ? a.stackIndex - b.stackIndex : b.lastTouched - a.lastTouched
          })
        } else {
          if (!this.selectedPiece.fromControlPanel && this.selectedPiece.deployed) {
            this.selectedPiece.setCell(...prevCoordinates)
            this.insects.push(this.selectedPiece)
          }

          this.selectedPiece = null
        }

        this.setBoardCursor(canvasX, canvasY)
      }

      this.availableMoves = []
      this.requestDraw()
    })

    // Initialize control panel event subscriptions
    this.controlPanel.initEvents()

    this.draw()
  }

  /**
   * Override the drawGrid method to use parent implementation
   * but add any additional functionality needed
   */
  #drawGrid() {
    // Remember current availableMoves
    const currentAvailableMoves = this.availableMoves

    // Temporarily clear availableMoves so parent doesn't use it
    this.availableMoves = []

    // Call the parent drawGrid method
    super.drawGrid()

    // Restore availableMoves
    this.availableMoves = currentAvailableMoves

    // Now handle highlighting available moves
    if (this.availableMoves.length > 0) {
      // Calculate the visible range in board coordinates
      const [[minVisibleX, minVisibleY], [maxVisibleX, maxVisibleY]] = this.getVisibleRange(2)

      // Get visible moves
      const visibleMoves = this.availableMoves.filter(([col, row]) => {
        return col >= minVisibleX && col <= maxVisibleX && row >= minVisibleY && row <= maxVisibleY
      })

      // Draw highlight for each available move
      for (let i = 0; i < visibleMoves.length; i++) {
        const [col, row] = visibleMoves[i]
        const [x, y] = this.boardToCanvasCoords(col, row)

        if (this.isWithinBoard(x, y, this.hexSize)) {
          // Draw highlight hexagon
          const hex = new Hex(x, y, this)
          hex.setSize(this.hexSize)

          // First position is the one under cursor, highlight it differently
          const isHovered = i === 0 && this.selectedPiece && this.selectedPiece.fromControlPanel

          hex.setColor(isHovered ? 'rgba(0, 180, 0, 0.7)' : Constants.AVAILABLE_MOVE_HEX_COLOR)
          hex.draw()

          // Add a small indicator dot in the center for hovered positions
          if (isHovered) {
            this.ctx.beginPath()
            this.ctx.arc(x, y, 5, 0, Math.PI * 2)
            this.ctx.fillStyle = 'darkgreen'
            this.ctx.fill()
            this.ctx.closePath()
          }
        }
      }
    }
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

  /**
   * @param {number} _col
   * @param {number} _row
   * @returns {boolean}
   */
  isOccupied(_col, _row, axial = false) {
    return this.insects.some((_p) => {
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
    const visiblePieces = visibleOnly ? this.getVisiblePieces() : this.insects
    const neighbors = visiblePieces.filter((p) => Board.isNeighbor(p.col, p.row, col, row))

    return neighbors
  }

  /**
   * Returns all insects that are visible (not blocked by other insects in a stack)
   * @returns {Array} Array of visible insects
   */
  getVisiblePieces() {
    const piecesByPosition = groupBy(this.insects, (piece) => `${piece.col},${piece.row}`)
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

      for (const _piece of this.insects) {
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
    if (this.insects.length < 2) return false
    const visited = this.getConnectedPiecesFrom(this.insects.at(0))
    return visited.size !== this.insects.length
  }

  /**
   * @param {Insect} piece
   * @returns {void}
   */
  addPiece(piece) {
    this.insects.push(piece)
    piece.setBoard(this)
    this.draw()
  }

  /**
   * @description Draws the board and the insects on it
   */
  draw() {
    this.clear()

    // Draw the grid
    this.#drawGrid()

    this.insects.forEach((piece) => {
      // Check if piece is within view bounds with some padding
      const [canvasX, canvasY] = this.boardToCanvasCoords(piece.col, piece.row)
      if (this.isWithinBoard(canvasX, canvasY, this.hexSize)) {
        piece.setSize(this.hexSize)
        piece.draw(canvasX, canvasY)
      }
    })

    // Draw board border
    this.ctx.beginPath()
    this.ctx.rect(this.x, this.y, this.width, this.height)
    this.ctx.strokeStyle = 'black'
    this.ctx.stroke()
    this.ctx.closePath()

    // Draw all buttons
    for (const button of this.buttons) {
      button.draw(this.ctx)
    }

    // Fill the area outside the board boundaries with white to "erase" or hide anything drawn outside the hex board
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

    this.controlPanel.draw()

    // Draw the selected piece if there is one
    if (this.selectedPiece) {
      // Use stored canvas position for dragging
      this.selectedPiece.setSize(this.hexSize)
      this.selectedPiece.draw()
    }
  }

  /**
   * Handles an insect that was dragged from the control panel
   * @param {Insect} insect The insect that was dragged from the control panel
   * @param {number} canvasX The x-coordinate where the insect was dropped
   * @param {number} canvasY The y-coordinate where the insect was dropped
   * @returns {boolean} Whether the insect was successfully placed
   */
  handleInsectFromControlPanel(insect, canvasX, canvasY) {
    const [dropCol, dropRow] = this.canvasToBoardCoords(canvasX, canvasY)

    // Get valid placement positions
    const validPositions = this.getAvailablePlacementPositions()

    // Check if the drop position is valid (unoccupied and follows game rules)
    const isValid = validPositions.some(([col, row]) => col === dropCol && row === dropRow)

    if (!isValid) {
      // Invalid placement - position is either occupied or not adjacent to existing insects
      return false
    }

    // Place the insect directly on the board
    insect.setBoard(this)
    insect.setCell(dropCol, dropRow)
    insect.deployed = true
    insect.fromControlPanel = false
    insect.isDragging = false
    this.insects.push(insect)

    // Sort insects by stack index and last touched time
    this.insects = this.insects.toSorted((a, b) => {
      return a.stackIndex !== b.stackIndex ? a.stackIndex - b.stackIndex : b.lastTouched - a.lastTouched
    })

    this.requestDraw()
    return true
  }

  /**
   * Calculates available positions for placing new insects
   * @returns {Array<[number, number]>} Array of available board positions
   */
  getAvailablePlacementPositions() {
    // First insect can be placed at origin
    if (this.insects.length === 0) {
      return [[0, 0]]
    }

    // For subsequent insects, find all unoccupied positions adjacent to existing insects
    const adjacentCells = new Set()

    // Get all neighbors of all existing insects
    for (const piece of this.insects) {
      const neighbors = Board.getNeighborPositions(piece.col, piece.row)
      for (const [col, row] of neighbors) {
        // Only add unoccupied positions
        if (!this.isOccupied(col, row)) {
          adjacentCells.add(`${col},${row}`)
        }
      }
    }

    // Convert Set of string coordinates to array of coordinate pairs
    return Array.from(adjacentCells).map((coord) => {
      return coord.split(',').map(Number)
    })
  }
}
