import { Board } from './board.js'
import { Constants } from './constants.js'

export class ControlPanel extends Board {
  /** @type {import('./hive').Hive} */
  hive

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} opts
   * @param {import('./hive').Hive} [opts.hive] Reference to the parent Hive instance
   * @param {import('./insects').Insect[]} [opts.insects] Array of insects to display on the control panel
   * @param {string} [opts.pieceColor] Color for the insects
   */
  constructor(canvas, { pieceColor = Constants.DEFAULT_PIECE_COLOR, ...opts }) {
    super(canvas, opts)
    this.hive = opts.hive

    this.insects = (opts.insects ?? []).map(
      (Insect, index) => new Insect((index & 1) - 1, Math.floor(index / 2) - 5, this, pieceColor)
    )

    this.init()
  }

  init() {
    super.init()
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e))
    this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e))
    this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e))
  }

  // Event Handlers
  /**
   * @param {WheelEvent} event
   */
  onWheel(event) {
    super.onWheel(event)

    if (this.hive) {
      this.hive.draw()
    }
  }

  /**
   * @param {MouseEvent} event
   */
  onMouseDown(event) {
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    if (!this.isWithinBoard(canvasX, canvasY)) return

    const selectedPieceIndex = this.insects.findLastIndex((p) => {
      return this.isPieceUnderCursor(p.col, p.row, canvasX, canvasY)
    })

    if (selectedPieceIndex !== -1) {
      ;[this.selectedPiece] = this.insects.splice(selectedPieceIndex, 1)
      this.selectedPiece.isDragging = true

      // Store the canvas position for dragging
      this.selectedPiece.canvasX = canvasX
      this.selectedPiece.canvasY = canvasY

      this.selectedPiece.lastTouched = Date.now()
      // this.availableMoves = this.selectedPiece.getAvailableMoves(this)
      this.draw()
    }
    this.setBoardCursor(canvasX, canvasY)
  }

  onMouseMove(event) {
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    if (this.selectedPiece) {
      // Update canvas position for dragging
      this.selectedPiece.setPosition(canvasX, canvasY)
      this.draw()
    }

    this.setBoardCursor(canvasX, canvasY)

    if (this.hive) {
      this.hive.draw()
    }
  }

  onMouseUp(event) {
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    if (this.selectedPiece) {
      // Update canvas position
      this.selectedPiece.x = canvasX
      this.selectedPiece.y = canvasY

      // Calculate cell coordinates
      const dropCellCoordinates = this.canvasToBoardCoords(canvasX, canvasY)

      const prevCoordinates = [this.selectedPiece.col, this.selectedPiece.row]

      this.selectedPiece.setCell(...prevCoordinates)

      this.insects.push(this.selectedPiece)
      this.selectedPiece = null

      this.insects = this.insects.sort((a, b) => {
        if (a.stackIndex !== b.stackIndex) {
          return a.stackIndex - b.stackIndex
        }
        return b.lastTouched - a.lastTouched
      })
      this.insects = this.insects.sort((a, b) => a.stackIndex - b.stackIndex)
      this.draw()
    }
    this.setBoardCursor(canvasX, canvasY)
  }

  draw() {
    super.drawGrid()

    this.insects.forEach((insect) => {
      // Check if piece is within view bounds with some padding
      const [canvasX, canvasY] = this.boardToCanvasCoords(insect.col, insect.row)
      if (this.isWithinBoard(canvasX, canvasY, this.hexSize)) {
        insect.setSize(this.hexSize)
        insect.draw(canvasX, canvasY)
      }
    })

    // Draw the selected piece if there is one
    if (this.selectedPiece) {
      // Use stored canvas position for dragging
      this.selectedPiece.setSize(this.hexSize)
      this.selectedPiece.draw()
    }
  }
}
