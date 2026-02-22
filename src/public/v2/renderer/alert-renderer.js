import { AlertType } from '../ui/alert.js'

const CARD_WIDTH = 400
const CARD_HEIGHT = 76
const CARD_MARGIN = 20
const CARD_GAP = 10
const CORNER_RADIUS = 12

const STYLES = {
  [AlertType.INFO]: {
    bg: 'rgba(30, 40, 80, 0.9)',
    border: 'rgba(80, 140, 255, 0.6)',
    accent: '#5090ff',
    text: 'rgba(255, 255, 255, 0.9)',
  },
  [AlertType.WARNING]: {
    bg: 'rgba(80, 20, 20, 0.9)',
    border: 'rgba(255, 80, 60, 0.6)',
    accent: '#ff4040',
    text: 'rgba(255, 220, 220, 0.95)',
  },
  [AlertType.SUCCESS]: {
    bg: 'rgba(15, 60, 30, 0.9)',
    border: 'rgba(0, 200, 100, 0.6)',
    accent: '#00cc66',
    text: 'rgba(220, 255, 230, 0.95)',
  },
}

/**
 * Draw all active alerts stacked from bottom-left
 */
export function drawAlerts(ctx, alerts, canvasHeight) {
  if (!alerts || alerts.length === 0) return

  for (let i = 0; i < alerts.length; i++) {
    const alert = alerts[i]
    const style = STYLES[alert.type] || STYLES[AlertType.INFO]

    const x = CARD_MARGIN
    const y = canvasHeight - CARD_MARGIN - (CARD_HEIGHT + CARD_GAP) * (i + 1)

    // Slide-in offset based on opacity (slides from left)
    const slideOffset = (1 - alert.opacity) * -40

    ctx.save()
    ctx.globalAlpha = alert.opacity
    ctx.translate(slideOffset, 0)

    // Shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'
    ctx.shadowBlur = 12
    ctx.shadowOffsetY = 4

    // Card background
    roundedRect(ctx, x, y, CARD_WIDTH, CARD_HEIGHT, CORNER_RADIUS)
    ctx.fillStyle = style.bg
    ctx.fill()

    // Reset shadow
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0

    // Border
    roundedRect(ctx, x, y, CARD_WIDTH, CARD_HEIGHT, CORNER_RADIUS)
    ctx.strokeStyle = style.border
    ctx.lineWidth = 1
    ctx.stroke()

    // Accent bar on left
    ctx.beginPath()
    ctx.moveTo(x + CORNER_RADIUS, y)
    ctx.arcTo(x, y, x, y + CARD_HEIGHT, CORNER_RADIUS)
    ctx.arcTo(x, y + CARD_HEIGHT, x + CORNER_RADIUS, y + CARD_HEIGHT, CORNER_RADIUS)
    ctx.lineTo(x + 4, y + CARD_HEIGHT)
    ctx.lineTo(x + 4, y)
    ctx.closePath()
    ctx.fillStyle = style.accent
    ctx.fill()

    // Text
    ctx.font = '20px Arial, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = style.text
    ctx.fillText(alert.message, x + 14, y + CARD_HEIGHT / 2, CARD_WIDTH - 24)

    ctx.restore()
  }
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
