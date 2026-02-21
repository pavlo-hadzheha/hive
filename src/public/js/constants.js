export class Constants {
  static HEX_SIZE = 40
  static HEX_SIDES = 6
  static HEX_ANGLE = Math.PI / 3
  static WHEEL_SENSITIVITY = 1

  static STACKED_X_OFFSET_MULTIPLIER = 2
  static STACKED_Y_OFFSET_MULTIPLIER = -2

  static ORIGIN_HEX_COLOR = 'orange'

  static DEFAULT_HEX_STRIPE_COLOR = '#c3e6ff'

  static AVAILABLE_MOVE_HEX_COLOR = 'lightgreen'

  static SELECTED_HEX_COLOR = 'lightblue'

  static DEFAULT_HEX_COLOR = 'lightblue'

  static DEFAULT_PIECE_COLOR = 'antiquewhite'

  static AXIAL_DIRECTIONS = [
    [0, -1],
    [1, -1],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
  ]

  static ADJACENT_AXIAL_DIRECTIONS = {
    '0,-1': [
      [-1, 0],
      [1, -1],
    ],
    '1,-1': [
      [0, -1],
      [1, 0],
    ],
    '1,0': [
      [1, -1],
      [0, 1],
    ],
    '0,1': [
      [1, 0],
      [-1, 1],
    ],
    '-1,1': [
      [0, 1],
      [-1, 0],
    ],
    '-1,0': [
      [0, -1],
      [-1, 1],
    ],
  }
}
