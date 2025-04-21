import { Hex } from './hex.js'
import { Hive } from './hive.js'
import { uniqBy } from './utils.js'
import { Board } from './board.js'
import { Constants } from './constants.js'

export class Insect extends Hex {
  /** @type {number} */
  col

  /** @type {number} */
  row

  /** @type {string} */
  label

  /** @type {number} */
  stackIndex = 0

  /** @type {boolean} */
  deployed = false

  /** @type {boolean} */
  fromControlPanel = false

  /**
   * @param {number} col
   * @param {number} row
   * @param {string} color
   * @param {string} label
   * @param {Hive} board
   */
  constructor(col, row, board, color, label) {
    const [x, y] = board.boardToCanvasCoords(col, row)
    super(x, y, board, color)

    // Explicitly set board since it might get overwritten by class field initialization
    this.board = board

    this.id = crypto.randomUUID()
    this.label = label
    this.col = col
    this.row = row
  }

  draw(canvasX, canvasY) {
    this.x = canvasX ?? this.x
    this.y = canvasY ?? this.y

    this.board.ctx.beginPath()

    // Apply stack offset to the canvas coordinates
    this.board.ctx.moveTo(
      this.x + Constants.STACKED_X_OFFSET_MULTIPLIER * this.stackIndex + this.size,
      this.y + Constants.STACKED_Y_OFFSET_MULTIPLIER * this.stackIndex
    )

    for (let i = 1; i < Constants.HEX_SIDES; i++) {
      let angle = Constants.HEX_ANGLE * i
      this.board.ctx.lineTo(
        this.x + Constants.STACKED_X_OFFSET_MULTIPLIER * this.stackIndex + this.size * Math.cos(angle),
        this.y + Constants.STACKED_Y_OFFSET_MULTIPLIER * this.stackIndex + this.size * Math.sin(angle)
      )
    }

    this.board.ctx.closePath()
    this.board.ctx.fillStyle = this.color

    if (this.board.availableMoves?.some(([x, y]) => x === this.col && y === this.row)) {
      this.board.ctx.fillStyle = Constants.AVAILABLE_MOVE_HEX_COLOR
    }

    this.board.ctx.fill()

    this.board.ctx.strokeStyle = this.color === 'black' ? 'white' : 'black'
    this.board.ctx.stroke()

    const fs = this.size / 5 + 3
    this.board.ctx.font = `${fs}px Arial`
    this.board.ctx.textAlign = 'center'
    this.board.ctx.fillStyle = this.color === 'black' ? 'white' : 'black'
    const textX = this.x + Constants.STACKED_X_OFFSET_MULTIPLIER * this.stackIndex
    const textY = this.y + Constants.STACKED_Y_OFFSET_MULTIPLIER * this.stackIndex
    this.board.ctx.fillText(this.label, textX, textY + 4)
  }

  setCell(col, row) {
    this.col = col
    this.row = row
    this.deployed = true

    const [x, y] = this.board.boardToCanvasCoords(col, row)
    this.setPosition(x, y)
  }

  /**
   * @param {Hive} board
   * @description Get the available moves for the insect
   * @returns {Array<[number, number]>}
   */
  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    const neighbors = Board.getNeighborPositions(this.col, this.row)

    return neighbors.filter((_pos) => this.isValidOneTileMove(board, ..._pos))
  }

  /**
   * @param {Hive} board
   * @param {number} destCol
   * @param {number} destRow
   * @param {number?} origCol
   * @param {number?} origRow
   * @param {boolean?} canStack
   * @returns {boolean}
   */
  isValidOneTileMove(board, destCol, destRow, origCol, origRow, canStack = false) {
    origCol = origCol ?? this.col
    origRow = origRow ?? this.row

    const [axialOrigCol, axialOrigRow] = Board.offsetToAxial(origCol, origRow)

    const adjacentDirs = Board.getAdjacentDirections(origCol, origRow, destCol, destRow, true)

    if (canStack && this.stackIndex > 0) return true

    const validNeighborDirs = adjacentDirs.filter(([dx, dy]) => {
      const [nx, ny] = Board.axialToOffset(axialOrigCol + dx, axialOrigRow + dy)

      return board.isOccupied(nx, ny) || (canStack && board.isOccupied(destCol, destRow))
    })

    if (canStack || !board.isOccupied(destCol, destRow)) {
      if (canStack) return validNeighborDirs.length > 0
      return validNeighborDirs.length === 1
    }

    return false
  }

  /**
   *
   * @param {boolean} stacked
   * @description Set if the insect is stacked
   */
  setStackIndex(stackedIndex) {
    this.stackIndex = stackedIndex
  }

  /**
   * @returns {boolean}
   */
  hasNeighboors() {
    this.assertBoard()

    return this.board.insects
      .map((_p) => [_p.col, _p.row])
      .some((_pCoords) => Board.isNeighbor(this.col, this.row, ..._pCoords))
  }
}

export class Ant extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Ant')
  }

  /**
   * @param {Hive} board
   * @returns {Array<[number, number]>}
   */
  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    const visited = new Set()
    visited.add(`${this.col},${this.row}`)

    let currentPositions = [[this.col, this.row]]
    let validMoves = []

    while (currentPositions.length > 0) {
      const nextPositions = []

      for (const [x, y] of currentPositions) {
        let neighbors = Board.getNeighborPositions(x, y)

        neighbors = neighbors.filter(([nx, ny]) => {
          if (visited.has(`${nx},${ny}`)) return false
          return this.isValidOneTileMove(board, nx, ny, x, y)
        })

        for (const [nx, ny] of neighbors) {
          validMoves.push([nx, ny])
          visited.add(`${nx},${ny}`)
          nextPositions.push([nx, ny])
        }
      }

      currentPositions = nextPositions
    }

    return validMoves
  }
}

