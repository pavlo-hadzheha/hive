import {
  STACKED_X_OFFSET_MULTIPLIER,
  STACKED_Y_OFFSET_MULTIPLIER,
  PIECE_ICONS,
  PIECE_GRADIENT_COLORS,
  PLAYER_COLORS,
  AVAILABLE_MOVE_HEX_COLOR,
} from '../utils/constants.js'
import { drawHex3D } from './hex.js'

/**
 * Draw a game piece (3D hex + emoji icon with stack offset)
 */
export function drawPiece(ctx, cx, cy, size, piece, isHighlighted = false) {
  const stackOffX = STACKED_X_OFFSET_MULTIPLIER * piece.stackIndex
  const stackOffY = STACKED_Y_OFFSET_MULTIPLIER * piece.stackIndex

  const px = cx + stackOffX
  const py = cy + stackOffY

  // Determine player index for gradient colors
  const playerIdx = piece.color === PLAYER_COLORS[0] ? 0 : 1
  const [innerColor, outerColor] = PIECE_GRADIENT_COLORS[playerIdx]

  if (isHighlighted) {
    // Draw with available-move glow
    drawHex3D(ctx, px, py, size, innerColor, outerColor, 'rgba(0,255,128,0.5)', {
      shadow: false,
      glow: true,
      glowColor: AVAILABLE_MOVE_HEX_COLOR,
    })
  } else {
    drawHex3D(ctx, px, py, size, innerColor, outerColor, playerIdx === 1 ? '#555' : '#8a7a5a')
  }

  // Emoji icon
  const fontSize = size * 0.7
  ctx.save()
  ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(PIECE_ICONS[piece.type], px, py)
  ctx.restore()
}
