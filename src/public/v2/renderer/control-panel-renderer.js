import { HEX_SIZE, PANEL_BG_COLOR, PANEL_HEX_COLOR, PANEL_HEX_ALT_COLOR, GRID_HEX_STROKE, PLAYER_COLORS } from '../utils/constants.js'
import { boardToPixel, pixelToBoard } from '../model/hex-grid.js'
import { drawHex } from './hex.js'
import { drawPiece } from './piece-renderer.js'

export class ControlPanelRenderer {
  constructor(ctx, { x, y, width, height }) {
    this.ctx = ctx
    this.x = x
    this.y = y
    this.width = width
    this.height = height
  }

  get hexSize() {
    return HEX_SIZE
  }

  /**
   * Get the center point for a player column.
   * Player 0 (left column), Player 1 (right column).
   */
  getColumnCenter(playerIdx) {
    const colWidth = this.width / 2
    return {
      cx: this.x + colWidth * playerIdx + colWidth / 2,
      cy: this.y + this.height / 2,
    }
  }

  /**
   * Convert board-space col/row to canvas coords for a specific player column.
   */
  boardToCanvasCoords(col, row, playerIdx = -1) {
    // When playerIdx is -1, use old single-center behavior (for grid drawing)
    if (playerIdx === -1) {
      const cx = this.x + this.width / 2
      const cy = this.y + this.height / 2
      const [px, py] = boardToPixel(col, row, this.hexSize)
      return [px + cx, py + cy]
    }
    const { cx, cy } = this.getColumnCenter(playerIdx)
    const [px, py] = boardToPixel(col, row, this.hexSize)
    return [px + cx, py + cy]
  }

  /**
   * Convert canvas coords to board-space for a specific player column.
   */
  canvasToBoardCoords(canvasX, canvasY, playerIdx) {
    const { cx, cy } = this.getColumnCenter(playerIdx)
    return pixelToBoard(canvasX - cx, canvasY - cy, this.hexSize)
  }

  isWithinPanel(x, y, padding = 0) {
    return (
      x >= this.x - padding &&
      x <= this.x + this.width + padding &&
      y >= this.y - padding &&
      y <= this.y + this.height + padding
    )
  }

  isPieceUnderCursorAt(col, row, playerIdx, cursorX, cursorY) {
    const [pieceX, pieceY] = this.boardToCanvasCoords(col, row, playerIdx)
    const distance = Math.sqrt((pieceX - cursorX) ** 2 + (pieceY - cursorY) ** 2)
    return distance < this.hexSize * 0.9
  }

  /**
   * Layout hand pieces in a single column, one type per row.
   * Duplicates stack with slight horizontal offset.
   */
  layoutHand(hand, startRow) {
    const grouped = []
    let currentType = null
    let typeRow = startRow

    for (const piece of hand) {
      if (piece.type !== currentType) {
        currentType = piece.type
        typeRow = grouped.length === 0 ? startRow : typeRow + 1
      }
      const dupeIndex = grouped.filter((g) => g.piece.type === piece.type).length
      grouped.push({
        piece,
        col: dupeIndex * 0.3,
        row: typeRow,
      })
    }

    return grouped
  }

  draw(player1Hand, player2Hand, selectedPieceId) {
    const ctx = this.ctx

    // Solid panel background
    ctx.fillStyle = PANEL_BG_COLOR
    ctx.fillRect(this.x, this.y, this.width, this.height)

    // Left separator gradient
    const sepGrad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height)
    sepGrad.addColorStop(0, 'rgba(58, 58, 94, 0)')
    sepGrad.addColorStop(0.2, 'rgba(58, 58, 94, 0.8)')
    sepGrad.addColorStop(0.8, 'rgba(58, 58, 94, 0.8)')
    sepGrad.addColorStop(1, 'rgba(58, 58, 94, 0)')
    ctx.beginPath()
    ctx.moveTo(this.x + 1, this.y)
    ctx.lineTo(this.x + 1, this.y + this.height)
    ctx.strokeStyle = sepGrad
    ctx.lineWidth = 2
    ctx.stroke()

    // Background grid
    this.#drawGrid()

    // Center divider between columns
    const divX = this.x + this.width / 2
    const divGrad = ctx.createLinearGradient(divX, this.y, divX, this.y + this.height)
    divGrad.addColorStop(0, 'rgba(58, 58, 94, 0)')
    divGrad.addColorStop(0.3, 'rgba(58, 58, 94, 0.4)')
    divGrad.addColorStop(0.7, 'rgba(58, 58, 94, 0.4)')
    divGrad.addColorStop(1, 'rgba(58, 58, 94, 0)')
    ctx.beginPath()
    ctx.moveTo(divX, this.y)
    ctx.lineTo(divX, this.y + this.height)
    ctx.strokeStyle = divGrad
    ctx.lineWidth = 1
    ctx.stroke()

