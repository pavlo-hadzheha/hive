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
