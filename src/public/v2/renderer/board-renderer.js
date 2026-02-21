import {
  HEX_SIZE,
  BOARD_BG_COLOR,
  GRID_HEX_COLOR,
  GRID_HEX_ALT_COLOR,
  GRID_HEX_STROKE,
  ORIGIN_HEX_COLOR,
  AVAILABLE_MOVE_HEX_COLOR,
  AVAILABLE_MOVE_HOVER_COLOR,
} from '../utils/constants.js'
import { boardToPixel, pixelToBoard } from '../model/hex-grid.js'
import { drawHex } from './hex.js'
import { drawPiece } from './piece-renderer.js'

export class BoardRenderer {
  constructor(ctx, { x = 0, y = 0, width, height, showOrigin = true }) {
    this.ctx = ctx
    this.x = x
    this.y = y
    this.width = width
    this.height = height
    this.showOrigin = showOrigin

    this.offsetX = 0
    this.offsetY = 0
    this.zoom = 1

    this._drawRequested = false
  }

  get centerX() {
    return this.x + this.width / 2 + this.offsetX
  }

  get centerY() {
    return this.y + this.height / 2 + this.offsetY
  }

  get hexSize() {
    return HEX_SIZE * this.zoom
  }

  setViewState(offsetX, offsetY, zoom) {
    this.offsetX = offsetX
    this.offsetY = offsetY
    this.zoom = zoom
  }

  boardToCanvasCoords(col, row) {
    const [px, py] = boardToPixel(col, row, this.hexSize)
    return [px + this.centerX, py + this.centerY]
  }

  canvasToBoardCoords(x, y) {
    const px = x - this.centerX
    const py = y - this.centerY
    return pixelToBoard(px, py, this.hexSize)
  }

  isWithinBoard(x, y, padding = 0) {
    return (
      x >= this.x - padding &&
      x <= this.x + this.width + padding &&
      y >= this.y - padding &&
      y <= this.y + this.height + padding
    )
  }

  isPieceUnderCursor(col, row, cursorX, cursorY) {
    const [pieceX, pieceY] = this.boardToCanvasCoords(col, row)
    const distance = Math.sqrt((pieceX - cursorX) ** 2 + (pieceY - cursorY) ** 2)
    return distance < this.hexSize * 0.9
  }

  getVisibleRange(offset = 0) {
    const [minCol, minRow] = this.canvasToBoardCoords(this.x, this.y)
    const [maxCol, maxRow] = this.canvasToBoardCoords(this.x + this.width, this.y + this.height)
    return [
      [minCol - offset, minRow - offset],
      [maxCol + offset, maxRow + offset],
    ]
  }

  clear() {
    const canvas = this.ctx.canvas
    this.ctx.fillStyle = BOARD_BG_COLOR
    this.ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  drawGrid() {
    const [[startCol, startRow], [endCol, endRow]] = this.getVisibleRange(2)

    for (let col = startCol; col <= endCol; col++) {
      for (let row = startRow; row <= endRow; row++) {
        const [x, y] = this.boardToCanvasCoords(col, row)

        if (this.isWithinBoard(x, y, this.hexSize)) {
          let color
          if (this.showOrigin && col === 0 && row === 0) {
            color = ORIGIN_HEX_COLOR
          } else {
            color = (col + row) % 2 === 0 ? GRID_HEX_COLOR : GRID_HEX_ALT_COLOR
          }
          drawHex(this.ctx, x, y, this.hexSize, color, GRID_HEX_STROKE)
        }
      }
    }
  }

  drawAvailableMoves(moves, draggedPiece) {
    if (!moves || moves.length === 0) return

    const [[minCol, minRow], [maxCol, maxRow]] = this.getVisibleRange(2)
    const visibleMoves = moves.filter(
      ([col, row]) => col >= minCol && col <= maxCol && row >= minRow && row <= maxRow
    )

    for (let i = 0; i < visibleMoves.length; i++) {
      const [col, row] = visibleMoves[i]
      const [x, y] = this.boardToCanvasCoords(col, row)

      if (this.isWithinBoard(x, y, this.hexSize)) {
        const isHovered = i === 0 && draggedPiece && !draggedPiece.deployed
        const color = isHovered ? AVAILABLE_MOVE_HOVER_COLOR : AVAILABLE_MOVE_HEX_COLOR

        // Glowing hex for available moves
        this.ctx.save()
        this.ctx.shadowColor = 'rgba(0, 255, 128, 0.6)'
        this.ctx.shadowBlur = isHovered ? 20 : 12
        drawHex(this.ctx, x, y, this.hexSize, color, 'rgba(0, 255, 128, 0.4)')
        this.ctx.restore()

        if (isHovered) {
          this.ctx.beginPath()
          this.ctx.arc(x, y, 5, 0, Math.PI * 2)
          this.ctx.fillStyle = '#00ff80'
          this.ctx.fill()
          this.ctx.closePath()
        }
      }
    }
  }

  drawPieces(boardPieces) {
    for (const piece of boardPieces) {
      const [canvasX, canvasY] = this.boardToCanvasCoords(piece.col, piece.row)
      if (this.isWithinBoard(canvasX, canvasY, this.hexSize)) {
        drawPiece(this.ctx, canvasX, canvasY, this.hexSize, piece)
      }
    }
  }

  drawDraggedPiece(piece, cx, cy) {
    drawPiece(this.ctx, cx, cy, this.hexSize, piece)
  }

  drawBorder() {
    this.ctx.beginPath()
    this.ctx.rect(this.x, this.y, this.width, this.height)
    this.ctx.strokeStyle = '#3a3a5e'
    this.ctx.lineWidth = 2
    this.ctx.stroke()
    this.ctx.closePath()
  }

  drawOutsideMask() {
    const canvas = this.ctx.canvas
    const dpr = window.devicePixelRatio || 1
    const w = canvas.width / dpr
    const h = canvas.height / dpr

    this.ctx.fillStyle = BOARD_BG_COLOR

    if (this.y > 0) {
      this.ctx.fillRect(0, 0, w, this.y)
    }
    if (this.y + this.height < h) {
      this.ctx.fillRect(0, this.y + this.height, w, h - (this.y + this.height))
    }
    if (this.x > 0) {
      this.ctx.fillRect(0, this.y, this.x, this.height)
    }
    if (this.x + this.width < w) {
      this.ctx.fillRect(this.x + this.width, this.y, w - (this.x + this.width), this.height)
    }
  }

  requestDraw(drawFn) {
    if (!this._drawRequested) {
      this._drawRequested = true
      requestAnimationFrame(() => {
        this._drawRequested = false
        drawFn()
      })
    }
  }
}
