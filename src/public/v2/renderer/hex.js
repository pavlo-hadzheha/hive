import { HEX_SIDES, HEX_ANGLE } from '../utils/constants.js'

/**
 * Get the vertices of a hexagon
 */
function getHexVertices(cx, cy, size) {
  const vertices = []
  for (let i = 0; i < HEX_SIDES; i++) {
    const angle = HEX_ANGLE * i
    vertices.push([cx + size * Math.cos(angle), cy + size * Math.sin(angle)])
  }
  return vertices
}

/**
 * Trace a hex path from vertices
 */
function traceHexPath(ctx, vertices) {
  ctx.beginPath()
  ctx.moveTo(vertices[0][0], vertices[0][1])
  for (let i = 1; i < vertices.length; i++) {
    ctx.lineTo(vertices[i][0], vertices[i][1])
  }
  ctx.closePath()
}

/**
 * Draw a flat hexagon (for grid cells — no shadows, just gradient)
 */
export function drawHex(ctx, cx, cy, size, fillColor, strokeColor = '#3a3a5e') {
  const vertices = getHexVertices(cx, cy, size)
  traceHexPath(ctx, vertices)

  ctx.fillStyle = fillColor
  ctx.fill()

  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 0.5
  ctx.stroke()
}

/**
 * Draw a 3D hexagon with radial gradient, drop shadow, and beveled edges
 */
export function drawHex3D(ctx, cx, cy, size, innerColor, outerColor, strokeColor = '#3a3a5e', options = {}) {
  const { shadow = true, glow = false, glowColor = 'rgba(0,255,128,0.6)' } = options
  const vertices = getHexVertices(cx, cy, size)

  ctx.save()

  // Drop shadow or glow
  if (glow) {
    ctx.shadowColor = glowColor
    ctx.shadowBlur = 18
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0
  } else if (shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetX = 2
    ctx.shadowOffsetY = 3
  }

  // Radial gradient fill
  const gradient = ctx.createRadialGradient(cx, cy - size * 0.2, size * 0.1, cx, cy, size)
  gradient.addColorStop(0, innerColor)
  gradient.addColorStop(1, outerColor)

  traceHexPath(ctx, vertices)
  ctx.fillStyle = gradient
  ctx.fill()

  // Reset shadow for edges
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0

  // Beveled edges — top-left edges lighter, bottom-right darker
  ctx.lineWidth = 1.5
  for (let i = 0; i < HEX_SIDES; i++) {
    const [x1, y1] = vertices[i]
    const [x2, y2] = vertices[(i + 1) % HEX_SIDES]

    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)

    // Edges 4, 5, 0 are top-left (highlight), 1, 2, 3 are bottom-right (shadow)
    if (i >= 4 || i === 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
    } else {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'
    }
    ctx.stroke()
  }

  // Outer stroke
  traceHexPath(ctx, vertices)
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 0.8
  ctx.stroke()

  ctx.restore()
}
