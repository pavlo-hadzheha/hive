import { PLAYER_COLORS } from '../utils/constants.js'

/**
 * Draw the AI setup overlay (color picker + difficulty selector + start/cancel)
 */
export function drawAISetupOverlay(ctx, canvasWidth, canvasHeight, selectedColor, selectedDifficulty) {
  ctx.save()

  // Dark backdrop
  ctx.fillStyle = 'rgba(10, 10, 30, 0.9)'
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  const cx = canvasWidth / 2
  const cy = canvasHeight / 2

  // Title
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 24px Arial'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('Play vs AI', cx, cy - 140)

  // Color selection label
  ctx.font = 'bold 14px Arial'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillText('Choose your color', cx, cy - 95)

  // Color swatches
  const swatchSize = 40
  const swatchGap = 30
  const swatchY = cy - 60

  for (let i = 0; i < 2; i++) {
    const sx = cx + (i - 0.5) * (swatchSize + swatchGap)

    // Selection ring
    if (selectedColor === i) {
      ctx.strokeStyle = '#00ff88'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(sx, swatchY, swatchSize / 2 + 6, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Swatch circle
    ctx.beginPath()
    ctx.arc(sx, swatchY, swatchSize / 2, 0, Math.PI * 2)
    ctx.fillStyle = PLAYER_COLORS[i]
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Label
    ctx.font = '11px Arial'
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.fillText(i === 0 ? 'White' : 'Black', sx, swatchY + swatchSize / 2 + 16)
  }

  // Difficulty selection label
  ctx.font = 'bold 14px Arial'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillText('Difficulty', cx, cy + 20)

  // Difficulty buttons
  const difficulties = ['easy', 'medium', 'hard']
  const diffLabels = ['Easy', 'Medium', 'Hard']
  const btnW = 80
  const btnH = 34
  const btnGap = 12
  const totalBtnW = difficulties.length * btnW + (difficulties.length - 1) * btnGap
  const btnStartX = cx - totalBtnW / 2
  const btnY = cy + 42

  for (let i = 0; i < difficulties.length; i++) {
    const bx = btnStartX + i * (btnW + btnGap)
    const isSelected = selectedDifficulty === difficulties[i]

    ctx.beginPath()
    ctx.roundRect(bx, btnY, btnW, btnH, 6)

    if (isSelected) {
      ctx.fillStyle = 'rgba(0, 255, 136, 0.25)'
      ctx.fill()
      ctx.strokeStyle = '#00ff88'
      ctx.lineWidth = 2
      ctx.stroke()
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    ctx.font = isSelected ? 'bold 13px Arial' : '13px Arial'
    ctx.fillStyle = isSelected ? '#00ff88' : 'rgba(255, 255, 255, 0.7)'
    ctx.fillText(diffLabels[i], bx + btnW / 2, btnY + btnH / 2)
  }

  ctx.restore()
}

/**
 * Hit-test for AI setup overlay controls.
 * Returns { type: 'color', value: 0|1 } or { type: 'difficulty', value: string } or null
 */
export function hitTestAISetup(canvasWidth, canvasHeight, x, y) {
  const cx = canvasWidth / 2
  const cy = canvasHeight / 2

  // Color swatches
  const swatchSize = 40
  const swatchGap = 30
  const swatchY = cy - 60

  for (let i = 0; i < 2; i++) {
    const sx = cx + (i - 0.5) * (swatchSize + swatchGap)
    const dist = Math.sqrt((x - sx) ** 2 + (y - swatchY) ** 2)
    if (dist <= swatchSize / 2 + 6) {
      return { type: 'color', value: i }
    }
  }

  // Difficulty buttons
  const difficulties = ['easy', 'medium', 'hard']
  const btnW = 80
  const btnH = 34
  const btnGap = 12
  const totalBtnW = difficulties.length * btnW + (difficulties.length - 1) * btnGap
  const btnStartX = cx - totalBtnW / 2
  const btnY = cy + 42

  for (let i = 0; i < difficulties.length; i++) {
    const bx = btnStartX + i * (btnW + btnGap)
    if (x >= bx && x <= bx + btnW && y >= btnY && y <= btnY + btnH) {
      return { type: 'difficulty', value: difficulties[i] }
    }
  }

  return null
}

/**
 * Draw AI status indicator on the control panel (during AI gameplay)
 */
export function drawAIStatus(ctx, difficulty, aiPlayerIndex, panelX, panelY, panelWidth) {
  const centerX = panelX + panelWidth / 2

  ctx.save()
  ctx.textAlign = 'center'

  ctx.font = 'bold 13px Arial'
  ctx.fillStyle = '#cc88ff'
  ctx.fillText(`AI Game (${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)})`, centerX, panelY + 25)

  ctx.font = '12px Arial'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fillText(`You are Player ${(1 - aiPlayerIndex) + 1}`, centerX, panelY + 44)

  ctx.restore()
}

/**
 * Draw "Thinking..." indicator when AI is computing
 */
export function drawAIThinking(ctx, centerX, topY) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Background box
  const boxW = 140
  const boxH = 36
  const boxX = centerX - boxW / 2
  const boxY = topY

  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, 8)
  ctx.fill()

  ctx.strokeStyle = 'rgba(204, 136, 255, 0.3)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, 8)
  ctx.stroke()

  // "Thinking" text
  ctx.font = 'bold 14px Arial'
  ctx.fillStyle = '#cc88ff'
  ctx.fillText('Thinking', centerX - 12, boxY + boxH / 2)

  // Animated dots
  const dotCount = 3
  const dotPhase = (Date.now() % 1200) / 1200
  const activeIdx = Math.floor(dotPhase * dotCount)
  for (let i = 0; i < dotCount; i++) {
    const alpha = i === activeIdx ? 1.0 : 0.3
    ctx.beginPath()
    ctx.arc(centerX + 26 + i * 8, boxY + boxH / 2, 2.5, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(204, 136, 255, ${alpha})`
    ctx.fill()
  }

  ctx.restore()
}
