import { Constants } from './constants.js'
import { Hex } from './hex.js'
import { EventEmitter } from './event-emitter.js'

/**
 * BoardEvents - defines and documents all board event names
 *
 * All events receive the raw DOM event (MouseEvent/WheelEvent) as their first argument.
 *
 * Events:
 *   board:wheel                - user scrolled the board (WheelEvent)
 *   board:mousedown            - mouse button pressed (MouseEvent)
 *   board:mouseup              - mouse button released (MouseEvent)
 *   board:mousemove            - mouse moved over canvas (MouseEvent)
 *   board:mouseenter           - mouse entered canvas (MouseEvent)
 *   board:mouseleave           - mouse left canvas (MouseEvent)
 *   board:click                - mouse clicked on board (MouseEvent)
 *   board:dblclick             - double-clicked on board (MouseEvent)
 *   board:contextmenu          - context menu requested (MouseEvent)
 *   board:draw                 - board finished drawing/repainting
 *   board:resize               - canvas resized (width, height)
 */
export const BoardEvents = {
  // Board-wide events
  WHEEL: 'board:wheel',
  MOUSEDOWN: 'board:mousedown',
  MOUSEUP: 'board:mouseup',
  MOUSEMOVE: 'board:mousemove',
  MOUSEENTER: 'board:mouseenter',
  MOUSELEAVE: 'board:mouseleave',
  CLICK: 'board:click',
  DBLCLICK: 'board:dblclick',
  CONTEXTMENU: 'board:contextmenu',

  // Draw/resize
  DRAW: 'board:draw',
  RESIZE: 'board:resize',
}

export class Board extends EventEmitter {
  // Instance Properties
  /** @type {HTMLCanvasElement} */
  canvas

  /** @type {CanvasRenderingContext2D} */
  ctx

  // Constructor
  /**
   * @param {HTMLCanvasElement} canvas
   *
   * @param {Object} [opts] Rectangle parameters for positioning
   *
   * @param {number} [opts.x=0] X coordinate of top-left corner
   * @param {number} [opts.y=0] Y coordinate of top-left corner
   *
   * @param {boolean} [opts.origin=false] Draw the origin hex
   * @param {string} [opts.originColor='orange'] Color of the origin hex
   *
   * @param {boolean} [opts.xaxis=false] Draw the x-axis
   * @param {string} [opts.xaxisColor='red'] Color of the x-axis
   *
   * @param {boolean} [opts.yaxis=false] Draw the y-axis
   * @param {string} [opts.yaxisColor='blue'] Color of the y-axis
   *
   * @param {number} [opts.width] Width of the board (defaults to 80% of canvas)
   * @param {number} [opts.height] Height of the board (defaults to canvas height)
   *
   * @param {string} [opts.stripedHexColor] Color of the striped pattern
   * @param {string} [opts.hexColor] Color of the hexagons
   *
   * @param {string} [opts.pieceColor] Color of the insects
   *
   * @param {boolean} [opts.centerPointIndicator=false] Draw the center point indicator
   * @param {boolean} [opts.effectiveCenterPointIndicator=false] Draw the effective center point indicator
   *
   * @param {boolean} [opts.showCoordinateInfo=false] Draw the coordinate info
   * @param {boolean|string} [opts.scrollable=false] Whether the board is scrollable. Can be:
   *   - true: scrollable in both directions
   *   - false: not scrollable
   *   - 'vertical': only scrollable vertically
   *   - 'horizontal': only scrollable horizontally
   */
  constructor(
    canvas,
    {
      width,
      height,
      x = 0,
      y = 0,
      origin,
      xaxis,
      yaxis,
      xaxisColor = 'rgba(255, 0, 0, 0.3)',
      yaxisColor = 'rgba(0, 0, 255, 0.3)',
      zoom = 1,
      scrollable,
      stripedHexColor = Constants.DEFAULT_HEX_STRIPE_COLOR,
      hexColor = Constants.DEFAULT_HEX_COLOR,
      pieceColor = Constants.DEFAULT_PIECE_COLOR,
      centerPointIndicator,
      effectiveCenterPointIndicator,
      showCoordinateInfo,
    } = {}
  ) {
    super()
    this.canvas = canvas
    this.ctx = this.canvas.getContext('2d', { alpha: false })

    this.height = height || this.canvas.height
    this.origin = origin
    this.xaxis = xaxis
    this.yaxis = yaxis
    this.xaxisColor = xaxisColor
    this.yaxisColor = yaxisColor
    this.centerPointIndicator = centerPointIndicator
    this.effectiveCenterPointIndicator = effectiveCenterPointIndicator
    this.showCoordinateInfo = showCoordinateInfo
    this.stripedHexColor = stripedHexColor
    this.hexColor = hexColor

    this.pieceColor = pieceColor

    // Handle scrollable options
    this.scrollable = scrollable
    this.offsetX = 0
    this.offsetY = 0
    this.zoom = zoom

    // Set board rectangle properties
    this.x = x
    this.y = y
    this.width = width || this.canvas.width
    this.height = height || this.canvas.height

    this.insects = []

    // Selected piece public property
    this.selectedPiece = null
  }

