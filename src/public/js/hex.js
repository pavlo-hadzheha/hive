import { Constants } from './constants.js'
import { ControlPanel } from './control-panel.js'

export class Hex {
  /** @type {import('./hive').Hive} */
  board = null

  /**
   * @param {number} x
   * @param {number} y
   * @param {import('./hive').Hive} board
   * @param {string?} color
   */
  constructor(x, y, board, color = Constants.DEFAULT_HEX_COLOR) {
    this.color = color
    this.isDragging = false
    this.lastTouched = null
    this.setPosition(x, y)
    this.setBoard(board)
    this.assertBoard(this.board)
    this.size = Constants.HEX_SIZE
  }

  setPosition(x, y) {
    this.x = x
    this.y = y
  }

  setColor(color) {
    this.color = color
  }

  setBoard(board) {
    this.board = board
  }

  setSize(size) {
    this.size = size
  }

  /**
   * @param {import('./hive').Hive} board - The board to draw on
   * @param {number} canvasX - The x coordinate in canvas space
   * @param {number} canvasY - The y coordinate in canvas space
   * @returns {void}
   */
  draw() {
    this.board.ctx.beginPath()

    // Apply stack offset to the canvas coordinates
    this.board.ctx.moveTo(this.x + this.size, this.y)

    for (let i = 1; i < Constants.HEX_SIDES; i++) {
      let angle = Constants.HEX_ANGLE * i
      this.board.ctx.lineTo(this.x + this.size * Math.cos(angle), this.y + this.size * Math.sin(angle))
    }

    this.board.ctx.closePath()

    this.board.ctx.fillStyle = this.color
    this.board.ctx.fill()

    // Draw col, row coordinates in the center of the hex
    // const fs = this.size / 3.5
    // this.board.ctx.font = `${fs}px Arial`
    // this.board.ctx.textAlign = 'center'
    // this.board.ctx.fillStyle = this.color === 'black' ? 'white' : 'black'
    // const [col, row] = this.board.canvasToBoardCoords(this.x, this.y)
    // this.board.ctx.fillText(`${col},${row}`, this.x, this.y + 5)

    // const [q, r] = this.board.constructor.offsetToAxial(col, row)
    // this.board.ctx.fillText(`${q},${r}`, this.x, this.y - 5)

    this.board.ctx.strokeStyle = this.color === 'black' ? 'white' : 'black'
    this.board.ctx.stroke()
  }

  assertBoard(board) {
    if (!this.board && !board) throw new ReferenceError('Instance of class Hex has no board set')
  }
}
