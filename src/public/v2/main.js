import { GameController } from './controller/game-controller.js'
import { DragController } from './controller/drag-controller.js'
import { BoardRenderer } from './renderer/board-renderer.js'
import { ControlPanelRenderer } from './renderer/control-panel-renderer.js'
import { drawButton } from './renderer/button-renderer.js'
import { createButton } from './ui/button.js'
import { GameStatus, PLAYER_COLORS } from './utils/constants.js'
import { getActiveAlerts, hasActiveAlerts } from './ui/alert.js'
import { drawAlerts } from './renderer/alert-renderer.js'
import { NetworkController } from './network/network-controller.js'
import { drawOnlineStatus, drawMatchmakingOverlay, drawMoveTimer } from './renderer/online-renderer.js'
import { AIController } from './ai/ai-controller.js'
import { drawAISetupOverlay, hitTestAISetup, drawAIStatus, drawAIThinking } from './renderer/ai-renderer.js'
import { AudioController } from './audio/audio-controller.js'
import { drawAudioControls, isPointInMuteBtn, getSliderValue } from './renderer/audio-controls-renderer.js'

// Canvas setup
const canvas = document.getElementById('board')
const ctx = canvas.getContext('2d', { alpha: false })

let boardWidth = 0
let panelWidth = 0

// Create renderers (dimensions set by resize)
const boardRenderer = new BoardRenderer(ctx, {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
})

const panelRenderer = new ControlPanelRenderer(ctx, {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
})

// Schedule a batched redraw via rAF
function scheduleRedraw() {
  boardRenderer.requestDraw(() => drawAll())
}

const STORAGE_KEY = 'hive-v2-state'

// Audio
const audioController = new AudioController()

// Create game controller
const gameController = new GameController((eventType) => {
  saveState()
  scheduleRedraw()

  // Play sounds based on event type
  if (eventType === 'place' || eventType === 'move') {
    const status = gameController.state.status
    if (status === GameStatus.WIN || status === GameStatus.DRAW) {
      audioController.playSound('win')
    } else {
      audioController.playSound(eventType)
    }
  } else if (eventType === 'reset') {
    audioController.playSound('reset')
  }
})

// Create network controller
const networkController = new NetworkController(gameController, () => {
  // Recreate buttons and update interaction state
  buttons = createButtons()
  dragController.buttons = buttons
  dragController.disabled = networkController.status === 'connecting' || networkController.status === 'queued'
  dragController.localPlayerIndex = networkController.status === 'playing' ? networkController.localPlayerIndex : null
  scheduleRedraw()
})

// Create AI controller
const aiController = new AIController(gameController, () => {
  buttons = createButtons()
  dragController.buttons = buttons
  dragController.disabled = aiController.status === 'setup'
  dragController.localPlayerIndex = aiController.isActive ? (1 - aiController.aiPlayerIndex) : dragController.localPlayerIndex
  if (!aiController.isActive && !networkController.isOnline) {
    dragController.localPlayerIndex = null
  }
  scheduleRedraw()
})

// Persistence
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, gameController.save())
  } catch (_) { /* storage full or unavailable */ }
}

function loadState() {
  try {
    const json = localStorage.getItem(STORAGE_KEY)
    if (json) {
      gameController.load(json)
      return true
    }
  } catch (_) { /* corrupted or unavailable */ }
  return false
}

// Buttons — recreated on resize
let buttons = []

function createButtons() {
  const netStatus = networkController ? networkController.status : 'disconnected'
  const aiStatus = aiController ? aiController.status : 'idle'
  const btns = []

  // Only show board controls when not in overlay
  if (netStatus !== 'connecting' && netStatus !== 'queued' && aiStatus !== 'setup') {
    btns.push(createButton(boardWidth / 2 - 50, 10, 100, 30, 'Reset View', () => {
      boardRenderer.setViewState(0, 0, 1)
      scheduleRedraw()
    }))
    btns.push(createButton(boardWidth / 2 + 60, 10, 30, 30, '+', () => {
      boardRenderer.zoom = Math.min(boardRenderer.zoom + 0.1, 2)
      scheduleRedraw()
    }))
    btns.push(createButton(boardWidth / 2 - 90, 10, 30, 30, '-', () => {
      boardRenderer.zoom = Math.max(boardRenderer.zoom - 0.1, 0.7)
      scheduleRedraw()
    }))
  }

  // AI setup overlay buttons
  if (aiStatus === 'setup') {
    const viewW = canvas.width / (window.devicePixelRatio || 1)
    const viewH = canvas.height / (window.devicePixelRatio || 1)
    const btnW = 120
    const btnH = 40
    const gap = 16
    btns.push(createButton(viewW / 2 - btnW - gap / 2, viewH / 2 + 110, btnW, btnH, 'Start Game', () => {
      aiController.start()
    }))
    btns.push(createButton(viewW / 2 + gap / 2, viewH / 2 + 110, btnW, btnH, 'Cancel', () => {
      aiController.cancelSetup()
    }))
    return btns
  }

  // AI active — show leave button
  if (aiController.isActive) {
    btns.push(createButton(10, 10, 100, 30, 'Leave Game', () => {
      aiController.stop()
      gameController.reset()
      boardRenderer.setViewState(0, 0, 1)
    }))
    return btns
  }

  if (netStatus === 'disconnected') {
    btns.push(createButton(10, 10, 90, 30, 'New Game', () => {
      gameController.reset()
      boardRenderer.setViewState(0, 0, 1)
    }))
    btns.push(createButton(10, 50, 100, 30, 'Play Online', () => {
      networkController.connect()
    }))
    btns.push(createButton(10, 90, 100, 30, 'Play vs AI', () => {
      aiController.enterSetup()
    }))
  } else if (netStatus === 'connecting' || netStatus === 'queued') {
    const viewW = canvas.width / (window.devicePixelRatio || 1)
    const viewH = canvas.height / (window.devicePixelRatio || 1)
    const cancelW = 120
    const cancelH = 40
    btns.push(createButton(viewW / 2 - cancelW / 2, viewH / 2 + 70, cancelW, cancelH, 'Cancel', () => {
      networkController.leaveQueue()
    }))
  } else if (netStatus === 'playing') {
    btns.push(createButton(10, 10, 100, 30, 'Leave Game', () => {
      networkController.resign()
      gameController.reset()
      boardRenderer.setViewState(0, 0, 1)
    }))
  }

  return btns
}

