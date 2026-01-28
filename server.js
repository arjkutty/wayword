const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    path: "/wordgame/socket.io",
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});


const games = {};

function generateCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on("connection", (socket) => {
    console.log("New connection:", socket.id);

    socket.on("createGame", () => {
        const code = generateCode();

        games[code] = {
            grid: Array(36).fill(""),
            owners: Array(36).fill(0),
            currentPlayer: 1,
            scores: [0, 0],
            moveCount: 0,
            status: "waiting",
        };

        socket.join(code);
        socket.emit("gameCreated", { code });
    });

    socket.on("joinGame", (code) => {
        const game = games[code];
        console.log("joinGame called with code:", code);

        if (!game) {
            socket.emit("errorMsg", "Game not found.");
            return;
        }

        const roomSize = io.sockets.adapter.rooms.get(code)?.size || 0;
        if (roomSize >= 2) {
            socket.emit("errorMsg", "Game is full.");
            return;
        }

        game.status = "playing";
        socket.join(code);
        console.log("Emitting gameStart with code:", code, "to room:", code);
        io.to(code).emit("gameStart", { code: code, game: game });
    });

    socket.on("placeLetter", (data) => {
        const { code, index, letter, player, scores, status } = data;
        const game = games[code];
        if (!game) return;

        game.grid[index] = letter;
        game.owners[index] = player;
        game.moveCount++;
        game.scores = scores;

        if (game.moveCount === 36) {
            game.status = "finished";
        } else {
            game.status = status;
            game.currentPlayer = player === 1 ? 2 : 1;
        }

        io.to(code).emit("updateGame", { game });
    });
});

server.listen(8080, () => {
    console.log("Server running on port 8080");
});