  get centerX() {
    return this.x + this.width / 2 + this.offsetX
  }

  get centerY() {
    return this.y + this.height / 2 + this.offsetY
  }

  get hexSize() {
    return Constants.HEX_SIZE * this.zoom
  }

  isWithinBoard(x, y, padding = 0) {
    return (
      x >= this.x - padding &&
      x <= this.x + this.width + padding &&
      y >= this.y - padding &&
      y <= this.y + this.height + padding
    )
  }

  setBoardCursor(x, y) {
    const isHexUnderCursor = this.insects.some((p) => this.isPieceUnderCursor(p.col, p.row, x, y))
    if (this.selectedPiece) {
      this.canvas.style.cursor = 'grabbing'
    } else if (isHexUnderCursor) {
      this.canvas.style.cursor = 'grab'
    } else {
      this.canvas.style.cursor = 'default'
    }
  }

  isPieceUnderCursor(col, row, x, y) {
    // Convert the piece's cell coordinates to canvas coordinates
    const [pieceCanvasX, pieceCanvasY] = this.boardToCanvasCoords(col, row)

    // Calculate distance from cursor to piece center
    const distance = Math.sqrt(Math.pow(pieceCanvasX - x, 2) + Math.pow(pieceCanvasY - y, 2))

    // Check if the distance is less than the hex size (piece is under cursor)
    return distance < this.hexSize * 0.9 // Using 0.9 as a factor to provide some margin
  }

  /**
   * Converts board coordinates to canvas coordinates
   * @param {number} col - X coordinate in board space (0,0 is center)
   * @param {number} row - Y coordinate in board space (0,0 is center)
   * @returns {[number, number]} Canvas coordinates [canvasX, canvasY]
   */
  boardToCanvasCoords(col, row) {
    // Convert from board coordinates (centered at 0,0) to canvas coordinates
    const w = this.hexSize
    const SIN_60 = Math.sqrt(3) / 2
    return [1.5 * w * col + this.centerX, 2 * SIN_60 * w * row + (col & 1) * w * SIN_60 + this.centerY]
  }

  /**
   * Converts canvas coordinates to board coordinates
   * @param {number} x - X coordinate in canvas space
   * @param {number} y - Y coordinate in canvas space
   * @returns {[number, number]} Board coordinates [boardX, boardY]
   */
  canvasToBoardCoords(x, y) {
    const w = this.hexSize

    // First, calculate the boardX since boardY calculation depends on it
    const col = Math.round((x - this.centerX) / (w * 1.5))
    const isOdd = col & 1

    // Now calculate boardY, accounting for the odd column offset
    // Need to add back the offset that was subtracted in boardToCanvasCoords
    const row = Math.round((y - this.centerY - (isOdd * w * Math.sqrt(3)) / 2) / (Math.sqrt(3) * w))

    return [col, row]
  }

  getVisibleRange(offset = 0) {
    const [minVisibleX, minVisibleY] = this.canvasToBoardCoords(this.x, this.y)
    const [maxVisibleX, maxVisibleY] = this.canvasToBoardCoords(this.x + this.width, this.y + this.height)
    return [
      [minVisibleX - offset, minVisibleY - offset],
      [maxVisibleX + offset, maxVisibleY + offset],
    ]
  }

  /**
   * Converts offset coordinates (cellX, cellY) to axial coordinates (q, r) using odd-q system
   * @param {number} col - The column in offset coordinates (x-coordinate)
   * @param {number} row - The row in offset coordinates (y-coordinate)
   * @returns {[number, number]} - The axial coordinates [q, r]
   */
  static offsetToAxial(col, row) {
    const q = col
    const r = row - (col - (col & 1)) / 2
    return [q, r]
  }

  /**
   * Converts axial coordinates (q, r) to offset coordinates (cellX, cellY) using odd-q system
   * @param {number} q - The q-coordinate in axial system
   * @param {number} r - The r-coordinate in axial system
   * @returns {[number, number]} - The offset coordinates [cellX, cellY]
   */
  static axialToOffset(q, r) {
    const col = q
    const row = r + (q - (q & 1)) / 2
    return [col, row]
  }

