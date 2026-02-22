/**
 * Draws mute button + volume slider on the canvas.
 * Positioned at the bottom-right corner of the viewport.
 * Returns hit-test info so main.js can handle interactions.
 */

const SLIDER_WIDTH = 100
const SLIDER_HEIGHT = 6
const KNOB_RADIUS = 8
const BUTTON_SIZE = 28
const MARGIN = 16

/**
 * Draw audio controls and return their layout for hit testing.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} canvasWidth - Logical canvas width (CSS pixels)
 * @param {number} canvasHeight - Logical canvas height (CSS pixels)
 * @param {boolean} muted
 * @param {number} volume - 0..1
 * @returns {{ muteBtn: {x,y,w,h}, slider: {x,y,w,h,knobX} }}
 */
export function drawAudioControls(ctx, canvasWidth, canvasHeight, muted, volume) {
  // Position: bottom-right corner
  const rightEdge = canvasWidth - MARGIN
  const y = canvasHeight - MARGIN - KNOB_RADIUS

  // Slider sits to the left of the right edge
  const sliderX = rightEdge - SLIDER_WIDTH
  const sliderY = y - SLIDER_HEIGHT / 2

  // Mute button sits to the left of the slider
  const btnX = sliderX - BUTTON_SIZE - 8
  const btnY = y - BUTTON_SIZE / 2

  ctx.save()

  // Button background
  ctx.beginPath()
  ctx.roundRect(btnX, btnY, BUTTON_SIZE, BUTTON_SIZE, 4)
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'
  ctx.lineWidth = 1
  ctx.stroke()

  // Speaker icon
  ctx.font = '16px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = muted ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.7)'
  ctx.fillText(muted ? '\u{1F507}' : '\u{1F50A}', btnX + BUTTON_SIZE / 2, btnY + BUTTON_SIZE / 2)

  // Track background
  ctx.beginPath()
  ctx.roundRect(sliderX, sliderY, SLIDER_WIDTH, SLIDER_HEIGHT, 3)
  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  ctx.fill()

  // Filled portion
  const fillWidth = SLIDER_WIDTH * volume
  if (fillWidth > 0) {
    ctx.beginPath()
    ctx.roundRect(sliderX, sliderY, fillWidth, SLIDER_HEIGHT, 3)
    ctx.fillStyle = muted ? 'rgba(255,255,255,0.15)' : 'rgba(0, 180, 255, 0.6)'
    ctx.fill()
  }

  // Knob
  const knobX = sliderX + fillWidth
  ctx.beginPath()
  ctx.arc(knobX, y, KNOB_RADIUS, 0, Math.PI * 2)
  ctx.fillStyle = muted ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.85)'
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 4
  ctx.fill()
  ctx.shadowBlur = 0

  ctx.restore()

  return {
    muteBtn: { x: btnX, y: btnY, w: BUTTON_SIZE, h: BUTTON_SIZE },
    slider: { x: sliderX, y: sliderY - KNOB_RADIUS, w: SLIDER_WIDTH, h: SLIDER_HEIGHT + KNOB_RADIUS * 2, knobX },
  }
}

/**
 * Test if a point is inside the mute button.
 */
export function isPointInMuteBtn(layout, px, py) {
  if (!layout) return false
  const { x, y, w, h } = layout.muteBtn
  return px >= x && px <= x + w && py >= y && py <= y + h
}

/**
 * Test if a point is inside the slider area. Returns normalized value (0..1) or null.
 */
export function getSliderValue(layout, px, py) {
  if (!layout) return null
  const { x, y, w, h } = layout.slider
  if (px < x - KNOB_RADIUS || px > x + w + KNOB_RADIUS || py < y || py > y + h) return null
  return Math.max(0, Math.min(1, (px - x) / w))
}