// Audio controls hit-test layout (updated each draw)
let audioLayout = null

// Create drag controller
const dragController = new DragController(canvas, gameController, boardRenderer, panelRenderer, buttons)

// Resize handler
function resize() {
  const dpr = window.devicePixelRatio || 1
  const w = window.innerWidth
  const h = window.innerHeight

  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.style.width = w + 'px'
  canvas.style.height = h + 'px'

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  boardWidth = w * 0.7
  panelWidth = w - boardWidth

  // Update board renderer
  boardRenderer.x = 0
  boardRenderer.y = 0
  boardRenderer.width = boardWidth
  boardRenderer.height = h

  // Update panel renderer
  panelRenderer.x = boardWidth
  panelRenderer.y = 0
  panelRenderer.width = panelWidth
  panelRenderer.height = h

  // Recreate buttons at new positions
  buttons = createButtons()
  dragController.buttons = buttons

  drawAll()
}

window.addEventListener('resize', resize)

// Draw function
function drawAll() {
  const state = gameController.state

  // Clear
  boardRenderer.clear()

  // Grid
  boardRenderer.drawGrid()

  // Board pieces (skip dragged piece if from board)
  const piecesToDraw = dragController.draggedPiece?.fromBoard
    ? state.boardPieces.filter((p) => p.id !== dragController.draggedPiece.piece.id)
    : state.boardPieces
  boardRenderer.drawPieces(piecesToDraw)

  // Available moves drawn after pieces so highlights show on occupied cells too
  boardRenderer.drawAvailableMoves(dragController.availableMoves, dragController.draggedPiece?.piece)

  // Board border
  boardRenderer.drawBorder()

  // Buttons (Cancel is drawn separately on overlays; AI setup buttons drawn on overlay)
  if (!aiController?.isSetup) {
    for (const button of buttons) {
      if (button.text === 'Cancel') continue
      drawButton(ctx, button)
    }
  }

  // Mask outside board area
  boardRenderer.drawOutsideMask()

  // Control panel
  panelRenderer.draw(
    state.player1Hand,
    state.player2Hand,
    dragController.draggedPiece?.piece.id
  )

  // Online status
  if (networkController && networkController.isOnline) {
    drawOnlineStatus(ctx, networkController.status, networkController.localPlayerIndex, boardWidth, 0, panelWidth)
  }

  // AI status
  if (aiController && aiController.isActive) {
    drawAIStatus(ctx, aiController.difficulty, aiController.aiPlayerIndex, boardWidth, 0, panelWidth)
  }

  // AI thinking indicator
  if (aiController && aiController.status === 'thinking') {
    drawAIThinking(ctx, boardWidth / 2, 55)
  }

  // Move timer (online play) — centered on board, below top buttons
  if (networkController && networkController.status === 'playing') {
    const remaining = networkController.getRemainingTime()
    const isLocalTurn = state.currentPlayer === networkController.localPlayerIndex
    drawMoveTimer(ctx, remaining, isLocalTurn, boardWidth / 2, 55)
  }

  // Turn indicator
  drawTurnIndicator(ctx, state)

  // Audio controls (bottom of panel, above turn indicator)
  const viewH = canvas.height / (window.devicePixelRatio || 1)
  const viewW = canvas.width / (window.devicePixelRatio || 1)
  audioLayout = drawAudioControls(ctx, viewW, viewH, audioController.muted, audioController.volume)

  // Dragged piece on top
  if (dragController.draggedPiece) {
    const { piece, canvasX, canvasY } = dragController.draggedPiece
    boardRenderer.drawDraggedPiece(piece, canvasX, canvasY)
  }

  // Alerts (bottom-left)
  const viewHeight = canvas.height / (window.devicePixelRatio || 1)
  const activeAlerts = getActiveAlerts()
  drawAlerts(ctx, activeAlerts, viewHeight)

  // Matchmaking overlay (drawn on top of everything)
  const isSearching = networkController && (networkController.status === 'queued' || networkController.status === 'connecting')
  if (isSearching) {
    const viewW = canvas.width / (window.devicePixelRatio || 1)
    const viewH = canvas.height / (window.devicePixelRatio || 1)
    drawMatchmakingOverlay(ctx, viewW, viewH)
    // Draw the cancel button on top of the overlay
    for (const button of buttons) {
      if (button.text === 'Cancel') drawButton(ctx, button)
    }
  }

  // AI setup overlay (drawn on top of everything)
  if (aiController && aiController.isSetup) {
    const viewW = canvas.width / (window.devicePixelRatio || 1)
    const viewH = canvas.height / (window.devicePixelRatio || 1)
    drawAISetupOverlay(ctx, viewW, viewH, aiController.selectedColor, aiController.selectedDifficulty)
    // Draw Start/Cancel buttons on overlay
    for (const button of buttons) {
      drawButton(ctx, button)
    }
  }

  // Keep redrawing while alerts, queued animation, move timer, or AI thinking are active
  const hasTimer = networkController && networkController.status === 'playing' && networkController.getRemainingTime() !== null
  const isAIThinking = aiController && aiController.status === 'thinking'
  if (hasActiveAlerts() || isSearching || hasTimer || isAIThinking) {
    scheduleRedraw()
  }
}

