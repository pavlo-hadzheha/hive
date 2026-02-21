import { AXIAL_DIRECTIONS, ADJACENT_AXIAL_DIRECTIONS } from '../utils/constants.js'

/**
 * Converts offset coordinates (col, row) to axial coordinates (q, r) using odd-q system
 */
export function offsetToAxial(col, row) {
  const q = col
  const r = row - (col - (col & 1)) / 2
  return [q, r]
}

/**
 * Converts axial coordinates (q, r) to offset coordinates (col, row) using odd-q system
 */
export function axialToOffset(q, r) {
  const col = q
  const row = r + (q - (q & 1)) / 2
  return [col, row]
}

/**
 * Checks if two cells are neighbors
 */
export function isNeighbor(col1, row1, col2, row2) {
  const [q1, r1] = offsetToAxial(col1, row1)
  const [q2, r2] = offsetToAxial(col2, row2)

  const dq = q2 - q1
  const dr = r2 - r1

  return AXIAL_DIRECTIONS.some(([dx, dy]) => dq === dx && dr === dy)
}

/**
 * Get all 6 neighbor positions of a cell (in offset coordinates)
 */
export function getNeighborPositions(col, row) {
  const [q, r] = offsetToAxial(col, row)

  return AXIAL_DIRECTIONS.map(([dx, dy]) => axialToOffset(q + dx, r + dy))
}

/**
 * Get the two adjacent directions between two neighboring cells
 * @param {boolean} axial - if true, return axial directions; otherwise offset
 */
export function getAdjacentDirections(origCol, origRow, destCol, destRow, axial = false) {
  const [q1, r1] = offsetToAxial(origCol, origRow)
  const [q2, r2] = offsetToAxial(destCol, destRow)

  const dq = q2 - q1
  const dr = r2 - r1

  const dirs = ADJACENT_AXIAL_DIRECTIONS[`${dq},${dr}`]
  if (!dirs) return []

  if (axial) return dirs

  return dirs.map(([dx, dy]) => axialToOffset(dx, dy))
}

/**
 * Convert board offset coords to pixel position relative to a center point
 */
export function boardToPixel(col, row, hexSize) {
  const SIN_60 = Math.sqrt(3) / 2
  const px = 1.5 * hexSize * col
  const py = 2 * SIN_60 * hexSize * row + (col & 1) * hexSize * SIN_60
  return [px, py]
}

/**
 * Convert pixel position to board offset coords using cube rounding
 */
export function pixelToBoard(px, py, hexSize) {
  const SIN_60 = Math.sqrt(3) / 2

  // Estimate col first
  const colEstimate = px / (1.5 * hexSize)
  const col = Math.round(colEstimate)
  const isOdd = col & 1

  // Estimate row
  const rowEstimate = (py - isOdd * hexSize * SIN_60) / (2 * SIN_60 * hexSize)
  const row = Math.round(rowEstimate)

  return [col, row]
}

/**
 * Round fractional axial coordinates to nearest hex using cube rounding
 */
export function axialRound(q, r) {
  const s = -q - r
  let rq = Math.round(q)
  let rr = Math.round(r)
  let rs = Math.round(s)

  const dq = Math.abs(rq - q)
  const dr = Math.abs(rr - r)
  const ds = Math.abs(rs - s)

  if (dq > dr && dq > ds) {
    rq = -rr - rs
  } else if (dr > ds) {
    rr = -rq - rs
  }

  return [rq, rr]
}
