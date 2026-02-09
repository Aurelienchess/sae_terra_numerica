import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/Victoire.css"; 
import bgImage from "../assets/background.png";
import logoIut from "../assets/logo-iut.png";
import logoRepublique from "../assets/logo-republique.png";
import logoTerra from "../assets/logo-terraNumerica.png";
import socket from "../socket"; //
import { fr } from "../i18n/fr";
import { en } from "../i18n/en";

const Victoire = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // 1. Extraire les données de navigation en premier
  const stateData = location.state || {};
  const pseudo = stateData.pseudo || "Détective";
  //const score = stateData.score || 0;
  const temps = stateData.temps || 0;
  const difficulte = stateData.difficulte || "Moyen";
  const roomCode = stateData.roomCode;
  const language = stateData.language || "fr";

  // 2. Initialiser les traductions
  const t = language === "en" ? en : fr;

  // 3. Déclarer les états (States)
  const [filter, setFilter] = useState(difficulte);
  const [leaderboard, setLeaderboard] = useState([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showCopy, setShowCopy] = useState(true); 
  const [sessionRanking, setSessionRanking] = useState([]); // Pour le multi

  const datePartie = new Date().toLocaleDateString(language === "en" ? 'en-US' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });

  // 4. Écouter le classement multijoueur
  useEffect(() => {
    if (roomCode && roomCode !== "SOLO") {
      socket.on('session-ranking-update', (data) => {
        setSessionRanking(data);
      });
      // Envoyer le score pour apparaître dans le classement de la session
      socket.emit("submit-multi-score", { roomCode, pseudo, temps });
    }
    return () => { 
      socket.off('session-ranking-update'); 
    };
  }, [roomCode, pseudo, temps]);

  const formatChrono = (secondes) => {
    if (!secondes && secondes !== 0) return "00:00";
    const m = Math.floor(secondes / 60);
    const s = secondes % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const fetchLeaderboard = async () => {
    try {
      const response = await fetch("http://localhost:3001/api/leaderboard");
      const data = await response.json();
      setLeaderboard(data);
      setShowCopy(false);
      setShowLeaderboard(true);
    } catch (error) {
      console.error("Erreur classement:", error);
    }
  };

  const filteredLeaderboard = leaderboard.filter(player => 
    player.difficulte?.toLowerCase() === filter.toLowerCase()
  );

  return (
    <div className="victory-container" style={{ backgroundImage: `url(${bgImage})` }}>
      <div className="overlay"></div>
      
      <div className="top-bar">
        <div className="project-info">
          <h3>{t.projectTitle}</h3>
          <div className="partner-box">
            <span>{t.partner}</span>
            <img src={logoTerra} alt="Terra Numerica" className="terra-logo" />
          </div>
        </div>
        <div className="logos-right">
          <img src={logoRepublique} alt="Logo République" className="top-logo" />
          <img src={logoIut} alt="Logo IUT" className="top-logo" />
        </div>
      </div>

      <div className="victory-content-wrapper">
        <div className="victory-box">
          <h1 className="congrats-title">{t.victory.congrats} {pseudo} !</h1>
          <p className="victory-text">{t.victory.text}</p>

          {/* CLASSEMENT MULTIJOUEUR EN DIRECT */}
          {roomCode && roomCode !== "SOLO" && (
            <div className="session-ranking-multi" style={{ 
              margin: "20px 0", 
              background: "rgba(255, 255, 255, 0.1)", 
              padding: "15px", 
              borderRadius: "10px" 
            }}>
              <h3 style={{ color: '#fff', textAlign: 'center', marginBottom: "10px" }}>🏆 Classement de la session</h3>
              {sessionRanking.map((player, index) => (
                <div key={index} style={{
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  padding: '8px',
                  background: player.pseudo === pseudo ? 'rgba(40, 167, 69, 0.4)' : 'transparent',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff'
                }}>
                  <span>{index + 1}. {player.pseudo}</span>
                  <span>{formatChrono(player.temps)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="victory-actions" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button className="btn-see-classement" onClick={fetchLeaderboard}>{t.victory.seeRanking}</button>
            <button className="btn-see-copy" onClick={() => setShowCopy(true)}>{t.victory.reviewResult}</button>
            <button className="btn-return-home" onClick={() => navigate("/")}>{t.victory.returnHome}</button>
          </div>
        </div>
      </div>

      {/* MODALE RÉSULTATS INDIVIDUELS */}
      {showCopy && (
        <div className="modal-overlay">
          <div className="paper-a4-modal">
            <div className="paper-content">
              <h2 className="paper-title">{t.victory.reviewResult}</h2> 
              <div className="paper-body">
                <h3>{t.victory.resultsTitle}</h3>
                <p>{t.victory.datePartie} : <strong>{datePartie}</strong></p>
                <p>{t.victory.pseudo} : <strong>{pseudo}</strong></p>
                <p>{t.victory.level} : <strong>{t.difficulties[difficulte.toLowerCase()] || difficulte}</strong></p>
                <p>{t.victory.timeRemaining} : <strong>{formatChrono(temps)}</strong></p>
              </div>
            </div>
            <button className="btn-close-paper" onClick={() => setShowCopy(false)}>{t.victory.closeFolder}</button>
          </div>
        </div>
      )}

      {/* MODALE CLASSEMENT GÉNÉRAL */}
      {showLeaderboard && (
        <div className="modal-overlay">
          <div className="paper-a4-modal" style={{ border: '5px solid #28a745' }}>
            <div className="paper-content">
              <h2 className="paper-title" style={{ color: '#28a745' }}>{t.victory.topPlayers}</h2>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '15px' }}>
                {["Facile", "Moyen", "Difficile"].map((level) => (
                  <button 
                    key={level}
                    onClick={() => setFilter(level)}
                    className={filter.toLowerCase() === level.toLowerCase() ? "active" : ""}
                    style={{
                        padding: '5px 15px',
                        borderRadius: '20px',
                        border: '1px solid #28a745',
                        backgroundColor: filter.toLowerCase() === level.toLowerCase() ? '#28a745' : '#fff',
                        color: filter.toLowerCase() === level.toLowerCase() ? '#fff' : '#28a745',
                        cursor: 'pointer'
                    }}
                  >
                    {t.difficulties[level.toLowerCase()]}
                  </button>
                ))}
              </div>
              <div className="paper-body">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #28a745' }}>
                      <th style={{ textAlign: 'left', padding: '8px' }}>Rang</th>
                      <th style={{ textAlign: 'left', padding: '8px' }}>Pseudo</th>
                      <th style={{ textAlign: 'left', padding: '8px' }}>Temps</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeaderboard.map((player, index) => (
                      <tr key={index} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '8px' }}>#{index + 1}</td>
                        <td style={{ padding: '8px' }}>{player.pseudo}</td>
                        <td style={{ padding: '8px' }}>{formatChrono(player.temps_secondes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <button className="btn-close-paper" onClick={() => setShowLeaderboard(false)}>{t.victory.quitRanking}</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Victoire;