  /**
   * @param {number} cellX1
   * @param {number} cellY1
   * @param {number} cellX2
   * @param {number} cellY2
   * @returns {boolean}
   */
  static isNeighbor(cellX1, cellY1, cellX2, cellY2) {
    const [q1, r1] = Board.offsetToAxial(cellX1, cellY1)
    const [q2, r2] = Board.offsetToAxial(cellX2, cellY2)

    const dq = q2 - q1
    const dr = r2 - r1

    return Constants.AXIAL_DIRECTIONS.some(([dx, dy]) => dq === dx && dr === dy)
  }

  // Utility Instance Methods

  /**
   * @param {number} col
   * @param {number} row
   * @returns {number[][]}
   */
  static getNeighborPositions(col, row) {
    const neighbors = []
    const [q, r] = Board.offsetToAxial(col, row)

    Constants.AXIAL_DIRECTIONS.forEach(([dx, dy]) => {
      neighbors.push([q + dx, r + dy])
    })

    return neighbors.map(([q, r]) => Board.axialToOffset(q, r))
  }

  /**
   * @param {number} origCol
   * @param {number} origRow
   * @param {number} destCol
   * @param {number} destRow
   * @returns {number[][]}
   */
  static getAdjacentDirections(origCol, origRow, destCol, destRow, axial = false) {
    const [q1, r1] = this.offsetToAxial(origCol, origRow)
    const [q2, r2] = this.offsetToAxial(destCol, destRow)

    const dq = q2 - q1
    const dr = r2 - r1

    if (axial) {
      return Constants.ADJACENT_AXIAL_DIRECTIONS[`${dq},${dr}`]
    }

    return Constants.ADJACENT_AXIAL_DIRECTIONS[`${dq},${dr}`].map(([dx, dy]) => Board.axialToOffset(dx, dy))
  }

  drawGrid() {
    console.log('drawing grid:board');

    // Calculate the visible range in board coordinates
    const [[startCol, startRow], [endCol, endRow]] = this.getVisibleRange(2)

    // Draw the hexagons based on visible range
    for (let col = startCol; col <= endCol; col++) {
      for (let row = startRow; row <= endRow; row++) {
        const [x, y] = this.boardToCanvasCoords(col, row)

        // Check if the hex is within the board boundaries (with padding)
        if (this.isWithinBoard(x, y, this.hexSize)) {
          const hex = new Hex(x, y, this)
          hex.setSize(this.hexSize)

          // Highlight the origin (0,0) hex differently
          if (this.origin && col === 0 && row === 0) {
            hex.setColor(Constants.ORIGIN_HEX_COLOR)
          } else {
            // Alternating colors for better grid visibility
            const color = (col + row) % 2 === 0 ? this.hexColor : this.stripedHexColor
            hex.setColor(color)
          }

          hex.draw()
        }
      }
    }

    // Draw axes lines through center
    const [originX, originY] = this.boardToCanvasCoords(0, 0)

    // X-axis
    if (this.xaxis) {
      this.ctx.beginPath()
      this.ctx.strokeStyle = this.xaxisColor
      this.ctx.lineWidth = 1
      this.ctx.moveTo(this.boardX, originY)
      this.ctx.lineTo(this.boardX + this.width, originY)
      this.ctx.stroke()
    }

    // Y-axis
    if (this.yaxis) {
      this.ctx.beginPath()
      this.ctx.strokeStyle = this.yaxisColor
      this.ctx.moveTo(originX, this.y)
      this.ctx.lineTo(originX, this.x + this.height)
      this.ctx.stroke()
    }

    // Draw original center point indicator
    if (this.centerPointIndicator) {
      this.ctx.beginPath()
      this.ctx.arc(this.centerX, this.centerY, 3, 0, Math.PI * 2)
      this.ctx.fillStyle = 'red'
      this.ctx.fill()
      this.ctx.closePath()
    }

    // Draw effective center point (with offset) indicator
    if (this.effectiveCenterPointIndicator) {
      this.ctx.beginPath()
      this.ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 3, 0, Math.PI * 2)
      this.ctx.fillStyle = 'blue'
      this.ctx.fill()
      this.ctx.closePath()
    }

    // Draw coordinate info
    if (this.showCoordinateInfo) {
      this.ctx.font = '12px Arial'
      this.ctx.fillStyle = 'black'
      this.ctx.textAlign = 'left'
      this.ctx.fillText(`Offset: (${Math.round(this.offsetX)}, ${Math.round(this.offsetY)})`, this.x + 10, this.y + 20)
    }

    // Reset line width
    this.ctx.lineWidth = 1
  }

  requestDraw() {
    if (!this._drawRequested) {
      this._drawRequested = true
      requestAnimationFrame(() => {
        this._drawRequested = false
        this.draw()
      })
    }
  }

  clear() {
    this.ctx.beginPath()
    this.ctx.rect(0, 0, this.canvas.width, this.canvas.height)
    this.ctx.fillStyle = 'white'
    this.ctx.fill()
    this.ctx.stroke()
    this.ctx.closePath()
  }
}
