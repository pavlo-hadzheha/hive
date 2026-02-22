// Client → Server
export const MSG_QUEUE_JOIN = 'queue:join'
export const MSG_QUEUE_LEAVE = 'queue:leave'
export const MSG_GAME_ACTION = 'game:action'
export const MSG_GAME_RESIGN = 'game:resign'

// Server → Client
export const MSG_QUEUE_WAITING = 'queue:waiting'
export const MSG_GAME_MATCHED = 'game:matched'
export const MSG_GAME_OPPONENT_DISCONNECTED = 'game:opponent_disconnected'
export const MSG_GAME_OPPONENT_RESIGNED = 'game:opponent_resigned'
