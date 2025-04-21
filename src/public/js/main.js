import { Hive } from './hive.js'
import { Game } from './game.js'
import { Player } from './player.js'
import { Ant, Grasshooper, Ladybug, Mosquito, Queen, Spider, StagBeetle } from './insects.js'

// websocket-client.js
// const socket = new WebSocket("ws://localhost:3001");

// socket.addEventListener("open", () => {
//   console.log("Connected to WebSocket server");
//   socket.send(
//     JSON.stringify(
//       game.board.pieces.map((p) => ({
//         stackIndex: p.stackIndex,
//         cellX: p.cellX,
//         cellY: p.cellY,
//         color: p.color,
//       }))
//     )
//   );
// });

// socket.addEventListener("message", (event) => {
//   console.log("Message from server:", event.data);
// });

// socket.addEventListener("close", () => {
//   console.log("Disconnected from WebSocket server");
// });

const canvas = document.getElementById('board')

const startingPieces = [
  Queen,
  Ant,
  Ant,
  Ant,
  Grasshooper,
  Grasshooper,
  Grasshooper,
  Spider,
  Spider,
  StagBeetle,
  StagBeetle,
  Ladybug,
  Mosquito,
]

const hive = new Hive(canvas, {
  width: canvas.width * 0.8,
  insects: startingPieces,
  scrollable: true,
  hexColor: '#eecd69',
  stripedHexColor: '#e1625c99',
  origin: true,
})

const players = [new Player(), new Player()]
const game = new Game(hive, players)

// game.board.addPiece(new Ant(19, 2, "antiquewhite"));
// game.board.addPiece(new Ant(19, 3, "antiquewhite"));
// game.board.addPiece(new Ant(19, 4, "antiquewhite"));

// game.board.addPiece(new Ant(20, 2, "antiquewhite"));
// game.board.addPiece(new Ant(20, 3, "antiquewhite"));
// game.board.addPiece(new Ant(20, 4, "antiquewhite"));

// Player 1

// startingPieces.forEach((Piece, index) => {
//   game.hive.addPiece(new Piece(-5 + (index & 1), -6 + Math.ceil(index / 2), game.hive, 'antiquewhite'))
// })

// game.board.addPiece(new Ant(12, 3, "antiquewhite"));
// game.board.addPiece(new Ant(12, 4, "antiquewhite"));
// game.hive.addPiece(new Grasshooper(2, 0, game.hive, 'antiquewhite'))
// game.board.addPiece(new Grasshooper(12, 6, "antiquewhite"));
// game.board.addPiece(new Grasshooper(12, 7, "antiquewhite"));
// game.board.addPiece(new Spider(13, 2, "antiquewhite"));
// game.board.addPiece(new Spider(13, 3, "antiquewhite"));
// game.board.addPiece(new StagBeetle(13, 4, "antiquewhite"));
// game.board.addPiece(new StagBeetle(13, 5, "antiquewhite"));
// game.board.addPiece(new Ladybug(13, 6, "antiquewhite"));
// game.board.addPiece(new Mosquito(13, 7, "antiquewhite"));

// // Player 2
// game.board.addPiece(new Queen(1, 1, "black"));
// game.board.addPiece(new Ant(1, 2, "black"));
// game.board.addPiece(new Ant(1, 3, "black"));
// game.board.addPiece(new Ant(1, 4, "black"));
// game.board.addPiece(new Grasshooper(1, 5, "black"));
// game.board.addPiece(new Grasshooper(1, 6, "black"));
// game.board.addPiece(new Grasshooper(1, 7, "black"));
// game.board.addPiece(new Spider(1, 8, "black"));
// game.board.addPiece(new Spider(1, 9, "black"));
// game.board.addPiece(new StagBeetle(1, 10, "black"));
// game.board.addPiece(new StagBeetle(1, 11, "black"));
// game.board.addPiece(new Ladybug(1, 12, "black"));
// game.board.addPiece(new Mosquito(1, 13, "black"));

game.start()
