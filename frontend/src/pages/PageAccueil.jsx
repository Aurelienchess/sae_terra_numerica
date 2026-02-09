import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "../styles/pageaccueil.css";
import bgImage from "../assets/background.png";
import logoIut from "../assets/logo-iut.png";
import logoRepublique from "../assets/logo-republique.png";
import logoTerra from "../assets/logo-terraNumerica.png";
import MultiplayerRoom from "../components/MultiplayerRoom";
import logoAudio from "../assets/audio.png";
import musicFile from "../assets/audio/audioJeu.mp3";
import { fr } from "../i18n/fr";
import { en } from "../i18n/en";
import Chronometre from "../components/Chronometre";

const globalAudio = new Audio(musicFile);
globalAudio.loop = true;

const PageAccueil = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [pseudo, setPseudo] = useState("");
  const [customAlert, setCustomAlert] = useState({ show: false, message: "" });
  const [difficulty, setDifficulty] = useState("moyen");
  const [language, setLanguage] = useState(localStorage.getItem("appLanguage") || "fr");
  const [showRules, setShowRules] = useState(false);
  const [showMultiplayerRoom, setShowMultiplayerRoom] = useState(false);
  const [text, setText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [loopNum, setLoopNum] = useState(0);
  const [isMuted, setIsMuted] = useState(localStorage.getItem("isMuted") === "true");
  const audioRef = useRef(globalAudio);
  const t = language === "fr" ? fr : en;
  const [typingSpeed, setTypingSpeed] = useState(150);
  const [gameMode, setGameMode] = useState("solo");

  const DIFFICULTY_TIME = {
    facile: 90 * 60,
    moyen: 60 * 60,
    difficile: 30 * 60
  };

  useEffect(() => {
    localStorage.setItem("appLanguage", language);
  }, [language]);

  useEffect(() => {
    const audio = audioRef.current;
    const savedTime = localStorage.getItem("lastAudioTime");
    const startTime = location.state?.initialAudioTime || parseFloat(savedTime) || 0;
    
    if (audio.paused) {
      audio.currentTime = startTime;
    }
    audio.volume = 0; 

    const playAudio = () => {
      if (localStorage.getItem("isMuted") !== "true") {
        audio.play().then(() => {
          let v = 0;
          const fadeIn = setInterval(() => {
            if (v < 0.45) {
              v += 0.05;
              audio.volume = Math.min(v, 0.45);
            } else { clearInterval(fadeIn); }
          }, 30);
        }).catch(() => {});
      }
    };

    const saveInterval = setInterval(() => {
      if (!audio.paused) localStorage.setItem("lastAudioTime", audio.currentTime);
    }, 1000);

    window.addEventListener('click', playAudio, { once: true });
    if (localStorage.getItem("isMuted") !== "true") playAudio();

    return () => {
      window.removeEventListener('click', playAudio);
      clearInterval(saveInterval);
    };
  }, [location.state]);
  
  useEffect(() => {
    localStorage.setItem("isMuted", isMuted);
    if (isMuted) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(() => {});
    }
  }, [isMuted]);

  useEffect(() => {
    const handleType = () => {
      const i = loopNum % t.phrases.length;
      const fullText = t.phrases[i];
      setText(
        isDeleting
          ? fullText.substring(0, text.length - 1)
          : fullText.substring(0, text.length + 1),
      );
      setTypingSpeed(isDeleting ? 50 : 150);
      if (!isDeleting && text === fullText) {
        setTimeout(() => setIsDeleting(true), 1000);
      } else if (isDeleting && text === "") {
        setIsDeleting(false);
        setLoopNum(loopNum + 1);
      }
    };

    const timer = setTimeout(handleType, typingSpeed);
    return () => clearTimeout(timer);
  }, [text, isDeleting, loopNum, typingSpeed, t]);

  const handleStartGame = () => {
    if (!pseudo.trim()) {
      triggerAlert(language === "fr" ? "Veuillez entrer votre pseudonyme" : "Please enter your nickname");
      return;
    }

    if (gameMode === "multi") {
    setShowMultiplayerRoom(true); 
    return; 
  }

    const audio = audioRef.current;
    const quitTime = audio.currentTime;
    localStorage.setItem("lastAudioTime", quitTime);

    let vol = audio.volume;
    const fadeOut = setInterval(() => {
      if (vol > 0.05) {
        vol -= 1;
        audio.volume = Math.max(vol, 0);
      } else {
        clearInterval(fadeOut);
        audio.pause();
        navigate("/jeu", { state: { pseudo, difficulty, language, gameMode, initialAudioTime: quitTime } });
      }
    }, 15);
  };

  const triggerAlert = (msg) => {
    setCustomAlert({ show: true, message: msg });
    setTimeout(() => {
      setCustomAlert({ show: false, message: "" });
    }, 3000);
  };

  const handleMultiplayerStart = (roomData) => {
    navigate(`/jeu/${roomData.roomCode}`, { 
      state: { 
        pseudo, 
        difficulty, 
        language, 
        gameMode: "multi",
        ...roomData
      } 
    });
  };

  const handleBackFromRoom = () => {
    setShowMultiplayerRoom(false);
  };

  if (showMultiplayerRoom) {
    return (
      <MultiplayerRoom
        pseudo={pseudo}
        difficulty={difficulty}
        language={language}
        onBack={handleBackFromRoom}
        onStartGame={handleMultiplayerStart}
      />
    );
  }

  return (
    <div
      className="home-container"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      <div className={`custom-alert-box ${customAlert.show ? "slide-down" : ""}`}>
        {customAlert.message}
      </div>
      <div className="overlay"></div>
      <div className="top-bar">
        <div className="project-info">
          <h3>{t.projectTitle}</h3>
          <div className="partner-box">
            <span>{t.partner}</span>
            <img src={logoTerra} alt="Terra Numerica" className="terra-logo" />
          </div>
        </div>

        <div className="audio-control" onClick={() => setIsMuted(!isMuted)}>
          <img 
            src={logoAudio} 
            alt="Audio Toggle" 
            className={`audio-icon ${isMuted ? "muted" : ""}`} 
          />
        </div>

        <div className="logos-right">
          <img
            src={logoRepublique}
            alt="Logo République"
            className="top-logo"
          />
          <img src={logoIut} alt="Logo IUT" className="top-logo" />
        </div>
      </div>
      <div className="main-content-wrapper">
          <div className="home-chrono">
            <Chronometre time={DIFFICULTY_TIME[difficulty]} />
          </div>

        <h2 className="web-version-title">{t.webVersion}</h2>
        <div className="typewriter-box">
          <span className="typewriter-text">{text}</span>
          <span className="cursor">|</span>
        </div>
        <div className="content-box">
          <h1 className="mission-title">{t.missionTitle}</h1>
          <p className="subtitle">{t.subtitle}</p>
          <div className="game-setup">
            <input
              type="text"
              className="input-pseudo"
              placeholder={t.placeholder}
              value={pseudo}
              onChange={(e) => {
                const cleanValue = e.target.value.replace(/[^a-zA-Z]/g, "");
                setPseudo(cleanValue);
              }}
              maxLength={15}
            />
            <div className="difficulty-selector">
              {["facile", "moyen", "difficile"].map((level) => (
                <label
                  key={level}
                  className={`radio-label ${difficulty === level ? "active" : ""}`}
                >
                  <input
                    type="radio"
                    name="difficulty"
                    value={level}
                    checked={difficulty === level}
                    onChange={() => setDifficulty(level)}
                  />
                  {t.difficulties[level]}
                </label>
              ))}
            </div>
            <div className="level-selector">
              {[
                { label: t.modes.solo, value: "solo" },
                { label: t.modes.multi, value: "multi" },
              ].map((mode) => (
                <label
                  key={mode.value}
                  className={`radio-label ${gameMode === mode.value ? "active" : ""}`}
                >
                  <input
                    type="radio"
                    name="gameMode"
                    value={mode.value}
                    checked={gameMode === mode.value}
                    onChange={() => setGameMode(mode.value)}
                  />
                  {mode.label}
                </label>
              ))}
            </div>
          </div>
          <button className="btn-play-special" onClick={handleStartGame}>
            {t.startGame}
          </button>
        </div>
      </div>
      <div className="footer-controls">
        <div className="lang-toggle">
          <button
            onClick={() => setLanguage("fr")}
            className={language === "fr" ? "active" : ""}
          >
            FR
          </button>
          <button
            onClick={() => setLanguage("en")}
            className={language === "en" ? "active" : ""}
          >
            EN
          </button>
        </div>
        <button className="btn-rules" onClick={() => setShowRules(true)}>
          {t.rulesBtn}
        </button>
      </div>
      {showRules && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>{t.rulesTitle}</h2>
            <ul>
              {Array.isArray(t.rulesContent) ? (
                t.rulesContent.map((rule, index) => (
                  <li key={index} style={{ marginBottom: "10px" }}>
                    {rule}
                  </li>
                ))
              ) : (
                <li>{t.rulesContent}</li>
              )}
            </ul>
            <button className="btn-close" onClick={() => setShowRules(false)}>
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PageAccueil;