import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from "react-router-dom"; 
import { io } from "socket.io-client";
import '../styles/MultiplayerRoom.css';

const MultiplayerRoom = ({ pseudo, difficulty, language, onBack, onStartGame }) => {
  const [maxPlayers, setMaxPlayers] = useState(3);
  const [roomCode, setRoomCode] = useState('');
  const [players, setPlayers] = useState([]);
  const [roomCreated, setRoomCreated] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const socketRef = useRef();
  const location = useLocation();
  const currentLang = location.state?.language || 'fr';

  // Initialisation de la connexion et des écouteurs
  useEffect(() => {
    // Détection automatique de l'hôte (localhost ou IP réseau)
    const serverUrl = `http://${window.location.hostname}:3001`;
    
    console.log("Tentative de connexion au serveur :", serverUrl);

    // Initialisation de la connexion unique
    socketRef.current = io(serverUrl, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    const socket = socketRef.current;

    // Écoute de la mise à jour de la liste des joueurs
    socket.on('room-update', (data) => {
      console.log("Mise à jour reçue du serveur :", data);
      
      // On vérifie si on a reçu l'objet complet ou juste le tableau (sécurité)
      const updatedPlayers = data.players || data;
      setPlayers([...updatedPlayers]);

      // Si le serveur a envoyé le maxPlayers, on met à jour l'état local
      if (data.maxPlayers) {
        setMaxPlayers(data.maxPlayers);
      }
    });

    // Écoute du signal de démarrage de la partie
    socket.on('game-started', () => {
      console.log("Le jeu démarre pour tous les joueurs !");
      if (onStartGame) {
        // On récupère les pseudos actuels pour les passer à la page de jeu
        onStartGame({
          roomCode,
          players: players.map(p => p.pseudo),
          isHost: players.find(p => p.pseudo === pseudo)?.isHost
        });
      }
    });

    // Gestion des messages d'erreur du serveur
    socket.on('error', (msg) => {
      alert(msg);
    });

    // Nettoyage lors de la fermeture du composant
    return () => {
      console.log("Nettoyage de la connexion socket...");
      socket.off('room-update');
      socket.off('game-started');
      socket.off('error');
      socket.disconnect();
    };
    
    // Le tableau vide [] assure que la connexion ne se relance pas 
    // à chaque fois qu'un joueur rejoint ou change son statut
  }, []);

  const createRoom = () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomCode(code);
    setRoomCreated(true);
    socketRef.current.emit('create-room', { 
      roomCode: code, 
      pseudo, 
      maxPlayers, 
      difficulty 
    });
  };

  const joinRoom = () => {
    if (!joinCode.trim()) return;
    const code = joinCode.toUpperCase();
    setRoomCode(code);
    setRoomCreated(true);
    socketRef.current.emit('join-room', { roomCode: code, pseudo });
  };

  const toggleReady = () => {
    socketRef.current.emit('toggle-ready', { roomCode, pseudo });
  };

  const handleStartGame = () => {
  socketRef.current.emit('start-game', roomCode);
};
const handleLeaveRoom = () => {
  if (socketRef.current) {
    socketRef.current.emit('leave-room', roomCode);
    socketRef.current.disconnect();
  }
  navigate("/"); 
};

const handleCopyCode = async () => {
    try {
      // Tentative avec l'API moderne
      await navigator.clipboard.writeText(roomCode);
      alert("Code copié dans le presse-papier !");
    } catch (err) {
      // Méthode de secours pour les navigateurs bloquant l'API (ex: HTTP ou vieux mobiles)
      const textArea = document.createElement("textarea");
      textArea.value = roomCode;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        alert("Code copié !");
      } catch (copyErr) {
        console.error("Erreur lors de la copie :", copyErr);
      }
      document.body.removeChild(textArea);
    }
  };
  
  const isHost = players.find(p => p.pseudo === pseudo)?.isHost;
  const allReady = players.length >= 2 && players.every(p => p.ready === true);

  const t = {
    fr: {
      title: 'Room Multijoueur',
      createRoom: 'Créer une room',
      joinRoom: 'Rejoindre une room',
      players: 'Joueurs',
      maxPlayers: 'Nombre maximum de joueurs',
      roomCode: 'Code de la room',
      enterCode: 'Entrer le code',
      join: 'Rejoindre',
      waiting: 'En attente...',
      ready: 'Prêt',
      notReady: 'Pas prêt',
      toggleReady: 'Changer statut',
      startGame: 'Lancer le jeu',
      leave: 'Quitter',
      host: '(Hôte)',
      copyCode: 'Copier le code'
    },
    en: {
      title: 'Multiplayer Room',
      createRoom: 'Create Room',
      joinRoom: 'Join Room',
      players: 'Players',
      maxPlayers: 'Maximum players',
      roomCode: 'Room Code',
      enterCode: 'Enter code',
      join: 'Join',
      waiting: 'Waiting...',
      ready: 'Ready',
      notReady: 'Not ready',
      toggleReady: 'Toggle status',
      startGame: 'Start Game',
      leave: 'Leave',
      host: '(Host)',
      copyCode: 'Copy code'
    }
  };

  const text = t[language] || t.fr;

  return (
    <div className="multiplayer-room">
      <div className="room-overlay"></div>
      <div className="room-content">
        <h1 className="room-title">{text.title}</h1>

        {!roomCreated ? (
          <div className="setup-container">
            <div className="room-section">
              <h2 className="section-title">{text.createRoom}</h2>
              <div className="player-selector">
                <label className="selector-label">{text.maxPlayers}:</label>
                <div className="input-group">
                  <input
                    type="number"
                    min="2"
                    max="7"
                    value={maxPlayers}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (val >= 2 && val <= 7) {
                        setMaxPlayers(val);
                      } else if (e.target.value === "") {
                        setMaxPlayers(""); 
                      }
                    }}
                    className="player-number-input"
                  />
                  <span className="input-hint">(Entre 2 et 7 joueurs)</span>
                </div>
              </div>
              <button onClick={createRoom} className="create-btn">{text.createRoom}</button>
            </div>

            <div className="divider"><span className="divider-text">OU</span></div>

            <div className="room-section">
              <h2 className="section-title">{text.joinRoom}</h2>
              <input
                type="text"
                placeholder={text.enterCode}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                className="code-input"
              />
              <button onClick={joinRoom} className="join-btn">{text.join}</button>
            </div>
          </div>
        ) : (
          <div className="room-container">
            <div className="code-box">
              <span className="code-label">{text.roomCode}:</span>
              <span className="room-code">{roomCode}</span>
              <button onClick={handleCopyCode} className="copy-btn">
                {text.copyCode}
              </button>
            </div>

            <div className="players-container">
              <h3 className="players-title">{text.players} ({players.length}/{maxPlayers})</h3>
              <div className="players-list">
                {players.map((player, index) => (
                  <div key={index} className="player-card">
                    <span className="player-name">
                      {player.pseudo} {player.isHost && text.host}
                    </span>
                    <span className={`player-status ${player.ready ? 'ready' : 'not-ready'}`}>
                      {player.ready ? text.ready : text.notReady}
                    </span>
                  </div>
                ))}
                {/* Slots vides basés sur le nombre max de joueurs */}
                {Array(Math.max(0, maxPlayers - players.length)).fill(0).map((_, index) => (
                  <div key={`empty-${index}`} className="empty-slot">
                    <span className="empty-text">{text.waiting}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="action-buttons">
              {!isHost && (
                <button onClick={toggleReady} className="ready-btn">{text.toggleReady}</button>
              )}
              {isHost && (
                <button 
                  onClick={handleStartGame} 
                  className="start-btn" 
                  disabled={!allReady}
                >
                  {text.startGame}
                </button>
              )}
              <button onClick={onBack} className="leave-btn">{text.leave}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MultiplayerRoom;