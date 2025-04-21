export class Game {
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
