import { EventEmitter } from './event-emitter.js'

export class Button extends EventEmitter {
  /**
   * Creates a new button
   * @param {number} x - X coordinate of the button (top-left corner)
   * @param {number} y - Y coordinate of the button (top-left corner)
   * @param {number} width - Width of the button
   * @param {number} height - Height of the button
   * @param {string} text - Text to display on the button
   * @param {Function} action - Callback function to execute when button is clicked
   */
  constructor(x, y, width, height, text, action) {
    super()
    this.x = x
    this.y = y
    this.width = width
    this.height = height
    this.text = text
    this.action = action
    this.isHovered = false
    this.isPressed = false
    this.cornerRadius = 8 // Radius for rounded corners
  }

  /**
   * Checks if the given point is inside the button
   * @param {number} pointX - X coordinate to check
   * @param {number} pointY - Y coordinate to check
   * @returns {boolean} True if the point is inside the button
   */
  isPointInside(pointX, pointY) {
    return pointX >= this.x && pointX <= this.x + this.width && pointY >= this.y && pointY <= this.y + this.height
  }

  /**
   * Draw the button on the canvas context
   * @param {CanvasRenderingContext2D} ctx - Canvas context to draw on
   */
  draw(ctx) {
    // Save the current context state
    ctx.save()

    // Create rounded rectangle path
    this.roundRect(ctx, this.x, this.y, this.width, this.height, this.cornerRadius)

    // Add a subtle shadow for depth
    ctx.shadowColor = 'rgba(0, 0, 0, 0.2)'
    ctx.shadowBlur = 4
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 2

    // Button color based on state
    if (this.isPressed) {
      // Darker color when pressed
      ctx.fillStyle = '#9aa5e5'
    } else if (this.isHovered) {
      // Medium color when hovered
      ctx.fillStyle = '#b8c0f0'
    } else {
      // Gradient for normal state
      const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height)
      gradient.addColorStop(0, '#d0d8ff')
      gradient.addColorStop(1, '#c0c8f0')
      ctx.fillStyle = gradient
    }

    // Fill the button
    ctx.fill()

    // Reset shadow for the border
    ctx.shadowColor = 'transparent'

    // Button border
    ctx.lineWidth = 1
    ctx.strokeStyle = this.isHovered ? '#7080e0' : '#9090c0'
    ctx.stroke()

    // Button text with slight shadow for better readability
    ctx.fillStyle = '#303060'
    ctx.font = 'bold 14px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // Text shadow
    ctx.shadowColor = 'rgba(255, 255, 255, 0.5)'
    ctx.shadowBlur = 2
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 1

    // Draw the text
    ctx.fillText(this.text, this.x + this.width / 2, this.y + this.height / 2)

    // Restore the context
    ctx.restore()
  }

  /**
   * Create a rounded rectangle path
   * @param {CanvasRenderingContext2D} ctx - Canvas context
   * @param {number} x - X coordinate of top-left corner
   * @param {number} y - Y coordinate of top-left corner
   * @param {number} width - Width of rectangle
   * @param {number} height - Height of rectangle
   * @param {number} radius - Corner radius
   */
  roundRect(ctx, x, y, width, height, radius) {
    if (width < 2 * radius) radius = width / 2
    if (height < 2 * radius) radius = height / 2

    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.arcTo(x + width, y, x + width, y + height, radius)
    ctx.arcTo(x + width, y + height, x, y + height, radius)
    ctx.arcTo(x, y + height, x, y, radius)
    ctx.arcTo(x, y, x + width, y, radius)
    ctx.closePath()
  }

  /**
   * Handle mousedown event
   * @param {boolean} isPressed - Whether the button is being pressed
   */
  setPressed(isPressed) {
    this.isPressed = isPressed
  }
}
