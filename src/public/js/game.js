export class Game {
  static HEX_SIZE = 40
  static HEX_SIDES = 6
  static HEX_ANGLE = Math.PI / 3
  static BOARD_SIZE = 20

  /** @type {import("./hive.js").Hive} */
  hive

  /** @type {import("./player.js").Player[]} */
  players

  constructor(hive, players) {
    this.hive = hive
    this.players = players
    this.activePlayer = this.players[0]
  }

  isEnded() {}

  reset() {}

  start() {
    this.hive.init()
  }
}