    // Draw both player sections side by side
    const startRow = -3
    this.#drawPlayerSection(player1Hand, startRow, 0, 'PLAYER 1', selectedPieceId)
    this.#drawPlayerSection(player2Hand, startRow, 1, 'PLAYER 2', selectedPieceId)
  }

  #drawPlayerSection(hand, startRow, playerIdx, label, selectedPieceId) {
    const ctx = this.ctx
    const layout = this.layoutHand(hand, startRow)
    const { cx } = this.getColumnCenter(playerIdx)

    // Player label
    const [, labelY] = this.boardToCanvasCoords(0, startRow - 1, playerIdx)

    ctx.save()
    ctx.font = 'bold 11px Arial'
    ctx.textAlign = 'center'
    ctx.letterSpacing = '2px'
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.fillText(label, cx, labelY + 4)

    // Underline accent in player color
    const color = PLAYER_COLORS[playerIdx]
    const underY = labelY + 12
    ctx.beginPath()
    ctx.moveTo(cx - 30, underY)
    ctx.lineTo(cx + 30, underY)
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.globalAlpha = 0.5
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.restore()

    // Draw pieces
    for (const { piece, col, row } of layout) {
      if (piece.id === selectedPieceId) continue
      const [canvasX, canvasY] = this.boardToCanvasCoords(col, row, playerIdx)
      if (this.isWithinPanel(canvasX, canvasY, this.hexSize)) {
        drawPiece(ctx, canvasX, canvasY, this.hexSize, piece)
      }
    }

    // Count badges
    this.#drawCountBadges(layout, playerIdx, selectedPieceId)
  }

  #drawCountBadges(layout, playerIdx, selectedPieceId) {
    const ctx = this.ctx
    const typeCounts = new Map()

    for (const { piece, col, row } of layout) {
      if (piece.id === selectedPieceId) continue
      const key = piece.type
      if (!typeCounts.has(key)) {
        typeCounts.set(key, { count: 0, col, row })
      }
      typeCounts.get(key).count++
    }

    for (const [, { count, col, row }] of typeCounts) {
      if (count <= 1) continue

      const [cx, cy] = this.boardToCanvasCoords(col, row, playerIdx)
      const badgeX = cx + this.hexSize * 0.7
      const badgeY = cy - this.hexSize * 0.6

      ctx.save()
      ctx.beginPath()
      ctx.arc(badgeX, badgeY, 9, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(0, 180, 255, 0.8)'
      ctx.shadowColor = 'rgba(0, 180, 255, 0.5)'
      ctx.shadowBlur = 6
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'
      ctx.lineWidth = 1
      ctx.stroke()

      ctx.font = 'bold 10px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = 'white'
      ctx.fillText(count.toString(), badgeX, badgeY)
      ctx.restore()
    }
  }

  getPieceAtCanvasPos(player1Hand, player2Hand, canvasX, canvasY) {
    const startRow = -3
    const p1Layout = this.layoutHand(player1Hand, startRow)
    const p2Layout = this.layoutHand(player2Hand, startRow)

    // Check player 1 (left column)
    for (let i = p1Layout.length - 1; i >= 0; i--) {
      const { piece, col, row } = p1Layout[i]
      if (this.isPieceUnderCursorAt(col, row, 0, canvasX, canvasY)) {
        return piece
      }
    }

    // Check player 2 (right column)
    for (let i = p2Layout.length - 1; i >= 0; i--) {
      const { piece, col, row } = p2Layout[i]
      if (this.isPieceUnderCursorAt(col, row, 1, canvasX, canvasY)) {
        return piece
      }
    }

    return null
  }

  #drawGrid() {
    const cx = this.x + this.width / 2
    const cy = this.y + this.height / 2
    const [minCol, minRow] = pixelToBoard(this.x - cx, this.y - cy, this.hexSize)
    const [maxCol, maxRow] = pixelToBoard(this.x + this.width - cx, this.y + this.height - cy, this.hexSize)

    for (let col = minCol - 1; col <= maxCol + 1; col++) {
      for (let row = minRow - 1; row <= maxRow + 1; row++) {
        const [px, py] = boardToPixel(col, row, this.hexSize)
        const x = px + cx
        const y = py + cy
        if (this.isWithinPanel(x, y, this.hexSize)) {
          const color = (col + row) % 2 === 0 ? PANEL_HEX_COLOR : PANEL_HEX_ALT_COLOR
          drawHex(this.ctx, x, y, this.hexSize, color, GRID_HEX_STROKE)
        }
      }
    }
  }
}
