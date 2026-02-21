import { Board, BoardEvents } from './board.js'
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
  }

  /**
   * Subscribe to Hive's events for mouse interaction.
   * Called by Hive after canvas events are registered.
   */
  initEvents() {
    this.hive.subscribe(BoardEvents.MOUSEDOWN, (event) => {
      const canvasX = event.offsetX
      const canvasY = event.offsetY

      if (!this.isWithinBoard(canvasX, canvasY)) return

      const selectedPieceIndex = this.insects.findLastIndex((p) => {
        return this.isPieceUnderCursor(p.col, p.row, canvasX, canvasY)
      })

      if (selectedPieceIndex !== -1) {
        ;[this.selectedPiece] = this.insects.splice(selectedPieceIndex, 1)
        this.selectedPiece.isDragging = true
        this.selectedPiece.setPosition(canvasX, canvasY)
        this.selectedPiece.lastTouched = Date.now()
        this.selectedPiece.fromControlPanel = true

        if (this.hive) {
          this.hive.availableMoves = this.hive.getAvailablePlacementPositions()
          this.hive.requestDraw()
        }
      }
      this.setBoardCursor(canvasX, canvasY)
    })

    this.hive.subscribe(BoardEvents.MOUSEMOVE, (event) => {
      const canvasX = event.offsetX
      const canvasY = event.offsetY

      if (this.selectedPiece) {
        this.selectedPiece.setPosition(canvasX, canvasY)

        if (this.hive) {
          this.hive.availableMoves = this.hive.getAvailablePlacementPositions()

          if (this.hive.isWithinBoard(canvasX, canvasY)) {
            const [dropCol, dropRow] = this.hive.canvasToBoardCoords(canvasX, canvasY)
            const isValid = this.hive.availableMoves.some(([col, row]) => col === dropCol && row === dropRow)

            if (isValid) {
              this.hive.availableMoves = [
                [dropCol, dropRow],
                ...this.hive.availableMoves.filter(([col, row]) => col !== dropCol || row !== dropRow),
              ]
            }
          }
        }

        this.hive.requestDraw()
      }

      this.setBoardCursor(canvasX, canvasY)
    })

    this.hive.subscribe(BoardEvents.MOUSEUP, (event) => {
      const canvasX = event.offsetX
      const canvasY = event.offsetY

      if (!this.selectedPiece) return

      // Check if piece was dropped over the Hive
      if (this.hive && this.hive.isWithinBoard(canvasX, canvasY)) {
        const [dropCol, dropRow] = this.hive.canvasToBoardCoords(canvasX, canvasY)
        const validMoves = this.hive.getAvailablePlacementPositions()
        const isValidPosition = validMoves.some(([col, row]) => col === dropCol && row === dropRow)

        if (isValidPosition && !this.hive.isOccupied(dropCol, dropRow)) {
          const InsectClass = this.selectedPiece.constructor
          const newInsect = new InsectClass(0, 0, this.hive, this.selectedPiece.color)

          newInsect.lastTouched = Date.now()
          newInsect.setPosition(canvasX, canvasY)

          this.hive.availableMoves = validMoves
          this.hive.handleInsectFromControlPanel(newInsect, canvasX, canvasY)

          this.selectedPiece = null
        } else {
          this.returnInsectToControlPanel()
        }
      } else {
        this.returnInsectToControlPanel()
      }

      if (this.hive) {
        this.hive.availableMoves = []
        this.hive.requestDraw()
      }

      this.setBoardCursor(canvasX, canvasY)
    })
  }

  /**
   * Helper method to return the selected insect to its original position
   */
  returnInsectToControlPanel() {
    if (!this.selectedPiece) return

    const prevCoordinates = [this.selectedPiece.col, this.selectedPiece.row]
    this.selectedPiece.setCell(...prevCoordinates)
    this.insects.push(this.selectedPiece)
    this.selectedPiece = null
  }

  draw() {
    super.drawGrid()

    this.insects.forEach((insect) => {
      const [canvasX, canvasY] = this.boardToCanvasCoords(insect.col, insect.row)
      if (this.isWithinBoard(canvasX, canvasY, this.hexSize)) {
        insect.setSize(this.hexSize)
        insect.draw(canvasX, canvasY)
      }
    })

    if (this.selectedPiece) {
      this.selectedPiece.setSize(this.hexSize)
      this.selectedPiece.draw()
    }
  }
}
