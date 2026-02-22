// Client → Server
export const MSG_QUEUE_JOIN = 'queue:join'
export const MSG_QUEUE_LEAVE = 'queue:leave'
export const MSG_GAME_ACTION = 'game:action'
export const MSG_GAME_RESIGN = 'game:resign'
export const MSG_GAME_TIMEOUT = 'game:timeout'
export const MSG_GAME_RECONNECT = 'game:reconnect'

// Server → Client
export const MSG_QUEUE_WAITING = 'queue:waiting'
export const MSG_GAME_MATCHED = 'game:matched'
export const MSG_GAME_OPPONENT_DISCONNECTED = 'game:opponent_disconnected'
export const MSG_GAME_OPPONENT_RESIGNED = 'game:opponent_resigned'
export const MSG_GAME_OPPONENT_TIMED_OUT = 'game:opponent_timed_out'
export const MSG_GAME_RECONNECTED = 'game:reconnected'
export const MSG_GAME_RECONNECT_FAILED = 'game:reconnect_failed'
export const MSG_GAME_OPPONENT_RECONNECTING = 'game:opponent_reconnecting'
export const MSG_GAME_OPPONENT_RECONNECTED = 'game:opponent_reconnected'
