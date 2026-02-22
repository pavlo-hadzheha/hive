/**
 * Draw fullscreen matchmaking overlay when searching for opponent
 */
export function drawMatchmakingOverlay(ctx, canvasWidth, canvasHeight) {
  ctx.save()

  // Dark semi-transparent backdrop
  ctx.fillStyle = 'rgba(10, 10, 30, 0.85)'
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  const centerX = canvasWidth / 2
  const centerY = canvasHeight / 2

  // Spinning ring
  const t = Date.now() / 1000
  const ringRadius = 40
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + t * 2
    const alpha = ((i / 12 + t * 0.5) % 1)
    ctx.beginPath()
    ctx.arc(centerX, centerY - 60, ringRadius, angle, angle + 0.3)
    ctx.strokeStyle = `rgba(255, 204, 0, ${0.15 + alpha * 0.85})`
    ctx.stroke()
  }

  // "Searching for opponent" text
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 22px Arial'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('Searching for opponent', centerX, centerY + 10)

  // Pulsing dots
  const dotCount = 3
  const dotPhase = (Date.now() % 1500) / 1500
  const activeIdx = Math.floor(dotPhase * dotCount)
  for (let i = 0; i < dotCount; i++) {
    const alpha = i === activeIdx ? 1.0 : 0.3
    ctx.beginPath()
    ctx.arc(centerX - 12 + i * 12, centerY + 35, 3, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255, 204, 0, ${alpha})`
    ctx.fill()
  }

  // Cancel button is drawn by the normal button loop — just position it here
  // (the button is repositioned in createButtons)

  ctx.restore()
}

/**
 * Draw online status indicator on the control panel area (during gameplay)
 */
export function drawOnlineStatus(ctx, status, localPlayerIndex, panelX, panelY, panelWidth) {
  if (status !== 'playing') return

  const centerX = panelX + panelWidth / 2

  ctx.save()
  ctx.textAlign = 'center'

  ctx.font = 'bold 13px Arial'
  ctx.fillStyle = '#00cc66'
  ctx.fillText('Online Game', centerX, panelY + 25)

  ctx.font = '12px Arial'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillText(`You are Player ${localPlayerIndex + 1}`, centerX, panelY + 44)

  ctx.restore()
}

/**
 * Draw the move countdown timer on the board area.
 * @param {number} centerX — horizontal center
 * @param {number} topY    — top edge of the timer box
 */
export function drawMoveTimer(ctx, remainingMs, isLocalTurn, centerX, topY) {
  if (remainingMs === null) return

  const totalSec = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(totalSec / 60)
  const seconds = totalSec % 60
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  // Urgency color: green → yellow → red
  let color, glowColor
  if (totalSec > 20) {
    color = '#00ff88'
    glowColor = 'rgba(0, 255, 136, 0.4)'
  } else if (totalSec > 10) {
    color = '#ffcc00'
    glowColor = 'rgba(255, 204, 0, 0.4)'
  } else {
    color = '#ff3344'
    glowColor = 'rgba(255, 51, 68, 0.6)'
  }

  // Pulse effect in last 10 seconds
  let alpha = 1
  if (totalSec <= 10 && totalSec > 0) {
    alpha = Math.sin(Date.now() / 200) * 0.3 + 0.7
  }

  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.globalAlpha = alpha

  // Background box
  const boxW = 180
  const boxH = 56
  const boxX = centerX - boxW / 2
  const boxY = topY

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, 8)
  ctx.fill()

  ctx.strokeStyle = totalSec <= 10 ? 'rgba(255, 51, 68, 0.5)' : 'rgba(255, 255, 255, 0.1)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, 8)
  ctx.stroke()

  // Label
  ctx.font = 'bold 10px Arial'
  ctx.letterSpacing = '2px'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.fillText(isLocalTurn ? 'YOUR TIME' : "OPPONENT'S TIME", centerX, boxY + 14)
  ctx.letterSpacing = '0px'

  // Digital time display
  ctx.shadowColor = glowColor
  ctx.shadowBlur = 16
  ctx.fillStyle = color
  ctx.font = '600 36px "Courier New", "Lucida Console", monospace'
  ctx.fillText(timeStr, centerX, boxY + 38)
  ctx.shadowBlur = 0

  ctx.globalAlpha = 1
  ctx.restore()
}