export class Grasshooper extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Hooper')
  }

  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    const validMoves = []
    const [startQ, startR] = Hive.offsetToAxial(this.col, this.row)

    for (const [dq, dr] of Constants.AXIAL_DIRECTIONS) {
      let q = startQ + dq
      let r = startR + dr

      const [nextX, nextY] = Hive.axialToOffset(q, r)
      if (!board.isOccupied(nextX, nextY)) {
        continue
      }

      let foundValidLanding = false
      while (!foundValidLanding) {
        q += dq
        r += dr

        const [landX, landY] = Hive.axialToOffset(q, r)

        if (!board.isOccupied(landX, landY)) {
          validMoves.push([landX, landY])
          foundValidLanding = true
        }
      }
    }

    return validMoves
  }
}

export class Ladybug extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Ladybug')
  }

  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    const visited = new Set()
    const startPos = [this.col, this.row]
    visited.add(`${startPos[0]},${startPos[1]}`)

    let firstMovePositions = []
    const firstNeighbors = Board.getNeighborPositions(startPos[0], startPos[1]).filter(([nx, ny]) => {
      if (!board.isOccupied(nx, ny)) return false
      return this.isValidOneTileMove(board, nx, ny, startPos[0], startPos[1], true)
    })

    for (const [nx, ny] of firstNeighbors) {
      firstMovePositions.push([nx, ny])
    }

    let secondMovePositions = []
    for (const [x, y] of firstMovePositions) {
      const secondNeighbors = Board.getNeighborPositions(x, y).filter(([nx, ny]) => {
        if (!board.isOccupied(nx, ny)) return false
        if (nx === startPos[0] && ny === startPos[1]) return false
        return true
      })

      for (const [nx, ny] of secondNeighbors) {
        secondMovePositions.push([nx, ny])
      }
    }

    let validMoves = []
    for (const [x, y] of secondMovePositions) {
      const thirdNeighbors = Board.getNeighborPositions(x, y).filter(([nx, ny]) => {
        if (board.isOccupied(nx, ny)) return false
        const hasOtherNeighbors = board.getNeighborInsects(nx, ny).length > 0
        if (!hasOtherNeighbors) return false
        const posKey = `${nx},${ny}`
        if (visited.has(posKey)) return false
        return true
      })

      for (const [nx, ny] of thirdNeighbors) {
        validMoves.push([nx, ny])
        visited.add(`${nx},${ny}`)
      }
    }

    return validMoves
  }
}

export class Mosquito extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Mosquito')
  }

  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    if (this.stackIndex > 0) {
      return this.#delegateMovesTo(StagBeetle, board)
    }

    const neighborInsects = board.getNeighborInsects(this.col, this.row, true)

    const allMoves = []
    const processedClasses = new Set()

    for (const neighbor of neighborInsects) {
      const neighborClass = neighbor.constructor

      if (neighborClass.name === 'Mosquito') continue

      if (!processedClasses.has(neighborClass.name)) {
        processedClasses.add(neighborClass.name)

        const moves = this.#delegateMovesTo(neighborClass, board)
        allMoves.push(...moves)
      }
    }

    return this.#getUniqueMoves(allMoves)
  }

  #delegateMovesTo(InsectClass, board) {
    const proxyInsect = new InsectClass(this.col, this.row, this.board, this.color)

    proxyInsect.setStackIndex(this.stackIndex)

    return proxyInsect.getAvailableMoves(board)
  }

  #getUniqueMoves(moves) {
    return uniqBy(moves, (move) => move.join(','))
  }
}

export class Queen extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Queen')
  }
}

export class Spider extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Spider')
  }

  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    const visited = new Set()
    const startPos = [this.col, this.row]
    visited.add(`${startPos[0]},${startPos[1]}`)

    let currentPositions = [[startPos[0], startPos[1]]]
    let validMoves = []

    for (let step = 1; step <= 3; step++) {
      const nextPositions = []

      for (const [x, y] of currentPositions) {
        const neighbors = Board.getNeighborPositions(x, y).filter(([nx, ny]) => {
          if (visited.has(`${nx},${ny}`)) return false
          return this.isValidOneTileMove(board, nx, ny, x, y)
        })

        for (const [nx, ny] of neighbors) {
          visited.add(`${nx},${ny}`)
          nextPositions.push([nx, ny])
        }
      }

      currentPositions = nextPositions

      if (step === 3) {
        validMoves = currentPositions
      }
    }

    return validMoves
  }
}

export class StagBeetle extends Insect {
  constructor(col, row, board, color) {
    super(col, row, board, color, 'Stag')
  }

  getAvailableMoves(board) {
    board = board ?? this.board
    this.assertBoard(board)

    if (board.isHiveDisconnected()) return []

    const neighbors = Board.getNeighborPositions(this.col, this.row)
    return neighbors.filter(([x, y]) => this.isValidOneTileMove(board, x, y, this.col, this.row, true))
  }
}
