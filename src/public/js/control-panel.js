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
      this.selectedPiece.setPosition(canvasX, canvasY)

      this.selectedPiece.lastTouched = Date.now()
      
      // Set the selected piece as being from the control panel for the Hive to recognize
      this.selectedPiece.fromControlPanel = true
      
      // Initialize available moves in the Hive
      if (this.hive) {
        this.hive.availableMoves = this.hive.getAvailablePlacementPositions()
        this.hive.draw()
      }
      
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
      
      // Always calculate and show available positions in the Hive when dragging
      if (this.hive) {
        // Use the centralized method in Hive to calculate available positions
        this.hive.availableMoves = this.hive.getAvailablePlacementPositions()
        
        // If mouse is over the Hive, calculate where it would be placed
        if (this.hive.isWithinBoard(canvasX, canvasY)) {
          // Highlight the specific cell under the cursor
          const [dropCol, dropRow] = this.hive.canvasToBoardCoords(canvasX, canvasY)
          
          // Check if this position is in available moves
          const isValid = this.hive.availableMoves.some(
            ([col, row]) => col === dropCol && row === dropRow
          )
          
          // If valid, make it the first in the array so it's rendered prominently
          if (isValid) {
            // Move this position to the front of the array for emphasis
            this.hive.availableMoves = [
              [dropCol, dropRow],
              ...this.hive.availableMoves.filter(
                ([col, row]) => col !== dropCol || row !== dropRow
              )
            ]
          }
        }
      }
      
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

    if (!this.selectedPiece) return
    
    // Check if piece was dropped over the Hive
    if (this.hive && this.hive.isWithinBoard(canvasX, canvasY)) {
      // Calculate the drop position
      const [dropCol, dropRow] = this.hive.canvasToBoardCoords(canvasX, canvasY)
      
      // Check if this is a valid placement position in the Hive
      const validMoves = this.hive.getAvailablePlacementPositions()
      const isValidPosition = validMoves.some(
        ([col, row]) => col === dropCol && row === dropRow
      )
      
      if (isValidPosition && !this.hive.isOccupied(dropCol, dropRow)) {
        // Create a new insect of the same type
        const InsectClass = this.selectedPiece.constructor
        const newInsect = new InsectClass(0, 0, this.hive, this.selectedPiece.color)
        
        // Set required properties and transfer to Hive
        newInsect.lastTouched = Date.now()
        newInsect.setPosition(canvasX, canvasY)
        
        // Show available positions and handle drop
        this.hive.availableMoves = validMoves
        this.hive.handleInsectFromControlPanel(newInsect, canvasX, canvasY)
        
        // Clear our selected piece
        this.selectedPiece = null
      } else {
        // Invalid position - return to control panel
        this.returnInsectToControlPanel()
      }
    } else {
      // Dropped outside the Hive - return to control panel
      this.returnInsectToControlPanel()
    }
    
    // Reset available moves in the Hive
    if (this.hive) {
      this.hive.availableMoves = []
      this.hive.draw()
    }
    
    this.setBoardCursor(canvasX, canvasY)
    this.draw()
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
