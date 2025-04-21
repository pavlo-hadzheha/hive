import { Board } from './board.js'

export class ControlPanel extends Board {
  /** @type {import('./hive').Hive} */
  hive

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} opts
   * @param {import('./hive').Hive} [opts.hive] Reference to the parent Hive instance
   */
  constructor(canvas, opts) {
    super(canvas, opts)
    this.hive = opts.hive
    this.init()
  }

  init() {
    super.init()
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e))
  }

  /**
   * Override the onWheel method to redraw the entire Hive
   * @param {WheelEvent} event 
   */
  onWheel(event) {
    // Call the parent implementation to handle scrolling
    super.onWheel(event)
    
    // Request a redraw of the entire Hive if available
    if (this.hive) {
      this.hive.draw()
    }
  }

  // Event Handlers
  /**
   * @param {MouseEvent} event
   */
  onMouseDown(event) {
    const canvasX = event.offsetX
    const canvasY = event.offsetY

    if (!this.isWithinControlPanel(canvasX, canvasY)) return

    const selectedPieceIndex = this.insects.findLastIndex((p) => {
      return this.isPieceUnderCursor(p.cellX, p.cellY, canvasX, canvasY)
    })

    if (selectedPieceIndex !== -1) {
      ;[this.selectedPiece] = this.pieces.splice(selectedPieceIndex, 1)
      this.selectedPiece.isDragging = true

      // Store the canvas position for dragging
      this.selectedPiece.canvasX = canvasX
      this.selectedPiece.canvasY = canvasY

      this.selectedPiece.lastTouched = Date.now()
      this.availableMoves = this.selectedPiece.getAvailableMoves(this)
      this.setBoardCursor(canvasX, canvasY)
      this.draw()
    }
  }

  isWithinControlPanel(_canvasX, _canvasY, padding = 0) {
    return (
      _canvasX >= this.x - padding &&
      _canvasX <= this.x + this.width + padding &&
      _canvasY >= this.y - padding &&
      _canvasY <= this.y + this.height + padding
    )
  }

  draw() {
    super.drawGrid()
  }
}
