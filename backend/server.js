const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const os = require('os'); 

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { 
    cors: { origin: "*" } 
});

// --- CONFIGURATION SQLITE ---
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) console.error("❌ Erreur SQLite:", err.message);
    else console.log("📦 Base de données SQLite connectée");
});

// Initialisation des tables
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pseudo TEXT UNIQUE,
        score_total INTEGER DEFAULT 0,
        parties_jouees INTEGER DEFAULT 0
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS game_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_code TEXT,
        pseudo TEXT,
        score INTEGER,
        temps_secondes INTEGER,
        difficulte TEXT,
        date_partie DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// --- LOGIQUE MULTIJOUEUR (SOCKET.IO) ---
let rooms = {};
let sessionScores = {}; 

io.on('connection', (socket) => {
    console.log(`🔌 Nouveau socket connecté : ${socket.id}`);

    socket.on('create-room', ({ roomCode, pseudo, maxPlayers, difficulty }) => {
        rooms[roomCode] = {
            maxPlayers,
            difficulty,
            players: [{ id: socket.id, pseudo, ready: true, isHost: true }]
        };
        socket.join(roomCode);
        console.log(`✨ Room créée : [${roomCode}] par ${pseudo}`);
        io.to(roomCode).emit('room-update', { 
            players: rooms[roomCode].players, 
            maxPlayers: rooms[roomCode].maxPlayers 
        });
    });

    socket.on('join-room', ({ roomCode, pseudo }) => {
        const room = rooms[roomCode];
        if (room && room.players.length < room.maxPlayers) {
            if (room.players.some(p => p.pseudo === pseudo)) {
                socket.emit('error', 'Pseudo déjà utilisé');
                return;
            }
            room.players.push({ id: socket.id, pseudo, ready: false, isHost: false });
            socket.join(roomCode);
            console.log(`👤 ${pseudo} a rejoint la room [${roomCode}]`);
            io.to(roomCode).emit('room-update', { 
                players: room.players, 
                maxPlayers: room.maxPlayers 
            });
        } else {
            socket.emit('error', 'Room pleine ou inexistante');
        }
    });

    socket.on('toggle-ready', ({ roomCode, pseudo }) => {
        const room = rooms[roomCode];
        if (room) {
            const player = room.players.find(p => p.pseudo === pseudo);
            if (player) {
                player.ready = !player.ready;
                console.log(`✅ Statut : ${pseudo} est ${player.ready ? 'PRÊT' : 'PAS PRÊT'}`);
                io.to(roomCode).emit('room-update', { 
                    players: room.players, 
                    maxPlayers: room.maxPlayers 
                });
            }
        }
    });

    socket.on('start-game', (roomCode) => {
    console.log(`🎮 Lancement du jeu dans la room [${roomCode}]`);
    io.to(roomCode).emit('game-started'); 
});

    socket.on('disconnect', () => {
        for (const code in rooms) {
            const playerIndex = rooms[code].players.findIndex(p => p.id === socket.id);
            if (playerIndex !== -1) {
                const player = rooms[code].players[playerIndex];
                rooms[code].players.splice(playerIndex, 1);
                console.log(`❌ ${player.pseudo} a quitté la room [${code}]`);
                
                if (rooms[code].players.length === 0) {
                    delete rooms[code];
                    console.log(`🗑️ Room [${code}] supprimée`);
                } else {
                    io.to(code).emit('room-update', { 
                        players: rooms[code].players, 
                        maxPlayers: rooms[code].maxPlayers 
                    });
                }
                break;
            }
        }
    });
    socket.on('submit-multi-score', ({ roomCode, pseudo, temps }) => {
        if (!sessionScores[roomCode]) {
            sessionScores[roomCode] = [];
        }

        if (!sessionScores[roomCode].find(p => p.pseudo === pseudo)) {
            sessionScores[roomCode].push({ pseudo, temps });
        }

        const ranked = [...sessionScores[roomCode]].sort((a, b) => b.temps - a.temps);

        io.to(roomCode).emit('session-ranking-update', ranked);
        console.log(`🏆 Score reçu dans [${roomCode}] : ${pseudo} (${temps}s)`);
    });

    socket.on('submit-multi-score', ({ roomCode, pseudo, temps }) => {
        if (!sessionScores[roomCode]) sessionScores[roomCode] = [];
        
  
        if (!sessionScores[roomCode].find(p => p.pseudo === pseudo)) {
            sessionScores[roomCode].push({ pseudo, temps });
        }

        const ranked = [...sessionScores[roomCode]].sort((a, b) => b.temps - a.temps);

        io.to(roomCode).emit('session-ranking-update', ranked);
    });
    let sessionScores = {}; 

        socket.on('submit-multi-score', ({ roomCode, pseudo, temps }) => {
        if (!sessionScores[roomCode]) sessionScores[roomCode] = [];
 
        if (!sessionScores[roomCode].find(p => p.pseudo === pseudo)) {
            sessionScores[roomCode].push({ pseudo, temps });
        }

        const ranked = [...sessionScores[roomCode]].sort((a, b) => b.temps - a.temps);

        io.to(roomCode).emit('session-ranking-update', ranked);
    });
});


// --- API POUR LES SCORES ---
app.post('/api/save-score', (req, res) => {
    const { pseudo, score, temps, difficulte, roomCode } = req.body;

    db.serialize(() => {
        db.run(`INSERT INTO game_history (room_code, pseudo, score, temps_secondes, difficulte) VALUES (?, ?, ?, ?, ?)`,
            [roomCode, pseudo, score, temps, difficulte]);

        db.run(`INSERT INTO users (pseudo, score_total, parties_jouees) VALUES (?, ?, 1)
                ON CONFLICT(pseudo) DO UPDATE SET 
                score_total = score_total + excluded.score_total,
                parties_jouees = parties_jouees + 1`, 
            [pseudo, score], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true });
            });
    });
});

app.get('/api/leaderboard', (req, res) => {
    const sql = `SELECT pseudo, temps_secondes, difficulte FROM game_history ORDER BY temps_secondes DESC LIMIT 50`;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// --- DÉMARRAGE ET DÉTECTION IP AUTOMATIQUE ---
function getLocalIp() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

const PORT = 3001;
app.get('/', (req, res) => {
    res.send('🚀 Serveur Backend Escape Game est en ligne !');
});
server.listen(PORT, '0.0.0.0', () => {
    const ip = getLocalIp();
    console.log("========================================");
    console.log(`✅ Serveur Backend opérationnel !`);
    console.log(`🏠 Local:    http://localhost:${PORT}`);
    console.log(`🌐 Réseau:   http://${ip}:${PORT}`);
    console.log("========================================");
});