function drawTurnIndicator(ctx, state) {
  ctx.save()
  const x = boardWidth + panelWidth / 2
  const y = canvas.height / (window.devicePixelRatio || 1) - 50

  ctx.textAlign = 'center'

  if (state.status === GameStatus.WIN) {
    ctx.font = 'bold 18px Arial'
    ctx.shadowColor = '#00ff80'
    ctx.shadowBlur = 12
    ctx.fillStyle = '#00ff80'
    ctx.fillText(`Player ${state.winner + 1} wins!`, x, y)
  } else if (state.status === GameStatus.DRAW) {
    ctx.font = 'bold 18px Arial'
    ctx.shadowColor = '#ffcc00'
    ctx.shadowBlur = 12
    ctx.fillStyle = '#ffcc00'
    ctx.fillText('Draw!', x, y)
  } else {
    const color = PLAYER_COLORS[state.currentPlayer]

    // Player color indicator with glow
    ctx.beginPath()
    ctx.arc(x, y - 20, 12, 0, Math.PI * 2)
    ctx.shadowColor = color
    ctx.shadowBlur = 10
    ctx.fillStyle = color
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Turn text
    ctx.font = 'bold 14px Arial'
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.fillText(`Turn ${state.turnNumber}`, x, y + 10)

    ctx.font = '12px Arial'
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fillText(`Player ${state.currentPlayer + 1}`, x, y + 28)
  }

  ctx.restore()
}

// Wire up
dragController.drawAll = drawAll

// Expose audio controller to drag controller for invalid-action sounds
dragController.audioController = audioController

// Audio control interactions (mute button + volume slider)
let draggingSlider = false

canvas.addEventListener('mousedown', (e) => {
  const x = e.offsetX
  const y = e.offsetY

  // Resume audio context on first interaction
  audioController.resumeContext()

  // AI setup overlay hit-testing (color + difficulty)
  if (aiController && aiController.isSetup) {
    const viewW = canvas.width / (window.devicePixelRatio || 1)
    const viewH = canvas.height / (window.devicePixelRatio || 1)
    const hit = hitTestAISetup(viewW, viewH, x, y)
    if (hit) {
      if (hit.type === 'color') {
        aiController.selectedColor = hit.value
      } else if (hit.type === 'difficulty') {
        aiController.selectedDifficulty = hit.value
      }
      scheduleRedraw()
      // Don't stop propagation — let buttons (Start/Cancel) still work below
    }
  }

  if (isPointInMuteBtn(audioLayout, x, y)) {
    audioController.toggleMute()
    scheduleRedraw()
    e.stopImmediatePropagation()
    return
  }
  const val = getSliderValue(audioLayout, x, y)
  if (val !== null) {
    draggingSlider = true
    audioController.setVolume(val)
    scheduleRedraw()
    e.stopImmediatePropagation()
  }
})

canvas.addEventListener('mousemove', (e) => {
  if (!draggingSlider) return
  const val = getSliderValue(audioLayout, e.offsetX, e.offsetY)
  if (val !== null) {
    audioController.setVolume(val)
    scheduleRedraw()
  }
})

canvas.addEventListener('mouseup', () => {
  draggingSlider = false
})

// Start
loadState()
resize()
dragController.init()

// Auto-reconnect to online game after page refresh
if (networkController.hasSession()) {
  networkController.reconnect()
}
