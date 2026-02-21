/**
 * Draw a dark glass button on the canvas
 */
export function drawButton(ctx, button) {
  ctx.save()

  // Rounded rect path
  let radius = button.cornerRadius
  if (button.width < 2 * radius) radius = button.width / 2
  if (button.height < 2 * radius) radius = button.height / 2

  ctx.beginPath()
  ctx.moveTo(button.x + radius, button.y)
  ctx.arcTo(button.x + button.width, button.y, button.x + button.width, button.y + button.height, radius)
  ctx.arcTo(button.x + button.width, button.y + button.height, button.x, button.y + button.height, radius)
  ctx.arcTo(button.x, button.y + button.height, button.x, button.y, radius)
  ctx.arcTo(button.x, button.y, button.x + button.width, button.y, radius)
  ctx.closePath()

  // Shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 2

  // Fill based on state
  if (button.isPressed) {
    ctx.fillStyle = '#4a4a8e'
  } else if (button.isHovered) {
    ctx.fillStyle = '#3a3a6e'
  } else {
    const gradient = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.height)
    gradient.addColorStop(0, '#2a2a4e')
    gradient.addColorStop(1, '#1a1a3e')
    ctx.fillStyle = gradient
  }
  ctx.fill()

  // Border
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 1
  ctx.strokeStyle = button.isHovered ? '#7a7aae' : '#5a5a8e'
  ctx.stroke()

  // Text
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.font = 'bold 14px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillText(button.text, button.x + button.width / 2, button.y + button.height / 2)

  ctx.restore()
}
