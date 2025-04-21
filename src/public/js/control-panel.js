import { Board } from './board.js'

export class ControlPanel extends Board {
  /** @type {import('./hive').Hive} */
  board

  constructor(...args) {
    super(...args)
    this.init()
  }

  init() {
    super.init()
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e))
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
      _canvasX >= this.startX - padding &&
      _canvasX <= this.startX + this.width + padding &&
      _canvasY >= this.startY - padding &&
      _canvasY <= this.startY + this.height + padding
    )
  }

  draw() {
    super.drawGrid()
    const { ctx } = this
    ctx.beginPath()
    ctx.rect(this.startX, this.startY, this.width, this.height)
    ctx.fillStyle = 'antiquewhite'
    ctx.fill()
    ctx.closePath()
  }
}
