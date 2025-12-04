const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ suit, rank, id: `${rank}_of_${suit}` });
        }
    }
    return deck.sort(() => Math.random() - 0.5);
}

function calculateScore(hand) {
    return hand.reduce((sum, card) => {
        let val = 0;
        if (card.rank === 'A') val = 1;
        else if (['J', 'Q', 'K'].includes(card.rank)) {
            if (card.rank === 'J') val = 11;
            if (card.rank === 'Q') val = 12;
            if (card.rank === 'K') val = 13;
        } else {
            val = parseInt(card.rank);
        }
        return sum + val;
    }, 0);
}

const rooms = new Map();

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('create_room', ({ gameType, nickname }) => {
        const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();

        rooms.set(roomId, {
            id: roomId,
            gameType, // 'sominha_high' or 'sominha_low'
            players: [{ id: socket.id, nickname, hand: [], score: 0, ready: false }],
            deck: [],
            currentTurnIndex: 0,
            phase: 'waiting',
            round: 0
        });

        socket.join(roomId);
        socket.emit('room_created', { roomId });
    });

    socket.on('join_room', ({ roomId, nickname }) => {
        const room = rooms.get(roomId);
        if (!room || room.phase !== 'waiting' || room.players.length >= 4) {
            socket.emit('error', { message: 'Cannot join room' });
            return;
        }
        room.players.push({ id: socket.id, nickname, hand: [], score: 0, ready: false });
        socket.join(roomId);
        io.to(roomId).emit('player_joined', { players: room.players, gameType: room.gameType });
    });

    socket.on('start_game', ({ roomId }) => {
        const room = rooms.get(roomId);
        if (!room) return;

        room.deck = createDeck();
        room.phase = 'playing';
        room.round = 1;
        room.currentTurnIndex = 0;

        room.players.forEach(player => {
            player.hand = room.deck.splice(0, 3);
            player.score = calculateScore(player.hand);
        });

        io.to(roomId).emit('game_started', {
            players: room.players.map(p => ({ ...p, hand: [] })),
            currentTurn: room.players[0].id,
            gameType: room.gameType
        });

        room.players.forEach(player => {
            io.to(player.id).emit('hand_update', { hand: player.hand, score: player.score });
        });
    });

    socket.on('player_action', ({ roomId, action, cardsToExchange }) => {
        const room = rooms.get(roomId);
        if (!room) return;

        const player = room.players.find(p => p.id === socket.id);
        const playerIndex = room.players.findIndex(p => p.id === socket.id);

        if (playerIndex !== room.currentTurnIndex) return;

        if (action === 'exchange' && cardsToExchange) {
            cardsToExchange.sort((a, b) => b - a);
            cardsToExchange.forEach(idx => {
                if (idx < player.hand.length) player.hand.splice(idx, 1);
            });

            const count = 3 - player.hand.length;
            const newCards = room.deck.splice(0, count);
            player.hand.push(...newCards);
            player.score = calculateScore(player.hand);

            io.to(player.id).emit('hand_update', { hand: player.hand, score: player.score });
        }

        room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;

        if (room.currentTurnIndex === 0) {
            room.round++;
            if (room.round > 2) {
                room.phase = 'showdown';

                // Determine Winner
                let winner = null;
                let bestScore = room.gameType === 'sominha_low' ? 999 : -1;

                room.players.forEach(p => {
                    if (room.gameType === 'sominha_low') {
                        if (p.score < bestScore) { bestScore = p.score; winner = p; }
                    } else {
                        if (p.score > bestScore) { bestScore = p.score; winner = p; }
                    }
                });

                io.to(roomId).emit('game_over', {
                    players: room.players,
                    winnerId: winner ? winner.id : null,
                    message: `Winner is ${winner ? winner.nickname : 'Nobody'} with ${bestScore} points!`
                });
                return;
            }
        }

        io.to(roomId).emit('turn_update', {
            currentTurn: room.players[room.currentTurnIndex].id,
            round: room.round
        });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
