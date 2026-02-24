import { findBestMove, fastCloneState } from './ai-engine.js'

self.onmessage = (e) => {
  const { type, state, aiPlayerIndex, difficulty } = e.data

  if (type === 'compute') {
    // Work on a clone to avoid any shared-reference issues
    const clonedState = fastCloneState(state)
    const bestMove = findBestMove(clonedState, aiPlayerIndex, difficulty)

    if (bestMove) {
      self.postMessage({
        type: 'move',
        action: bestMove.action,
        pieceId: bestMove.pieceId,
        col: bestMove.col,
        row: bestMove.row,
      })
    } else {
      self.postMessage({ type: 'pass' })
    }
  }
}
