/**
 * Create a button data object
 */
export function createButton(x, y, width, height, text, action) {
  return {
    x,
    y,
    width,
    height,
    text,
    action,
    isHovered: false,
    isPressed: false,
    cornerRadius: 8,
  }
}

/**
 * Check if a point is inside a button
 */
export function isPointInsideButton(button, px, py) {
  return px >= button.x && px <= button.x + button.width && py >= button.y && py <= button.y + button.height
}
