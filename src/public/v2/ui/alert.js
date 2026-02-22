/**
 * Alert types
 */
export const AlertType = Object.freeze({
  INFO: 'info',
  WARNING: 'warning',
  SUCCESS: 'success',
})

const ALERT_DURATION = 2500
const FADE_DURATION = 400

let alerts = []
let nextAlertId = 0

/**
 * Show an alert. Returns the alert id.
 */
export function showAlert(message, type = AlertType.INFO) {
  const now = performance.now()
  const alert = {
    id: nextAlertId++,
    message,
    type,
    createdAt: now,
    expiresAt: now + ALERT_DURATION,
  }
  alerts.push(alert)
  return alert.id
}

/**
 * Get all currently active alerts with their opacity (0-1).
 * Removes expired alerts.
 */
export function getActiveAlerts() {
  const now = performance.now()

  // Remove fully expired (past fade-out)
  alerts = alerts.filter((a) => now < a.expiresAt + FADE_DURATION)

  return alerts.map((a) => {
    let opacity = 1

    // Fade in (first 150ms)
    const age = now - a.createdAt
    if (age < 150) {
      opacity = age / 150
    }

    // Fade out (last FADE_DURATION ms)
    const remaining = a.expiresAt - now
    if (remaining < FADE_DURATION) {
      opacity = Math.max(0, remaining / FADE_DURATION)
    }

    return { ...a, opacity }
  })
}

/**
 * Returns true if there are active alerts (for scheduling redraws during fade)
 */
export function hasActiveAlerts() {
  const now = performance.now()
  return alerts.some((a) => now < a.expiresAt + FADE_DURATION)
}
