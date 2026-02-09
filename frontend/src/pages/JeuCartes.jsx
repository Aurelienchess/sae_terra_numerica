import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import socket from "../socket";
import logoAbandon from "../assets/abandonner.png";
import "../styles/JeuCartes.css";
import Chronometre from "../components/Chronometre";
import logoAudio from "../assets/audio.png";
import musicFile from "../assets/audio/audioJeu.mp3";
import { fr } from "../i18n/fr";
import { en } from "../i18n/en";
import PhoneModal from "../components/PhoneModal";
import ClavierMorse from "../components/ClavierMorse";

function JeuCartes() {
  const isMounted = useRef(true)
  const [showMorseHelp, setShowMorseHelp] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const handleMorseSuccess = () => {
    setShowCard88(true);
    triggerAlert("Code Morse correct ! La carte 88 est apparue.");
  };
  const CARD_DISPLAY_ID = {
    59: "58-91",
  };

  const getCardDisplayId = (id) => {
    return CARD_DISPLAY_ID[id] ?? String(id);
  };

  const allCardImages = import.meta.glob("../assets/cards/*.png", {
    eager: true,
  });
  const getCardImage = (imageName) => {
    const path = `../assets/cards/${imageName}`;
    const imageModule = allCardImages[path];

    if (!imageModule) {
      console.error(`❌ Image introuvable : ${path}`);
      return null;
    }
    return imageModule.default;
  };

  const navigate = useNavigate();
  const location = useLocation();
  const [isMuted, setIsMuted] = useState(
    localStorage.getItem("isMuted") === "true",
  );
  const audioRef = useRef(new Audio(musicFile));
  const [customAlert, setCustomAlert] = useState({ show: false, message: "" });
  const currentLang = location.state?.language || "fr";
  const t = currentLang === "en" ? en : fr;

  const { roomId } = useParams();
  const difficulty = location.state?.difficulty || "moyen";

  const getInitialTime = (level) => {
    switch (level) {
      case "facile":
        return 90 * 60;
      case "moyen":
        return 60 * 60;
      case "difficile":
        return 30 * 60;
      default:
        return 60 * 60;
    }
  };

  const [temps, setTemps] = useState(() => getInitialTime(difficulty));

  const [visitedCards, setVisitedCards] = useState([]);
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [showGameOverModal, setShowGameOverModal] = useState(false);

  const handleQuitRequest = () => {
    setShowQuitModal(true);
  };

  const confirmQuit = () => {
    const audio = audioRef.current;
    const quitTime = audio.currentTime;
    localStorage.setItem("lastAudioTime", quitTime);
    let vol = audio.volume;
    const fadeOut = setInterval(() => {
      if (vol > 0.05) {
        vol -= 0.1;
        audio.volume = Math.max(vol, 0);
      } else {
        clearInterval(fadeOut);
        audio.pause();
        navigate("/", { state: { initialAudioTime: quitTime } });
      }
    }, 15);
  };

  const cancelQuit = () => {
    setShowQuitModal(false);
  };
  const triggerAlert = (msg) => {
    setCustomAlert({ show: true, message: msg });
    setTimeout(() => {
      setCustomAlert({ show: false, message: "" });
    }, 3000);
  };

  /*useEffect(() => {
    const timer = setInterval(() => {
      setTemps((prevTemps) => {
        if (prevTemps <= 0) {
          clearInterval(timer);
          setShowGameOverModal(true);
          return 0;
        }
        return prevTemps - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);*/

  useEffect(() => {
    const audio = audioRef.current;
    const savedTime = localStorage.getItem("lastAudioTime");
    const startTime =
      location.state?.initialAudioTime || parseFloat(savedTime) || 0;

    audio.currentTime = startTime;
    audio.loop = true;
    audio.volume = 0.45;

    const playAudio = () => {
      if (localStorage.getItem("isMuted") !== "true") {
        audio
          .play()
          .then(() => {
            audio.volume = 0;
            let v = 0;
            const fadeIn = setInterval(() => {
              if (v < 0.45) {
                v += 0.15;
                audio.volume = Math.min(v, 0.45);
              } else {
                clearInterval(fadeIn);
              }
            }, 20);
          })
          .catch(() => {});
      }
    };

    const saveInterval = setInterval(() => {
      if (!audio.paused) {
        localStorage.setItem("lastAudioTime", audio.currentTime);
      }
    }, 500);

    window.addEventListener("click", playAudio);
    playAudio();

    return () => {
      window.removeEventListener("click", playAudio);
      clearInterval(saveInterval);
      audio.pause();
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
    if (showGameOverModal) {
      const timeout = setTimeout(() => {
        navigate("/");
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [showGameOverModal, navigate]);

  useEffect(() => {
  isMounted.current = true;
  let timerSolo;

  const handleTimerUpdate = (newTime) => {
    if (isMounted.current) setTemps(newTime);
  };

  const handleRemoteAction = ({ cardId }) => {
    if (isMounted.current) {
      setVisitedCards((prev) => prev.includes(cardId) ? prev : [...prev, cardId]);
    }
  };

  if (roomId) {
    socket.emit("join-room", { roomCode: roomId, pseudo: location.state?.pseudo || "Joueur" });
    socket.on("timer-update", handleTimerUpdate);
    socket.on("remote-card-action", handleRemoteAction);
  } else {
    timerSolo = setInterval(() => {
      if (!isMounted.current) return;
      setTemps((prev) => {
        if (prev <= 0) {
          clearInterval(timerSolo);
          setShowGameOverModal(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  return () => {
    isMounted.current = false; // Désactive les mises à jour d'état lors du changement de page
    if (timerSolo) clearInterval(timerSolo);
    if (roomId) {
      socket.off("timer-update", handleTimerUpdate);
      socket.off("remote-card-action", handleRemoteAction);
    }
  };
}, [roomId, location.state?.pseudo]);

  const handleMalus = () => {
    socket.emit("trigger-malus", roomId);
  };

  const handlePenaltySequence = (setIsFlipped, setShowCard) => {
    setTimeout(() => {
      setIsFlipped(true);
    }, 150);

    setTimeout(() => {
      if (roomId) {
        handleMalus();
      } else {
        setTemps((prev) => Math.max(0, prev - 300));
      }

      setShowCard(false);
      setIsFlipped(false);
      triggerAlert(
        currentLang === "fr" ? "Erreur : -5 minutes !" : "Error: -5 minutes!",
      );
    }, 2500);
  };

  const handleSafeCardClick = (cardId, action, actionType = "flip") => {
    if (!action) return;

    if (visitedCards.includes(cardId)) {
      triggerAlert(
        currentLang === "fr"
          ? "Vous avez déjà cliqué sur cette carte"
          : "You already clicked this card",
      );
      return;
    }

    setVisitedCards((prev) => [...prev, cardId]);
    action(); // Action locale

    if (roomId) {
      socket.emit("card-action", { roomCode: roomId, cardId, actionType });
    }
  };

  const triggerMalusCard = (cardId, setShow, setIsFlipped) => {
    if (visitedCards.includes(cardId)) {
      triggerAlert(
        currentLang === "fr"
          ? "Vous avez déjà cliqué sur cette carte"
          : "You already clicked this card",
      );
      return;
    }
    setVisitedCards((prev) => [...prev, cardId]);
    setShow(true);
    handlePenaltySequence(setIsFlipped, setShow);
  };

  {
    /*fonction pour enregistrer les paramètres des joueurs*/
  }

  const FINAL_PASSWORD = "MAXIMALE";/*
    function handlePasswordSubmit (pwd) {
      if (pwd.toUpperCase() === FINAL_PASSWORD) {
        enregistrerFinDePartie()
      } else {
        //
      }
    };*/
    const handlePasswordSubmit = () => {
    if (passwordInput.toUpperCase() === FINAL_PASSWORD) {
      setIsGameComplete(true);
      triggerAlert("Mot de passe correct ! Vous pouvez maintenant terminer la partie.");
    } else {
      triggerAlert("Mot de passe incorrect. Réessayez !");
      setPasswordInput("");
    }
  };

  const enregistrerFinDePartie = async () => {
    const data = {
        pseudo: location.state?.pseudo || "Détective",
        score: 0,
        temps: temps, 
        difficulte: location.state?.difficulty || "Normale",
        roomCode: roomId || "SOLO",
        language: currentLang 
    };

    if (roomId && roomId !== "SOLO") {
        socket.emit("submit-multi-score", { roomCode: roomId, pseudo: data.pseudo, temps: data.temps });
    }

    try {
      await fetch("http://localhost:3001/api/save-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } finally {
      navigate("/victoire", { state: data }); // Navigation sécurisée
    }
  };
  {
    /* fin de la fonction pour enregistrer les paramètres des joueurs*/
  }

  const [passwordInput, setPasswordInput] = useState("");
  const [isGameComplete, setIsGameComplete] = useState(false);

  const [minimizedCards, setMinimizedCards] = useState([]);
  const [showCard58, setShowCard58] = useState(false);
  const [isFlipped58, setIsFlipped58] = useState(false);
  const hasCard58 = isFlipped58;

  const [showCard59, setShowCard59] = useState(false);
  const hasCard59 = showCard59;

  const [showCard13, setShowCard13] = useState(false);
  const [isFlipped13, setIsFlipped13] = useState(false);

  const [showCard56, setShowCard56] = useState(false);
  const [isFlipped56, setIsFlipped56] = useState(false);

  const [showCard78, setShowCard78] = useState(false);
  const [isFlipped78, setIsFlipped78] = useState(false);
  const hasCard78 = isFlipped78;

  const [isFlipped1, setIsFlipped1] = useState(false);

  const [showCard23, setShowCard23] = useState(false);
  const [isFlipped23, setIsFlipped23] = useState(false);
  const hasCard23 = isFlipped23;

  const [showCard26, setShowCard26] = useState(false);
  const [isFlipped26, setIsFlipped26] = useState(false);

  const [showCard85, setShowCard85] = useState(false);
  const [isFlipped85, setIsFlipped85] = useState(false);

  const [showCard84, setShowCard84] = useState(false);
  const [isFlipped84, setIsFlipped84] = useState(false);

  const [showCard44, setShowCard44] = useState(false);
  const [isFlipped44, setIsFlipped44] = useState(false);

  const [showCard93, setShowCard93] = useState(false);
  const [isFlipped93, setIsFlipped93] = useState(false);

  const [showCard94, setShowCard94] = useState(false);
  const [isFlipped94, setIsFlipped94] = useState(false);

  const [showCard95, setShowCard95] = useState(false);
  const [isFlipped95, setIsFlipped95] = useState(false);

  const [showCard37, setShowCard37] = useState(false);
  const [isFlipped37, setIsFlipped37] = useState(false);

  const [showCard87, setShowCard87] = useState(false);
  const [isFlipped87, setIsFlipped87] = useState(false);

  const [showCard77, setShowCard77] = useState(false);
  const [isFlipped77, setIsFlipped77] = useState(false);

  const [showCard49, setShowCard49] = useState(false);
  const [isFlipped49, setIsFlipped49] = useState(false);

  const [showCard16, setShowCard16] = useState(false);
  const [isFlipped16, setIsFlipped16] = useState(false);

  const [showCard45, setShowCard45] = useState(false);
  const [isFlipped45, setIsFlipped45] = useState(false);

  const [showCard76, setShowCard76] = useState(false);
  const [isFlipped76, setIsFlipped76] = useState(false);

  const [showCard91, setShowCard91] = useState(false);
  const [isFlipped91, setIsFlipped91] = useState(false);
  const hasCard91 = isFlipped91;

  const [showCard71, setShowCard71] = useState(false);
  const [isFlipped71, setIsFlipped71] = useState(false);
  const hasCard71 = isFlipped71;

  const [showCard6, setShowCard6] = useState(false);
  const [isFlipped6, setIsFlipped6] = useState(false);

  const [showCard7, setShowCard7] = useState(false);
  const [isFlipped7, setIsFlipped7] = useState(false);

  const [showCard8, setShowCard8] = useState(false);
  const [isFlipped8, setIsFlipped8] = useState(false);

  const [showCard90, setShowCard90] = useState(false);
  const [isFlipped90, setIsFlipped90] = useState(false);

  const [showCard11, setShowCard11] = useState(false);
  const [isFlipped11, setIsFlipped11] = useState(false);

  const [showCard67, setShowCard67] = useState(false);
  const [isFlipped67, setIsFlipped67] = useState(false);
  const hasCard67 = isFlipped67;

  const [showCard61, setShowCard61] = useState(false);
  const [isFlipped61, setIsFlipped61] = useState(false);

  const [showCard62, setShowCard62] = useState(false);
  const [isFlipped62, setIsFlipped62] = useState(false);
  const hasCard62 = isFlipped62;

  const [showCard63, setShowCard63] = useState(false);
  const [isFlipped63, setIsFlipped63] = useState(false);

  const [showCard64, setShowCard64] = useState(false);
  const [isFlipped64, setIsFlipped64] = useState(false);

  const [showCard74, setShowCard74] = useState(false);
  const [isFlipped74, setIsFlipped74] = useState(false);
  const hasCard74 = isFlipped74;

  const [showCard31, setShowCard31] = useState(false);
  const [isFlipped31, setIsFlipped31] = useState(false);

  const [showCard21, setShowCard21] = useState(false);
  const [isFlipped21, setIsFlipped21] = useState(false);

  const [showCard14, setShowCard14] = useState(false);
  const [isFlipped14, setIsFlipped14] = useState(false);
  const hasCard14 = isFlipped14;

  const [showCard75, setShowCard75] = useState(false);
  const [isFlipped75, setIsFlipped75] = useState(false);
  const hasCard75 = isFlipped75;

  const [showRotor21Zoom, setShowRotor21Zoom] = useState(false);
  const [showRotor11Zoom, setShowRotor11Zoom] = useState(false);

  const [showCard2, setShowCard2] = useState(false);
  const [isFlipped2, setIsFlipped2] = useState(false);

  const [showCard3, setShowCard3] = useState(false);
  const [isFlipped3, setIsFlipped3] = useState(false);

  const [showCard50, setShowCard50] = useState(false);
  const [isFlipped50, setIsFlipped50] = useState(false);

  const [showCard88, setShowCard88] = useState(false);
  const [isFlipped88, setIsFlipped88] = useState(false);

  const [showCard55, setShowCard55] = useState(false);
  const [isFlipped55, setIsFlipped55] = useState(false);

  const [showCard4, setShowCard4] = useState(false);
  const [isFlipped4, setIsFlipped4] = useState(false);
  const hasCard4 = isFlipped4;

  const [showCard22, setShowCard22] = useState(false);
  const [isFlipped22, setIsFlipped22] = useState(false);

  const [showCard5, setShowCard5] = useState(false);
  const [isFlipped5, setIsFlipped5] = useState(false);

  // nouvelles cartes
  const [showCard96, setShowCard96] = useState(false);
  const [isFlipped96, setIsFlipped96] = useState(false);

  const [showCard9, setShowCard9] = useState(false);
  const [isFlipped9, setIsFlipped9] = useState(false);

  const [showCard17, setShowCard17] = useState(false);
  const [isFlipped17, setIsFlipped17] = useState(false);
  const hasCard17 = isFlipped17;

  const [showCard18, setShowCard18] = useState(false);
  const [isFlipped18, setIsFlipped18] = useState(false);
  const hasCard18 = isFlipped18;

  const [showCard97, setShowCard97] = useState(false);
  const [isFlipped97, setIsFlipped97] = useState(false);

  const [showCard38, setShowCard38] = useState(false);
  const [isFlipped38, setIsFlipped38] = useState(false);

  const [showCard40, setShowCard40] = useState(false);
  const [isFlipped40, setIsFlipped40] = useState(false);

  const [showCard41, setShowCard41] = useState(false);
  const [isFlipped41, setIsFlipped41] = useState(false);

  const [showCard39, setShowCard39] = useState(false);
  const [isFlipped39, setIsFlipped39] = useState(false);

  const [showCard42, setShowCard42] = useState(false);
  const [isFlipped42, setIsFlipped42] = useState(false);

  const [showCard43, setShowCard43] = useState(false);
  const [isFlipped43, setIsFlipped43] = useState(false);

  const [deletedCards, setDeletedCards] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [zoomedCardId, setZoomedCardId] = useState(null);


  // fonction pour gérer le clic sur la carte 11
  const handleFlip11 = () => {
    setIsFlipped11(true);

    // Faire disparaître les cartes 13 et 78
    setShowCard13(false);
    setShowCard78(false);

    setMinimizedCards((prev) => prev.filter((id) => ![13, 78].includes(id)));

    setDeletedCards((prev) => [...prev, 13, 78]);
  };

  // fonction pour gérer le clic sur la carte 62
  const handleFlip62 = () => {
    setIsFlipped62(true);

    // Faire disparaître les cartes 56 et 74
    setShowCard56(false);
    setShowCard71(false);
    setShowCard74(false);

    // Les retirer aussi de la zone minimisée si besoin
    setMinimizedCards((prev) => prev.filter((id) => ![56, 71, 74].includes(id)));
    setDeletedCards((prev) => [...prev, 56, 71, 74]);
  };

  const [hasRotor3, setHasRotor3] = useState(false);
  const [showRotorZoom, setShowRotorZoom] = useState(false);

  const [showCard1, setShowCard1] = useState(true);

  // Fonction pour gérer le clic sur la carte 50
  const handleFlip50 = () => {
    setIsFlipped50(true);

    // Faire disparaître les cartes 31, 62 et 67
    setShowCard31(false);
    setShowCard62(false);
    setShowCard67(false);

    setMinimizedCards(
      (prev) => prev.filter((id) => ![31, 62, 67].includes(id)),
      setDeletedCards((prev) => [...prev, 31, 62, 67]),
    );
  };

  // Fonction pour gérer le clic sur la carte 88
  const handleFlip88 = () => {
    setIsFlipped88(true);

    // Faire disparaître les cartes 4, 50 et 75
    setShowCard4(false);
    setShowCard50(false);
    setShowCard75(false);

    setMinimizedCards((prev) => prev.filter((id) => ![4, 50, 75].includes(id)));
    setDeletedCards((prev) => [...prev, 4, 50, 75]);
  };

  // Fonction pour gérer le clic sur la carte 55
  const handleFlip55 = () => {
    setIsFlipped55(true);

    // Cartes à supprimer
    const cardsToDelete = [14, 16, 17, 18, 37, 59, 76, 97, 91];

    // Masquer les cartes
    setShowCard14(false);
    setShowCard16(false);
    setShowCard17(false);
    setShowCard18(false);
    setShowCard37(false);
    setShowCard59(false);
    setShowCard76(false);
    setShowCard97(false);
    setShowCard91(false);

    // Retirer des cartes minimisées
    setMinimizedCards((prev) =>
      prev.filter((id) => !cardsToDelete.includes(id))
    );

    // Ajouter à l'historique
    setDeletedCards((prev) => [...prev, ...cardsToDelete]);
  };


  const handleFlip96 = () => {
    setIsFlipped96(true);

    // Faire disparaître la 88
    setShowCard88(false);

    setMinimizedCards((prev) =>
      prev.filter((id) => ![88].includes(id)),
    );

    setDeletedCards((prev) => [...prev, 88]);
  };

  const handleFlip37 = () => {
    setIsFlipped37(true);

    setShowCard1(false);
    setShowCard23(false);
    setShowCard26(false);

    setMinimizedCards((prev) => prev.filter((id) => ![1, 23, 26].includes(id)));
    setDeletedCards((prev) => [...prev, 1, 23, 26]);
  };

  const handleFlip97 = () => {
    setIsFlipped97(true);

    // Faire disparaître les cartes 9 et 96
    setShowCard9(false);
    setShowCard96(false);

    // Les retirer aussi de la zone minimisée
    setMinimizedCards((prev) => prev.filter((id) => ![9, 96].includes(id)));
    
    // Ajouter à l'historique des cartes supprimées
    setDeletedCards((prev) => [...prev, 9, 96]);
  };

  useEffect(() => {
    if (isFlipped22) {
      const timer = setTimeout(() => {
        window.open("http://localhost:8000/", "_blank");
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isFlipped22]);

  const getLockInfoForCard97 = () => {
    if (!hasCard17) {
      return {
        locked: true,
        message: "Cette énigme nécessite la carte 17",
      };
    }
    if (!hasCard18) {
      return {
        locked: true,
        message: "Cette énigme nécessite la carte 18",
      };
    }
    if ((hasCard17 && !isFlipped17) || (hasCard18 && !isFlipped18)) {
      return {
        locked: true,
        message: "Vous devez d'abord résoudre les énigmes des cartes 17 et 18",
      };
    }
    return {
      locked: false,
      message: null,
    };
  };
  const lock97 = getLockInfoForCard97();

  const getLockInfoForCard56 = () => {
    if (!hasCard74) {
      return {
        locked: true,
        message: "Cette énigme nécessite la carte 74",
      };
    }

    if (hasCard74 && !hasCard71) {
      return {
        locked: true,
        message: "Vous devez d'abord résoudre l'énigme de la carte 74",
      };
    }

    return {
      locked: false,
      message: null,
    };
  };
  const lock56 = getLockInfoForCard56();

  const getLockInfoForCard31 = () => {
    if (!hasCard67) {
      return {
        locked: true,
        message: "Cette énigme nécessite la carte 67",
      };
    }

    if (hasCard67 && !hasCard62) {
      return {
        locked: true,
        message: "Vous devez d'abord résoudre l'énigme de la carte 67",
      };
    }

    return {
      locked: false,
      message: null,
    };
  };
  const lock31 = getLockInfoForCard31();

  const getLockInfo = (requirements) => {
    const missingCards = requirements.filter((card) => !card.has);

    if (missingCards.length === 0) {
      return {
        locked: false,
        message: null,
      };
    }

    const labels = missingCards.map((card) => getCardDisplayId(card.id));

    let cardsText = "";
    if (labels.length === 1) {
      cardsText = labels[0];
    } else if (labels.length === 2) {
      cardsText = `${labels[0]} et ${labels[1]}`;
    } else {
      cardsText =
        labels.slice(0, -1).join(", ") + " et " + labels[labels.length - 1];
    }

    return {
      locked: true,
      message:
        labels.length === 1
          ? `Vous devez d'abord résoudre l'énigme de la carte ${cardsText}`
          : `Cette énigme nécessite les cartes ${cardsText}`,
    };
  };

  const lock50 = getLockInfo([
    { id: 75, has: hasCard75 },
    { id: 4, has: hasCard4 },
  ]);

  const lock88 = getLockInfo([
    { id: 14, has: hasCard14 },
    { id: 59, has: hasCard59 },
  ]);

  // États pour la gestion des indices
  const [hintState, setHintState] = useState({});
  const [activeHintCard, setActiveHintCard] = useState(null);

  const openHintModal = (cardId) => {
    setActiveHintCard(cardId);
    if (!hintState[cardId]) setHintState((prev) => ({ ...prev, [cardId]: 1 }));
  };

  const nextHint = () => {
    setHintState((prev) => ({
      ...prev,
      [activeHintCard]: Math.min(prev[activeHintCard] + 1, 3),
    }));
  };

  const skipWithPenalty = () => {
    // Malus de 5 minutes (300 secondes)
    setTemps((prev) => Math.max(0, prev - 300));

    // Appel de la résolution automatique en passant tous les setters nécessaires
    HINTS_DATA[activeHintCard].solve({
      setShowCard37,
      setIsFlipped1,
      setIsFlipped26,
      handleFlip11,
      setIsFlipped13,
      setShowCard62,
      setIsFlipped56,
      setIsFlipped31,
      setShowCard88,
      setIsFlipped50,
      setShowCard55,
      setIsFlipped88,
      setShowCard97, 
      setIsFlipped96, 
      setIsFlipped97, 
      handleFlip97, 
      handleSafeCardClick, 
      setShowCard39
    });

    setActiveHintCard(null);
    triggerAlert("Pénalité de 5 minutes appliquée !");
  };

  const handlePhoneVerify = (code) => {
    if (code === "LUNE") {
      setShowPhone(false);
      handleSafeCardClick("reveal-37", () => setShowCard37(true));
      triggerAlert("Accès autorisé : Bureau déverrouillé !");
    } else {
      triggerAlert("Essayez encore !");
    }
  };

  return (
    <div className="app">
      {/*bouton pour passer à la page de Victoire et tester le classement des joueurs directement*/}
      {/*
      <button 
          onClick={enregistrerFinDePartie} 
          style={{
              position: 'fixed', 
              top: '20px', 
              right: '20px', 
              zIndex: 9999, 
              background: 'red', 
              color: 'white',
              padding: '10px',
              borderRadius: '5px',
              cursor: 'pointer',
              fontWeight: 'bold'
          }}
      >
          Tester la victoire 
      </button>
      */}
      {/* Bouton et zone de saisie du mot de passe */}
      <div style={{
        position: 'fixed',
        top: '20px',
        right: '5%',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        alignItems: 'flex-end'
      }}>
        {/* Zone de saisie du mot de passe si le jeu n'est pas terminé */}
        {!isGameComplete && (
          <div style={{
            display: 'flex',
            gap: '5px',
            background: 'rgba(0, 0, 0, 0.8)',
            padding: '10px',
            borderRadius: '5px',
            border: '2px solid #fff'
          }}>
            <input
              type="text"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') handlePasswordSubmit();
              }}
              placeholder="Dernier mot du texte décodé"
          style={{
            padding: '8px 12px',
            borderRadius: '3px',
            border: '1px solid #ccc',
            outline: 'none',
            fontSize: '14px',
            width: '210px',
            minWidth: '210px'
          }}
            />
            <button
              onClick={handlePasswordSubmit}
              style={{
                background: '#4CAF50',
                color: 'white',
                border: 'none',
                padding: '5px 15px',
                borderRadius: '3px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 'bold'
              }}
            >
              ✓
            </button>
          </div>
        )}
        
        {/* Bouton Terminer la partie */}
        <button
          onClick={enregistrerFinDePartie}
          disabled={!isGameComplete}
          style={{
            background: isGameComplete ? 'blue' : 'gray',
            color: 'white',
            padding: '10px',
            borderRadius: '5px',
            cursor: isGameComplete ? 'pointer' : 'not-allowed',
            fontWeight: 'bold',
            opacity: isGameComplete ? 1 : 0.5,
            border: 'none',
            fontSize: '14px'
          }}
        >
          {isGameComplete ? '🎉 Terminer la partie' : '🔒 Partie non terminée'}
        </button>
      </div>
      

      {/*Fin du bouton pour passer à la page de Victoire et tester le classement des joueurs directement*/}
      <div
        className={`custom-alert-box ${customAlert.show ? "slide-down" : ""}`}
      >
        {customAlert.message}
      </div>

      <div className="chrono-container">
        <Chronometre time={temps} />
      </div>

      {/* Bouton Historique */}
      <button
        className="btn-history"
        onClick={() => setShowHistory(!showHistory)}
        title="Historique des cartes supprimées"
      >
        <span className="history-icon">📜</span>
        <span className="history-text">
          Historique
          <br />
          cartes supprimées
        </span>
      </button>

      {/* historique cartes supprimés */}
    {showHistory && (
  <div
    className="history-modal-overlay"
    onClick={() => setShowHistory(false)}
  >
    <div
      className="history-modal-content"
      onClick={(e) => e.stopPropagation()}
    >
      <h2>📜 Historique des cartes supprimées</h2>
      <button className="close-btn" onClick={() => setShowHistory(false)}>
        ×
      </button>
            <div className="history-cards-list">
        {deletedCards.length === 0 ? (
          <p className="no-history">
            Aucune carte supprimée pour le moment
          </p>
        ) : (
          <ul className="history-numbers-list">
            {deletedCards.map((cardId, index) => (
              <li key={index} className="history-number-item">
                <img 
                  src={getCardImage(`card${cardId}-front.png`)} 
                  alt={`Carte ${getCardDisplayId(cardId)}`}
                  className="history-card-thumbnail"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoomedCardId(cardId);
                  }}
                />
                <span className="history-card-label">
                  Carte supprimée : {getCardDisplayId(cardId)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  </div>
)}

{/* Modale de zoom pour les cartes de l'historique */}
{zoomedCardId !== null && (
  <div
    className="history-zoom-overlay"
    onClick={() => setZoomedCardId(null)}
  >
    <div
      className="history-zoom-container"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        className="history-zoom-close"
        onClick={() => setZoomedCardId(null)}
      >
        ×
      </button>
      <img
        src={getCardImage(`card${zoomedCardId}-front.png`)}
        alt={`Carte ${getCardDisplayId(zoomedCardId)}`}
        className="history-zoomed-image"
      />
    </div>
  </div>
)}


      <div className="audio-control" onClick={() => setIsMuted(!isMuted)}>
        <img
          src={logoAudio}
          alt="Audio Toggle"
          className={`audio-icon ${isMuted ? "muted" : ""}`}
        />
      </div>

      <img
        src={logoAbandon}
        alt="Quitter la partie"
        className="btn-abandon"
        onClick={handleQuitRequest}
      />
      {showQuitModal && (
        <div className="quit-modal-overlay">
          <div className="quit-modal-content">
            <h2>{t.quitModal.title}</h2>
            <div className="quit-modal-buttons">
              <button className="btn-oui" onClick={confirmQuit}>
                {t.quitModal.yes}
              </button>
              <button className="btn-non" onClick={cancelQuit}>
                {t.quitModal.no}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="cards-scroll">
        <div className="cards-row">
          {/* ===== CARTE 1 ===== */}
          {showCard1 && !minimizedCards.includes(1) && (
            <div
              className={`card ${isFlipped1 ? "revealed" : ""}`}
              onClick={
                !isFlipped1
                  ? () =>
                      handleSafeCardClick("card1", () => setIsFlipped1(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card1-back.png")} alt="Dos carte 1" />
                </div>

                <div className="card-face front">
                  <img
                    src={getCardImage("card1-front.png")}
                    alt="Face carte 1"
                  />

                  {isFlipped1 && (
                    <>
                      <div
                        className="hotspot hotspot-23"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-23", () =>
                            setShowCard23(true),
                          );
                        }}
                      />
                      <div
                        className="hotspot hotspot-26"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-26", () =>
                            setShowCard26(true),
                          );
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              {isFlipped1 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 1]); 
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 26 ===== */}
          {showCard26 && !minimizedCards.includes(26) && (
            <div
              className={`card ${isFlipped26 ? "revealed" : ""}`}
              onClick={
                !isFlipped26
                  ? () =>
                      handleSafeCardClick("card26", () => setIsFlipped26(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card26-back.png")}
                    alt="Dos carte 26"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card26-front.png")}
                    alt="Face carte 26"
                  />
                  <div className="hotspot hotspot-need-23">
                    <span className="tooltip">
                      Vous avez besoin de la 23 pour résoudre cette énigme
                    </span>
                  </div>
                  {isFlipped26 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation(); // Empêche de cliquer sur la carte en même temps
                        openHintModal("card26");
                      }}
                    >
                      💡
                    </button>
                  )}
                  {isFlipped26 && (
                    <button
                      className="btn-help-phone"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPhone(true);
                      }}
                    >
                      ?
                    </button>
                  )}
                  {isFlipped26 && (
                    <>
                      {/* ===== 37 ===== */}
                      <div
                        className={`hotspot hotspot-37 ${!hasCard23 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard23) return;
                          handleSafeCardClick("reveal-37", () =>
                            setShowCard37(true),
                          );
                        }}
                      >
                        {!hasCard23 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 23
                          </span>
                        )}
                      </div>

                      {/* ===== 87 ===== */}
                      <div
                        className={`hotspot hotspot-87 ${!hasCard23 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard23) return;
                          triggerMalusCard("87", setShowCard87, setIsFlipped87);
                        }}
                      >
                        {!hasCard23 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 23
                          </span>
                        )}
                      </div>

                      {/* ===== 77 ===== */}
                      <div
                        className={`hotspot hotspot-77 ${!hasCard23 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard23) return;
                          triggerMalusCard("77", setShowCard77, setIsFlipped77);
                        }}
                      >
                        {!hasCard23 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 23
                          </span>
                        )}
                      </div>

                      {/* ===== 49 ===== */}
                      <div
                        className={`hotspot hotspot-49 ${!hasCard23 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard23) return;
                          triggerMalusCard("49", setShowCard49, setIsFlipped49);
                        }}
                      >
                        {!hasCard23 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 23
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {isFlipped26 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 26]); 
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {/* ===== CARTE 23 ===== */}
          {showCard23 && !minimizedCards.includes(23) && (
            <div
              className={`card ${isFlipped23 ? "revealed" : ""}`}
              onClick={
                !isFlipped23
                  ? () =>
                      handleSafeCardClick("card23", () => setIsFlipped23(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card23-back.png")}
                    alt="Dos carte 23"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card23-front.png")}
                    alt="Face carte 23"
                  />
                </div>
              </div>
              {isFlipped23 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 23]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {/* ===== 37 ===== */}
          {showCard37 && !minimizedCards.includes(37) && (
            <div
              className={`card ${isFlipped37 ? "revealed" : ""}`}
              onClick={
                !isFlipped37
                  ? () => handleSafeCardClick("card37", handleFlip37)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card37-back.png")}
                    alt="Dos carte 37"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card37-front.png")}
                    alt="Face carte 37"
                  />
                  {/* INFO-BULLE CARTE 37 */}
                  <div className="hotspot hotspot-unused-37">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>
                  {/* Hotspots pour votre partie */}
                  {isFlipped37 && (
                    <>
                      <div
                        className="hotspot hotspot-16"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-16", () =>
                            setShowCard16(true),
                          );
                        }}
                      />
                      <div
                        className="hotspot hotspot-45"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-45", () =>
                            setShowCard45(true),
                          );
                        }}
                      />
                      <div
                        className="hotspot hotspot-76"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-76", () =>
                            setShowCard76(true),
                          );
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              {isFlipped37 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 37]); // ← ID de la carte
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 39 ===== */}
{showCard39 && !minimizedCards.includes(39) && (
  <div
    className={`card ${isFlipped39 ? "revealed" : ""}`}
    onClick={!isFlipped39 ? () => handleSafeCardClick('card39', () => setIsFlipped39(true)) : undefined}
  >
    <div className="card-inner">
      <div className="card-face back">
        <img src={getCardImage("card39-back.png")} alt="Dos 39" />

      </div>
      <div className="card-face front">
        <img src={getCardImage("card39-front.png")} alt="Face 39" />

      </div>
    </div>
    {isFlipped39 && (
      <button
        className="minimize-btn"
        onClick={(e) => {
          e.stopPropagation();
          setMinimizedCards((prev) => [...prev, 39]);
        }}
      >
        ×
      </button>
    )}
  </div>
)}

{/* ===== CARTE 42 (MALUS) ===== */}
{showCard42 && !minimizedCards.includes(42) && (
  <div className={`card ${isFlipped42 ? "revealed" : ""}`}>
    <div className="card-inner">
      <div className="card-face back">
        <img src={getCardImage("card42-back.png")} alt=" Dos 42" />

      </div>
      <div className="card-face front">
        <img src={getCardImage("card42-front.png")} alt=" Face 42" />
      </div>
    </div>
  </div>
)}

{/* ===== CARTE 43 (MALUS) ===== */}
{showCard43 && !minimizedCards.includes(43) && (
  <div className={`card ${isFlipped43 ? "revealed" : ""}`}>
    <div className="card-inner">
      <div className="card-face back">
        <img src={getCardImage("card43-back.png")} alt="Dos 43"/>
      </div>
      <div className="card-face front">
        <img src={getCardImage("card43-front.png")} alt="Face 43" />
      </div>
    </div>
  </div>
)}
          {/* ===== CARTE 97 ===== */}
          {showCard97 && !minimizedCards.includes(97) && (
            <div
              className={`card ${isFlipped97 ? "revealed" : ""}`}
              onClick={
                !isFlipped97
                  ? () => handleSafeCardClick("card97", handleFlip97)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card97-back.png")} alt="Dos 97" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card97-front.png")} alt=" Face 97" />
                  
                  {/* INFO-BULLE pour les cartes nécessaires */}
                  <div className="hotspot hotspot-need-97">
                    <span className="tooltip">
                      Vous avez besoin des cartes 17 et 18 pour résoudre cette énigme
                    </span>
                  </div>

                  {/* INFO-BULLE suppression carte */}
                  <div className="hotspot hotspot-unused-97">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>

                  {isFlipped97 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHintModal("card97");
                      }}
                    >
                      💡
                    </button>
                  )}

                  {isFlipped97 && (
                    <>
                      {/* Hotspot pour choix 38 - MALUS */}
                      <div
                        className={`hotspot hotspot-97-38 ${lock97.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock97.locked) return;
                          triggerMalusCard("38", setShowCard38, setIsFlipped38);
                        }}
                      >
                        {lock97.locked && (
                          <span className="tooltip">{lock97.message}</span>
                        )}
                      </div>

                      {/* Hotspot pour choix 40 - MALUS */}
                      <div
                        className={`hotspot hotspot-97-40 ${lock97.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock97.locked) return;
                          triggerMalusCard("40", setShowCard40, setIsFlipped40);
                        }}
                      >
                        {lock97.locked && (
                          <span className="tooltip">{lock97.message}</span>
                        )}
                      </div>

                      {/* Hotspot pour choix 55 - BONNE RÉPONSE */}
                      <div
                        className={`hotspot hotspot-97-55 ${lock97.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock97.locked) return;
                          handleSafeCardClick("reveal-55", () =>
                            setShowCard55(true),
                          );
                        }}
                      >
                        {lock97.locked && (
                          <span className="tooltip">{lock97.message}</span>
                        )}
                      </div>

                      {/* Hotspot pour choix 41 - MALUS */}
                      <div
                        className={`hotspot hotspot-97-41 ${lock97.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock97.locked) return;
                          triggerMalusCard("41", setShowCard41, setIsFlipped41);
                        }}
                      >
                        {lock97.locked && (
                          <span className="tooltip">{lock97.message}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {isFlipped97 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 97]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 38 (MALUS) ===== */}
          {showCard38 && !minimizedCards.includes(38) && (
            <div className={`card ${isFlipped38 ? "revealed" : ""}`}>
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card38-back.png")} alt="Dos 38" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card38-front.png")} alt="Face 38" />
                </div>
              </div>
            </div>
          )}

          {/* ===== CARTE 40 (MALUS) ===== */}
          {showCard40 && !minimizedCards.includes(40) && (
            <div className={`card ${isFlipped40 ? "revealed" : ""}`}>
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card40-back.png")} alt="Dos 40" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card40-front.png")} alt="Face 40" />
                </div>
              </div>
            </div>
          )}

          {/* ===== CARTE 41 (MALUS) ===== */}
          {showCard41 && !minimizedCards.includes(41) && (
            <div className={`card ${isFlipped41 ? "revealed" : ""}`}>
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card41-back.png")} alt="Dos 41" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card41-front.png")} alt="Face 41" />
                </div>
              </div>
            </div>
          )}

          {/* ===== CARTE 55 ===== */}
          {showCard55 && !minimizedCards.includes(55) && (
            <div
              className={`card ${isFlipped55 ? "revealed" : ""}`}
              onClick={
                !isFlipped55
                  ? () => handleSafeCardClick("card55", handleFlip55)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card55-back.png")} alt="Dos 55" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card55-front.png")} alt="Face 55" />
                  {/* INFO-BULLE CARTE 55 */}
                  <div className="hotspot hotspot-unused-55">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>
                  {isFlipped55 && (
                    <div
                      className="hotspot hotspot-55-22"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSafeCardClick('reveal-22', () => setShowCard22(true));

                      }}
                    />
                  )}

                </div>
              </div>
              {isFlipped55 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 55]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard16 && !minimizedCards.includes(16) && (
            <div
              className={`card ${isFlipped16 ? "revealed" : ""}`}
              onClick={
                !isFlipped16
                  ? () =>
                      handleSafeCardClick("card16", () => setIsFlipped16(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card16-back.png")} alt="Dos 16" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card16-front.png")} alt="Face 16" />

                  {/*  HOTSPOTS */}
                  {isFlipped16 && (
                    <>
                      <div
                        className="hotspot hotspot-58"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-58", () =>
                            setShowCard58(true),
                          );
                        }}
                      />
                      <div
                        className="hotspot hotspot-13"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-13", () =>
                            setShowCard13(true),
                          );
                        }}
                      />
                      <div
                        className="hotspot hotspot-56"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-56", () =>
                            setShowCard56(true),
                          );
                        }}
                      />
                      <div
                        className="hotspot hotspot-78"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-78", () =>
                            setShowCard78(true),
                          );
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              {isFlipped16 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 16]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 9 ===== */}
          {showCard9 && !minimizedCards.includes(9) && (
            <div
              className={`card ${isFlipped9 ? "revealed" : ""}`}
              onClick={
                !isFlipped9
                  ? () =>
                      handleSafeCardClick("card9", () => setIsFlipped9(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card9-back.png")} alt="Dos 9" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card9-front.png")} alt="Face 9" />
                </div>
              </div>
              {isFlipped9 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 9]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 17 ===== */}
          {showCard17 && !minimizedCards.includes(17) && (
            <div
              className={`card ${isFlipped17 ? "revealed" : ""}`}
              onClick={
                !isFlipped17
                  ? () =>
                      handleSafeCardClick("card17", () => setIsFlipped17(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card17-back.png")} alt="Dos 17" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card17-front.png")} alt="Face 17" />
                </div>
              </div>
              {isFlipped17 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 17]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard76 && !minimizedCards.includes(76) && (
            <div
              className={`card ${isFlipped76 ? "revealed" : ""}`}
              onClick={
                !isFlipped76
                  ? () =>
                      handleSafeCardClick("card76", () => setIsFlipped76(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card76-back.png")}
                    alt="Dos carte 76"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card76-front.png")}
                    alt="Face carte 76"
                  />
                  {isFlipped76 && (
                    <>
                      {/* 74 */}
                      <div
                        className="hotspot hotspot-76-74"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-74", () =>
                            setShowCard74(true),
                          );
                        }}
                      />

                      {/* 31 */}
                      <div
                        className="hotspot hotspot-76-31"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-31", () =>
                            setShowCard31(true),
                          );
                        }}
                      />

                      {/* 21 */}
                      <div
                        className="hotspot hotspot-76-21"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-21", () =>
                            setShowCard21(true),
                          );
                        }}
                      />

                      {/* 14 */}
                      <div
                        className="hotspot hotspot-76-14"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-14", () =>
                            setShowCard14(true),
                          );
                        }}
                      />

                      {/* 75 */}
                      <div
                        className="hotspot hotspot-76-75"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-75", () =>
                            setShowCard75(true),
                          );
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              {isFlipped76 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 76]); // ← ID de la carte
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard87 && !minimizedCards.includes(87) && (
            <div className={`card ${isFlipped87 ? "revealed" : ""}`}>
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card87-back.png")}
                    alt="Dos carte 87"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card87-front.png")}
                    alt="Face carte 87"
                  />
                </div>
              </div>
            </div>
          )}

          {showCard77 && !minimizedCards.includes(77) && (
            <div className={`card ${isFlipped77 ? "revealed" : ""}`}>
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card77-back.png")}
                    alt="Dos carte 77"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card77-front.png")}
                    alt="Face carte 77"
                  />
                </div>
              </div>
            </div>
          )}

          {showCard49 && !minimizedCards.includes(49) && (
            <div className={`card ${isFlipped49 ? "revealed" : ""}`}>
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card49-back.png")}
                    alt="Dos carte 49"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card49-front.png")}
                    alt="Face carte 49"
                  />
                </div>
              </div>
            </div>
          )}

          {showCard58 && !minimizedCards.includes(58) && (
            <div
              className={`card ${isFlipped58 ? "revealed" : ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const draggedId = e.dataTransfer.getData("cardId");

                if (draggedId === "91") {
                  if (!isFlipped58 || !isFlipped91) {
                    return;
                  }
                  // Disparition des cartes
                  setShowCard91(false);
                  setShowCard58(false);

                  // Nettoyage zone minimisée
                  setMinimizedCards((prev) =>
                    prev.filter((id) => id !== 91 && id !== 58),
                  );

                  // Apparition de la 59
                  setShowCard59(true);
                }
              }}
              onClick={
                !isFlipped58
                  ? () =>
                      handleSafeCardClick("card58", () => setIsFlipped58(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card58-back.png")}
                    alt="Dos carte 58"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card58-front.png")}
                    alt="Face carte 58"
                  />
                  <div className="hotspot hotspot-info">
                    <span className="tooltip">
                      Vous avez besoin de la 91 pour résoudre cette énigme
                    </span>
                  </div>
                </div>
              </div>
              {isFlipped58 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 58]); // ← ID de la carte
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {/* ===== 91 ===== */}
          {showCard91 && !minimizedCards.includes(91) && (
            <div
              className={`card ${isFlipped91 ? "revealed" : ""}`}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("cardId", "91");
              }}
              onClick={() =>
                handleSafeCardClick("card91", () => setIsFlipped91(true))
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card91-back.png")}
                    alt="Dos carte 91"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card91-front.png")}
                    alt="Face carte 91"
                  />
                </div>
              </div>
              {isFlipped91 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 91]); 
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard13 && !minimizedCards.includes(13) && (
            <div
              className={`card ${isFlipped13 ? "revealed" : ""}`}
              onClick={
                !isFlipped13
                  ? () =>
                      handleSafeCardClick("card13", () => setIsFlipped13(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card13-back.png")}
                    alt="Dos carte 13"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card13-front.png")}
                    alt="Face carte 13"
                  />
                  <div className="hotspot hotspot-info">
                    <span className="tooltip">
                      Vous avez besoin de la 78 pour résoudre cette énigme
                    </span>
                  </div>
                  {isFlipped13 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHintModal("card13");
                      }}
                    >
                      💡
                    </button>
                  )}
                  {isFlipped13 && (
                    <>
                      {/* ===== 6 ===== */}
                      <div
                        className={`hotspot hotspot-6 ${!hasCard78 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard78) return;
                          triggerMalusCard("6", setShowCard6, setIsFlipped6);
                        }}
                      >
                        {!hasCard78 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 78
                          </span>
                        )}
                      </div>

                      {/* ===== 7 ===== */}
                      <div
                        className={`hotspot hotspot-7 ${!hasCard78 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard78) return;
                          triggerMalusCard("7", setShowCard7, setIsFlipped7);
                        }}
                      >
                        {!hasCard78 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 78
                          </span>
                        )}
                      </div>

                      {/* ===== 8 ===== */}
                      <div
                        className={`hotspot hotspot-8 ${!hasCard78 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard78) return;
                          triggerMalusCard("8", setShowCard8, setIsFlipped8);
                        }}
                      >
                        {!hasCard78 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 78
                          </span>
                        )}
                      </div>

                      {/* ===== 90 ===== */}
                      <div
                        className={`hotspot hotspot-90 ${!hasCard78 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard78) return;
                          triggerMalusCard("90", setShowCard90, setIsFlipped90);
                        }}
                      >
                        {!hasCard78 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 78
                          </span>
                        )}
                      </div>

                      {/* ===== 11 ===== */}
                      <div
                        className={`hotspot hotspot-11 ${!hasCard78 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!hasCard78) return;
                          handleSafeCardClick("reveal-11", () =>
                            setShowCard11(true),
                          );
                        }}
                      >
                        {!hasCard78 && (
                          <span className="tooltip">
                            Cette énigme nécessite la carte 78
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {isFlipped13 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 13]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {/* CARTE 6 */}
          {showCard6 && !minimizedCards.includes(6) && (
            <div
              className={`card ${isFlipped6 ? "revealed" : ""}`}
              onClick={
                !isFlipped6
                  ? () =>
                      handleSafeCardClick("card6", () => setIsFlipped6(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card6-back.png")} alt="Dos carte 6" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card6-front.png")}
                    alt="Face carte 6"
                  />
                </div>
              </div>
              {isFlipped6 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 6]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 7 */}
          {showCard7 && !minimizedCards.includes(7) && (
            <div
              className={`card ${isFlipped7 ? "revealed" : ""}`}
              onClick={
                !isFlipped7
                  ? () =>
                      handleSafeCardClick("card7", () => setIsFlipped7(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card7-back.png")} alt="Dos carte 7" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card7-front.png")}
                    alt="Face carte 7"
                  />
                </div>
              </div>
              {isFlipped7 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 7]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 8 */}
          {showCard8 && !minimizedCards.includes(8) && (
            <div
              className={`card ${isFlipped8 ? "revealed" : ""}`}
              onClick={
                !isFlipped8
                  ? () =>
                      handleSafeCardClick("card8", () => setIsFlipped8(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card8-back.png")} alt="Dos carte 8" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card8-front.png")}
                    alt="Face carte 8"
                  />
                </div>
              </div>
              {isFlipped8 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 8]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 90 */}
          {showCard90 && !minimizedCards.includes(90) && (
            <div
              className={`card ${isFlipped90 ? "revealed" : ""}`}
              onClick={
                !isFlipped90
                  ? () =>
                      handleSafeCardClick("card90", () => setIsFlipped90(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card90-back.png")}
                    alt="Dos carte 90"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card90-front.png")}
                    alt="Face carte 90"
                  />
                </div>
              </div>
              {isFlipped90 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 90]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 11 -  */}

          {showCard11 && !minimizedCards.includes(11) && (
            <div
              className={`card ${isFlipped11 ? "revealed" : ""}`}
              onClick={
                !isFlipped11
                  ? () => handleSafeCardClick("card11", handleFlip11)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card11-back.png")}
                    alt="Dos carte 11"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card11-front.png")}
                    alt="Face carte 11"
                  />

                  {/* INFO-BULLE CARTE 11 */}
                  <div className="hotspot hotspot-unused-11">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>

                  {isFlipped11 && (
                    <>
                      {/* HOTSPOT POUR LE 67 */}
                      <div
                        className="hotspot hotspot-67"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-67", () =>
                            setShowCard67(true),
                          );
                        }}
                      />

                      {/* HOTSPOT POUR LE POST-IT (ROTOR 2) */}
                      <div
                        className="hotspot hotspot-rotor11"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowRotor11Zoom(true);
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              {isFlipped11 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 11]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 67 */}
          {showCard67 && !minimizedCards.includes(67) && (
            <div
              className={`card ${isFlipped67 ? "revealed" : ""}`}
              onClick={
                !isFlipped67
                  ? () =>
                      handleSafeCardClick("card67", () => setIsFlipped67(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card67-back.png")}
                    alt="Dos carte 67"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card67-front.png")}
                    alt="Face carte 67"
                  />
                  {/* INFO-BULLE */}
                  <div className="hotspot hotspot-info">
                    <span className="tooltip">
                      Vous avez besoin de la 62 pour résoudre cette énigme
                    </span>
                  </div>
                </div>
              </div>
              {isFlipped67 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 67]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard56 && !minimizedCards.includes(56) && (
            <div
              className={`card ${isFlipped56 ? "revealed" : ""}`}
              onClick={
                !isFlipped56
                  ? () =>
                      handleSafeCardClick("card56", () => setIsFlipped56(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card56-back.png")}
                    alt="Dos carte 56"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card56-front.png")}
                    alt="Face carte 56"
                  />
                  <div className="hotspot hotspot-info">
                    <span className="tooltip">
                      Vous avez besoin de la 74 pour résoudre cette énigme
                    </span>
                  </div>
                </div>
              </div>
              {isFlipped56 && (
                <button
                  className="btn-hint-light"
                  onClick={(e) => {
                    e.stopPropagation();
                    openHintModal("card56");
                  }}
                >
                  💡
                </button>
              )}
              {isFlipped56 && (
                <>
                  <div
                    className={`hotspot hotspot-61 ${lock56.locked ? "locked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (lock56.locked) return;
                      triggerMalusCard("61", setShowCard61, setIsFlipped61);
                    }}
                  >
                    {lock56.locked && (
                      <span className="tooltip">{lock56.message}</span>
                    )}
                  </div>
                  <div
                    className={`hotspot hotspot-62 ${lock56.locked ? "locked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (lock56.locked) return;
                      handleSafeCardClick("reveal-62", () =>
                        setShowCard62(true),
                      );
                    }}
                  >
                    {lock56.locked && (
                      <span className="tooltip">{lock56.message}</span>
                    )}
                  </div>
                  <div
                    className={`hotspot hotspot-63 ${lock56.locked ? "locked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (lock56.locked) return;
                      triggerMalusCard("63", setShowCard63, setIsFlipped63);
                    }}
                  >
                    {lock56.locked && (
                      <span className="tooltip">{lock56.message}</span>
                    )}
                  </div>
                  <div
                    className={`hotspot hotspot-64 ${lock56.locked ? "locked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (lock56.locked) return;
                      triggerMalusCard("64", setShowCard64, setIsFlipped64);
                    }}
                  >
                    {lock56.locked && (
                      <span className="tooltip">{lock56.message}</span>
                    )}
                  </div>
                </>
              )}
              {isFlipped56 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 56]); 
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard78 && !minimizedCards.includes(78) && (
            <div
              className={`card ${isFlipped78 ? "revealed" : ""}`}
              onClick={
                !isFlipped78
                  ? () =>
                      handleSafeCardClick("card78", () => setIsFlipped78(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card78-back.png")}
                    alt="Dos carte 78"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card78-front.png")}
                    alt="Face carte 78"
                  />
                </div>
              </div>
              {isFlipped78 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 78]); // ← ID de la carte
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showRotorZoom && (
            <div
              className="overlay-postit"
              onClick={() => setShowRotorZoom(false)}
            >
              <div
                className="zoom-container"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="close-btn"
                  onClick={() => setShowRotorZoom(false)}
                >
                  ×
                </button>
                <img
                  src={getCardImage("card-rotor3.png")}
                  alt="Rotor en grand"
                  className="zoomed-image"
                />
              </div>
            </div>
          )}

          {/* ===== CARTE 45 ===== */}
          {showCard45 && !minimizedCards.includes(45) && (
            <div
              className={`card ${isFlipped45 ? "revealed" : ""}`}
              onClick={
                !isFlipped45
                  ? () =>
                      handleSafeCardClick("card45", () => setIsFlipped45(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card45-back.png")} alt="Dos 45" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card45-front.png")} alt="Face 45" />

                  {isFlipped45 && (
                    <>
                      {/* Hotspot pour carte 18 (nombre en haut à gauche) */}
                      <div
                        className="hotspot hotspot-45-18"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-18", () =>
                            setShowCard18(true),
                          );
                        }}
                      />

                      {/* Hotspot pour carte 9 (médaillon) */}
                      <div
                        className="hotspot hotspot-45-9"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-9", () =>
                            setShowCard9(true),
                          );
                        }}
                      />

                      {/* Hotspot pour carte 17 (baleine) */}
                      <div
                        className="hotspot hotspot-45-17"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-17", () =>
                            setShowCard17(true),
                          );
                        }}
                      />

                      {/* Hotspot pour carte 91 (lampe - déjà existant) */}
                      <div
                        className="hotspot hotspot-91"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-91", () =>
                            setShowCard91(true),
                          );
                        }}
                      />

                      {/* Hotspot pour carte 71 (déjà existant) */}
                      <div
                        className="hotspot hotspot-71"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSafeCardClick("reveal-71", () =>
                            setShowCard71(true),
                          );
                        }}
                      />

                      {/* Hotspot pour rotor 3 (déjà existant) */}
                      <div
                        className="hotspot hotspot-rotor3"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowRotorZoom(true);
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
              {isFlipped45 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 45]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 18 ===== */}
          {showCard18 && !minimizedCards.includes(18) && (
            <div
              className={`card ${isFlipped18 ? "revealed" : ""}`}
              onClick={
                !isFlipped18
                  ? () =>
                      handleSafeCardClick("card18", () => setIsFlipped18(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card18-back.png")} alt=" Dos 18" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card18-front.png")} alt=" Face 18" />
                </div>
              </div>
              {isFlipped18 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 18]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {showCard59 && !minimizedCards.includes(59) && (
            <div className="card card-static">
              <div className="card-inner card-inner-static">
                <img
                  src={getCardImage("card59-front.png")}
                  alt="Carte 59"
                  className="card-static-img"
                />

                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 59]);
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {/* ===== 71 ===== */}
          {showCard71 && !minimizedCards.includes(71) && (
            <div
              className={`card ${isFlipped71 ? "revealed" : ""}`}
              onClick={() =>
                handleSafeCardClick("card71", () => setIsFlipped71(true))
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card71-back.png")}
                    alt="Dos carte 71"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card71-front.png")}
                    alt="Face carte 71"
                  />
                </div>
              </div>
              {isFlipped71 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 71]); // ← ID de la carte
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {showCard61 && !minimizedCards.includes(61) && (
            <div
              className={`card ${isFlipped61 ? "revealed" : ""}`}
              onClick={
                !isFlipped61
                  ? () =>
                      handleSafeCardClick("card61", () => setIsFlipped61(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card61-back.png")}
                    alt="Dos carte 61"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card61-front.png")}
                    alt="Face carte 61"
                  />
                </div>
              </div>
              {isFlipped61 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 61]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {showCard62 && !minimizedCards.includes(62) && (
            <div
              className={`card ${isFlipped62 ? "revealed" : ""}`}
              onClick={
                !isFlipped62
                  ? () => handleSafeCardClick("card62", handleFlip62)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card62-back.png")}
                    alt="Dos carte 62"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card62-front.png")}
                    alt="Face carte 62"
                  />
                  {/* INFO-BULLE suppression carte */}
                  <div className="hotspot hotspot-unused-62">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>
                </div>
              </div>
              {isFlipped62 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 62]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard63 && !minimizedCards.includes(63) && (
            <div
              className={`card ${isFlipped63 ? "revealed" : ""}`}
              onClick={
                !isFlipped63
                  ? () =>
                      handleSafeCardClick("card63", () => setIsFlipped63(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card63-back.png")}
                    alt="Dos carte 63"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card63-front.png")}
                    alt="Face carte 63"
                  />
                </div>
              </div>
              {isFlipped63 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 63]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {showCard64 && !minimizedCards.includes(64) && (
            <div
              className={`card ${isFlipped64 ? "revealed" : ""}`}
              onClick={
                !isFlipped64
                  ? () =>
                      handleSafeCardClick("card64", () => setIsFlipped64(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card64-back.png")}
                    alt="Dos carte 64"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card64-front.png")}
                    alt="Face carte 64"
                  />
                </div>
              </div>
              {isFlipped64 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 64]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {showCard74 && !minimizedCards.includes(74) && (
            <div
              className={`card ${isFlipped74 ? "revealed" : ""}`}
              onClick={
                !isFlipped74
                  ? () =>
                      handleSafeCardClick("card74", () => setIsFlipped74(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card74-back.png")}
                    alt="Dos carte 74"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card74-front.png")}
                    alt="Face carte 74"
                  />
                  <div className="hotspot hotspot-info">
                    <span className="tooltip">
                      Vous avez besoin de la 71 pour résoudre cette énigme
                    </span>
                  </div>
                </div>
              </div>
              {isFlipped74 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 74]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard31 && !minimizedCards.includes(31) && (
            <div
              className={`card ${isFlipped31 ? "revealed" : ""}`}
              onClick={
                !isFlipped31
                  ? () =>
                      handleSafeCardClick("card31", () => setIsFlipped31(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card31-back.png")}
                    alt="Dos carte 31"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card31-front.png")}
                    alt="Face carte 31"
                  />
                  <div className="hotspot hotspot-info">
                    <span className="tooltip">
                      Vous avez besoin de la 67 pour résoudre cette énigme
                    </span>
                  </div>
                  {isFlipped31 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHintModal("card31");
                      }}
                    >
                      💡
                    </button>
                  )}
                  {/* HOTSPOTS 2 / 3 / 4 / 5 */}
                  {isFlipped31 && (
                    <>
                      <div
                        className={`hotspot hotspot-31-2 ${lock31.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock31.locked) return;
                          triggerMalusCard("2", setShowCard2, setIsFlipped2);
                        }}
                      >
                        {lock31.locked && (
                          <span className="tooltip">{lock31.message}</span>
                        )}
                      </div>
                      <div
                        className={`hotspot hotspot-31-3 ${lock31.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock31.locked) return;
                          triggerMalusCard("3", setShowCard3, setIsFlipped3);
                        }}
                      >
                        {lock31.locked && (
                          <span className="tooltip">{lock31.message}</span>
                        )}
                      </div>
                      <div
                        className={`hotspot hotspot-31-4 ${lock31.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock31.locked) return;
                          handleSafeCardClick("reveal-4", () =>
                            setShowCard4(true),
                          );
                        }}
                      >
                        {lock31.locked && (
                          <span className="tooltip">{lock31.message}</span>
                        )}
                      </div>
                      <div
                        className={`hotspot hotspot-31-5 ${lock31.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock31.locked) return;
                          triggerMalusCard("5", setShowCard5, setIsFlipped5);
                        }}
                      >
                        {lock31.locked && (
                          <span className="tooltip">{lock31.message}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {isFlipped31 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 31]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard21 && !minimizedCards.includes(21) && (
            <div
              className={`card ${isFlipped21 ? "revealed" : ""}`}
              onClick={
                !isFlipped21
                  ? () =>
                      handleSafeCardClick("card21", () => setIsFlipped21(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card21-back.png")}
                    alt="Dos carte 21"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card21-front.png")}
                    alt="Face carte 21"
                  />

                  {/* HOTSPOT POUR LE POST-IT (ROTOR 1) */}
                  {isFlipped21 && (
                    <div
                      className="hotspot hotspot-rotor21"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowRotor21Zoom(true);
                      }}
                    />
                  )}
                </div>
              </div>
              {isFlipped21 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 21]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ZOOM ROTOR CARTE 21 */}
          {showRotor21Zoom && (
            <div
              className="overlay-postit"
              onClick={() => setShowRotor21Zoom(false)}
            >
              <div
                className="zoom-container"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="close-btn"
                  onClick={() => setShowRotor21Zoom(false)}
                >
                  ×
                </button>
                <img
                  src={getCardImage("RotorCarte21.png")}
                  alt="Rotor carte 21 en grand"
                  className="zoomed-image"
                />
              </div>
            </div>
          )}

          {/* ZOOM ROTOR CARTE 11 */}
          {showRotor11Zoom && (
            <div
              className="overlay-postit"
              onClick={() => setShowRotor11Zoom(false)}
            >
              <div
                className="zoom-container"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="close-btn"
                  onClick={() => setShowRotor11Zoom(false)}
                >
                  ×
                </button>
                <img
                  src={getCardImage("RotorCarte11.png")}
                  alt="Rotor carte 11 en grand"
                  className="zoomed-image"
                />
              </div>
            </div>
          )}

          {showCard14 && !minimizedCards.includes(14) && (
            <div
              className={`card ${isFlipped14 ? "revealed" : ""}`}
              onClick={
                !isFlipped14
                  ? () =>
                      handleSafeCardClick("card14", () => setIsFlipped14(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card14-back.png")}
                    alt="Dos carte 14"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card14-front.png")}
                    alt="Face carte 14"
                  />
                </div>
              </div>
              {isFlipped14 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 14]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard75 && !minimizedCards.includes(75) && (
            <div
              className={`card ${isFlipped75 ? "revealed" : ""}`}
              onClick={
                !isFlipped75
                  ? () =>
                      handleSafeCardClick("card75", () => setIsFlipped75(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card75-back.png")}
                    alt="Dos carte 75"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card75-front.png")}
                    alt="Face carte 75"
                  />
                </div>
              </div>
              {isFlipped75 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 75]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard2 && !minimizedCards.includes(2) && (
            <div
              className={`card ${isFlipped2 ? "revealed" : ""}`}
              onClick={
                !isFlipped2
                  ? () =>
                      handleSafeCardClick("card2", () => setIsFlipped2(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card2-back.png")} alt="Dos carte 2" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card2-front.png")}
                    alt="Face carte 2"
                  />
                </div>
              </div>
              {isFlipped2 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 2]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard3 && !minimizedCards.includes(3) && (
            <div
              className={`card ${isFlipped3 ? "revealed" : ""}`}
              onClick={
                !isFlipped3
                  ? () =>
                      handleSafeCardClick("card3", () => setIsFlipped3(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card3-back.png")} alt="Dos carte 3" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card3-front.png")}
                    alt="Face carte 3"
                  />
                </div>
              </div>
              {isFlipped3 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 3]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {showCard4 && !minimizedCards.includes(4) && (
            <div
              className={`card ${isFlipped4 ? "revealed" : ""}`}
              onClick={
                !isFlipped4
                  ? () =>
                      handleSafeCardClick("card4", () => setIsFlipped4(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card4-back.png")} alt="Dos carte 4" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card4-front.png")}
                    alt="Face carte 4"
                  />

                  {/* HOTSPOT POUR LE 50 */}
                  {isFlipped4 && (
                    <div
                      className="hotspot hotspot-4-50"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSafeCardClick("reveal-50", () =>
                          setShowCard50(true),
                        );
                      }}
                    />
                  )}
                </div>
              </div>
              {isFlipped4 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 4]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 50 */}

          {showCard50 && !minimizedCards.includes(50) && (
            <div
              className={`card ${isFlipped50 ? "revealed" : ""}`}
              onClick={
                !isFlipped50
                  ? () => handleSafeCardClick("card50", handleFlip50)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card50-back.png")}
                    alt="Dos carte 50"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card50-front.png")}
                    alt="Face carte 50"
                  />
                  {/* INFO-BULLE carte nécessités */}
                  <div className="hotspot hotspot-need-50">
                    <span className="tooltip">
                      Vous avez besoin de ces cartes pour résoudre l'énigme
                    </span>
                  </div>
                  {/* INFO-BULLE suppression carte */}
                  <div className="hotspot hotspot-unused-50">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>
                  {isFlipped50 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHintModal("card50");
                      }}
                    >
                      💡
                    </button>
                  )}
                  {isFlipped50 && (
                    <>
                      {/* HOTSPOT POUR LE 88 */}
                      <div
                        className={`hotspot hotspot-50-88 ${lock50.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock50.locked) return;
                          handleSafeCardClick("reveal-88", () =>
                            setShowCard88(true),
                          );
                        }}
                      >
                        {lock50.locked && (
                          <span className="tooltip">{lock50.message}</span>
                        )}
                      </div>
                      {/* HOTSPOT POUR LE 85 */}
                      <div
                        className={`hotspot hotspot-50-85 ${lock50.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock50.locked) return;
                          triggerMalusCard("85", setShowCard85, setIsFlipped85);
                        }}
                      >
                        {lock50.locked && (
                          <span className="tooltip">{lock50.message}</span>
                        )}
                      </div>
                      {/* HOTSPOT POUR LE 84 */}
                      <div
                        className={`hotspot hotspot-50-84 ${lock50.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock50.locked) return;
                          triggerMalusCard("84", setShowCard84, setIsFlipped84);
                        }}
                      >
                        {lock50.locked && (
                          <span className="tooltip">{lock50.message}</span>
                        )}
                      </div>
                      {/* HOTSPOT POUR LE 44 */}
                      <div
                        className={`hotspot hotspot-50-44 ${lock50.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock50.locked) return;
                          triggerMalusCard("44", setShowCard44, setIsFlipped44);
                        }}
                      >
                        {lock50.locked && (
                          <span className="tooltip">{lock50.message}</span>
                        )}
                      </div>
                    </>
                  )}
                  {isFlipped50 && (
                    <button
                      className="btn-morse-help"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowMorseHelp(true);
                      }}
                      title="Ouvrir le clavier Morse"
                      style={{
                        position: "absolute",
                        top: "60px",
                        right: "10px",
                        background: "rgba(0,0,0,0.8)",
                        border: "2px solid #fff",
                        borderRadius: "50%",
                        width: "40px",
                        height: "40px",
                        cursor: "pointer",
                        fontSize: "20px",
                        zIndex: 999,
                        color: "white",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      ⌨️
                    </button>
                  )}
                </div>
              </div>
              {isFlipped50 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 50]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 88 */}
          {showCard88 && !minimizedCards.includes(88) && (
            <div
              className={`card ${isFlipped88 ? "revealed" : ""}`}
              onClick={
                !isFlipped88
                  ? () => handleSafeCardClick("card88", handleFlip88)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card88-back.png")}
                    alt="Dos carte 88"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card88-front.png")}
                    alt="Face carte 88"
                  />
                  {/* INFO-BULLE carte nécessités */}
                  <div className="hotspot hotspot-need-88">
                    <span className="tooltip">
                      Vous avez besoin de ces cartes pour résoudre l'énigme
                    </span>
                  </div>
                  {/* INFO-BULLE suppression carte */}
                  <div className="hotspot hotspot-unused-88">
                    <span className="tooltip">
                      Vous n'avez plus besoin de ces cartes
                    </span>
                  </div>
                  {isFlipped88 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHintModal("card88");
                      }}
                    >
                      💡
                    </button>
                  )}
                  {isFlipped88 && (
                    <>
                      {/* HOTSPOT POUR LE 55 */}
                      {/*
                <div
                  className={`hotspot hotspot-88-55 ${lock88.locked ? "locked" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (lock88.locked) return;
                    handleSafeCardClick('reveal-55', () => setShowCard55(true));
                  }}
                >
                  {lock88.locked && (
                    <span className="tooltip">
                      {lock88.message}
                    </span>
                  )}
                </div> 
                */}

                      {/* HOTSPOT POUR LE 96 */}
                      <div
                        className={`hotspot hotspot-88-96 ${lock88.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock88.locked) return;
                          handleSafeCardClick("reveal-96", () =>
                            setShowCard96(true),
                          );
                        }}
                      >
                        {lock88.locked && (
                          <span className="tooltip">{lock88.message}</span>
                        )}
                      </div>

                      {/* HOTSPOT POUR LE 93 */}
                      <div
                        className={`hotspot hotspot-88-93 ${lock88.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock88.locked) return;
                          triggerMalusCard("93", setShowCard93, setIsFlipped93);
                        }}
                      >
                        {lock88.locked && (
                          <span className="tooltip">{lock88.message}</span>
                        )}
                      </div>
                      {/* HOTSPOT POUR LE 94 */}
                      <div
                        className={`hotspot hotspot-88-94 ${lock88.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock88.locked) return;
                          triggerMalusCard("94", setShowCard94, setIsFlipped94);
                        }}
                      >
                        {lock88.locked && (
                          <span className="tooltip">{lock88.message}</span>
                        )}
                      </div>
                      {/* HOTSPOT POUR LE 95 */}
                      <div
                        className={`hotspot hotspot-88-95 ${lock88.locked ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (lock88.locked) return;
                          triggerMalusCard("95", setShowCard95, setIsFlipped95);
                        }}
                      >
                        {lock88.locked && (
                          <span className="tooltip">{lock88.message}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {isFlipped88 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 88]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 85 */}
          {showCard85 && !minimizedCards.includes(85) && (
            <div
              className={`card ${isFlipped85 ? "revealed" : ""}`}
              onClick={
                !isFlipped85
                  ? () =>
                      handleSafeCardClick("card85", () => setIsFlipped85(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card85-back.png")}
                    alt="Dos carte 85"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card85-front.png")}
                    alt="Face carte 85"
                  />
                </div>
              </div>
              {isFlipped85 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 85]);
                    triggerMalusCard("85", setShowCard85, setIsFlipped85);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 84 */}
          {showCard84 && !minimizedCards.includes(84) && (
            <div
              className={`card ${isFlipped84 ? "revealed" : ""}`}
              onClick={
                !isFlipped84
                  ? () =>
                      handleSafeCardClick("card84", () => setIsFlipped84(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card84-back.png")}
                    alt="Dos carte 84"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card84-front.png")}
                    alt="Face carte 84"
                  />
                </div>
              </div>
              {isFlipped84 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 84]);
                    triggerMalusCard("84", setShowCard84, setIsFlipped84);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 44 */}
          {showCard44 && !minimizedCards.includes(44) && (
            <div
              className={`card ${isFlipped44 ? "revealed" : ""}`}
              onClick={
                !isFlipped44
                  ? () =>
                      handleSafeCardClick("card44", () => setIsFlipped44(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card44-back.png")}
                    alt="Dos carte 44"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card44-front.png")}
                    alt="Face carte 44"
                  />
                </div>
              </div>
              {isFlipped44 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 44]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 96 ===== */}
          {showCard96 && !minimizedCards.includes(96) && (
            <div
              className={`card ${isFlipped96 ? "revealed" : ""}`}
              onClick={
                !isFlipped96
                  ? () =>
                      handleSafeCardClick("card96", handleFlip96)
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card96-back.png")} alt="Dos 96" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card96-front.png")} alt="Face 96" />
                  {/* INFO-BULLE CARTE 96 */}
                  <div className="hotspot hotspot-unused-96">
                    <span className="tooltip">
                      Vous n'avez plus besoin de cette carte
                    </span>
                  </div>
                  {isFlipped96 && (
                    <button
                      className="btn-hint-light"
                      onClick={(e) => {
                        e.stopPropagation();
                        openHintModal("card96");
                      }}
                    >
                      💡
                    </button>
                  )}

                  {/* Indicateur visuel général (optionnel, comme sur la 26) */}
                  <div className="hotspot hotspot-need-9">
                    <span className="tooltip">
                      Vous avez besoin de la 9 pour résoudre cette énigme
                    </span>
                  </div>

                  {isFlipped96 && (
                    <>
                      {/* Hotspot pour choix 39 - SACRE VIGENERE (BONNE RÉPONSE) */}
                      <div
                        className={`hotspot hotspot-96-39 ${!isFlipped9 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isFlipped9) return; // Bloque si pas de carte 9
                          triggerMalusCard("39", setShowCard39, setIsFlipped39);
                        }}
                      >
                         {!isFlipped9 && (
                          <span className="tooltip">Cette énigme nécessite la carte 9</span>
                        )}
                      </div>

                      {/* Hotspot pour choix 42 - AUCUN CHIFFREMENT (MALUS) */}
                      <div
                        className={`hotspot hotspot-96-42 ${!isFlipped9 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isFlipped9) return; // Bloque si pas de carte 9
                          triggerMalusCard("42", setShowCard42, setIsFlipped42);
                        }}
                      >
                        {!isFlipped9 && (
                          <span className="tooltip">Cette énigme nécessite la carte 9</span>
                        )}
                      </div>

                      {/* Hotspot pour choix 97 - POLY ALPHABETIQUE (BONNE RÉPONSE) */}
                      <div
                        className={`hotspot hotspot-96-97 ${!isFlipped9 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isFlipped9) return; // Bloque si pas de carte 9
                          handleSafeCardClick("reveal-97", () =>
                            setShowCard97(true),
                          );
                        }}
                      >
                        {!isFlipped9 && (
                          <span className="tooltip">Cette énigme nécessite la carte 9</span>
                        )}
                      </div>

                      {/* Hotspot pour choix 43 - VOICI DU CODE CESAR (MALUS) */}
                      <div
                         className={`hotspot hotspot-96-43 ${!isFlipped9 ? "locked" : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isFlipped9) return; // Bloque si pas de carte 9
                          triggerMalusCard("43", setShowCard43, setIsFlipped43);
                        }}
                      >
                        {!isFlipped9 && (
                          <span className="tooltip">Cette énigme nécessite la carte 9</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              {isFlipped96 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 96]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 93 */}
          {showCard93 && !minimizedCards.includes(93) && (
            <div
              className={`card ${isFlipped93 ? "revealed" : ""}`}
              onClick={
                !isFlipped93
                  ? () =>
                      handleSafeCardClick("card93", () => setIsFlipped93(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card93-back.png")}
                    alt="Dos carte 93"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card93-front.png")}
                    alt="Face carte 93"
                  />
                </div>
              </div>
              {isFlipped93 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 93]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* ===== CARTE 22 ===== */}
          {showCard22 && !minimizedCards.includes(22) && (
            <div
              className={`card ${isFlipped22 ? "revealed" : ""}`}
              onClick={!isFlipped22 ? () => handleSafeCardClick('card22', () => setIsFlipped22(true)) : undefined}
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card22-back.png")} alt="Dos 22" />
                </div>
                <div className="card-face front">
                  <img src={getCardImage("card22-front.png")} alt="Face 22" />
                </div>
              </div>
              {isFlipped22 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 22]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}


          {/* CARTE 94 */}
          {showCard94 && !minimizedCards.includes(94) && (
            <div
              className={`card ${isFlipped94 ? "revealed" : ""}`}
              onClick={
                !isFlipped94
                  ? () =>
                      handleSafeCardClick("card94", () => setIsFlipped94(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card94-back.png")}
                    alt="Dos carte 94"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card94-front.png")}
                    alt="Face carte 94"
                  />
                </div>
              </div>
              {isFlipped94 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 94]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* CARTE 95 */}
          {showCard95 && !minimizedCards.includes(95) && (
            <div
              className={`card ${isFlipped95 ? "revealed" : ""}`}
              onClick={
                !isFlipped95
                  ? () =>
                      handleSafeCardClick("card95", () => setIsFlipped95(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img
                    src={getCardImage("card95-back.png")}
                    alt="Dos carte 95"
                  />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card95-front.png")}
                    alt="Face carte 95"
                  />
                </div>
              </div>
              {isFlipped95 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 95]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          {/* MODALE DES INDICES */}
          {activeHintCard && (
            <div
              className="hint-modal-overlay"
              onClick={() => setActiveHintCard(null)}
            >
              <div
                className="hint-modal-content"
                onClick={(e) => e.stopPropagation()}
              >
                <h2 className="hint-title">
                  {HINTS_DATA[activeHintCard].title}
                </h2>
                <div className="hint-steps">
                  {Array.from({ length: hintState[activeHintCard] }).map(
                    (_, i) => (
                      <p key={i} className="hint-text fade-in">
                        💡 {HINTS_DATA[activeHintCard].steps[i]}
                      </p>
                    ),
                  )}
                </div>
                <div className="hint-actions">
                  {hintState[activeHintCard] < 3 ? (
                    <button onClick={nextHint} className="btn-next-hint">
                      {currentLang === "fr" ? "Indice suivant" : "Next hint"}
                    </button>
                  ) : (
                    <button
                      onClick={skipWithPenalty}
                      className="btn-skip-puzzle"
                    >
                      {currentLang === "fr"
                        ? "Révéler la solution (-5 min)"
                        : "Reveal solution (-5 min)"}
                    </button>
                  )}
                  <button onClick={() => setActiveHintCard(null)}>
                    {currentLang === "fr" ? "Fermer" : "Close"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {showCard5 && !minimizedCards.includes(5) && (
            <div
              className={`card ${isFlipped5 ? "revealed" : ""}`}
              onClick={
                !isFlipped5
                  ? () =>
                      handleSafeCardClick("card5", () => setIsFlipped5(true))
                  : undefined
              }
            >
              <div className="card-inner">
                <div className="card-face back">
                  <img src={getCardImage("card5-back.png")} alt="Dos carte 5" />
                </div>
                <div className="card-face front">
                  <img
                    src={getCardImage("card5-front.png")}
                    alt="Face carte 5"
                  />
                </div>
              </div>
              {isFlipped5 && (
                <button
                  className="minimize-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMinimizedCards((prev) => [...prev, 5]);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
        </div>

        <div className="minimized-zone">
          {minimizedCards.map((id) => (
            <div
              className="mini-card"
              key={id}
              onClick={() =>
                setMinimizedCards((prev) => prev.filter((c) => c !== id))
              }
            >
              <img src={getCardImage(`card${id}-front.png`)} alt="" />
              <div className="mini-card-id">{getCardDisplayId(id)}</div>
              {/* "+" au centre au survol */}
              <div className="mini-card-plus">+</div>
            </div>
          ))}
        </div>
      </div>
      {showGameOverModal && (
        <div className="game-over-overlay">
          <div className="game-over-content">
            <p>
              {t.gameOver.line1} <br />
              {t.gameOver.line2}
            </p>
          </div>
        </div>
      )}
      {showPhone && (
        <PhoneModal
          onClose={() => setShowPhone(false)}
          onVerify={handlePhoneVerify}
          getCardImage={getCardImage}
          isMuted={isMuted}
        />
      )}
      {showMorseHelp && (
        <ClavierMorse
          onClose={() => setShowMorseHelp(false)}
          onSuccess={handleMorseSuccess}
        />
      )}
    </div>
  );
}
const HINTS_DATA = {
  card26: {
    title: "Accès au bureau",
    steps: [
      "Le nom du professeur est lié à l'astre de la nuit (carte 23).", //
      "Chaque lettre du nom trouvé doit être tapée sur le vieux téléphone.", //
      "Pour chaque lettre, appuyez sur la touche correspondante autant de fois que sa position (ex: pour 'C', appuyez 3 fois sur le '2').", //
    ],
    solve: (s) => {
      s.setShowCard37(true);
      s.setIsFlipped1(true);
      s.setIsFlipped26(true);
    },
  },
  card13: {
    title: "Tiroir Braille",
    steps: [
      "Les points sur le tiroir sont une écriture tactile.", //
      "Cherchez dans la bibliothèque une table de correspondance (carte 78).", //
      "Traduisez les 4 caractères un par un pour former un code à 4 chiffres.", //
    ],
    solve: (s) => {
      s.handleFlip11();
      s.setIsFlipped13(true);
    },
  },
  card56: {
    title: "Cadenas de César",
    steps: [
      "Un empereur romain a laissé un message crypté sur un post-it (74).", //
      "Utilisez la règle de décalage trouvée dans l'armoire (71).", //
      "Décalez chaque lettre du message vers l'arrière dans l'alphabet pour trouver le mot de passe.", //
    ],
    solve: (s) => {
      s.setShowCard62(true);
      s.setIsFlipped56(true);
    },
  },
  card31: {
    title: "Le livre Océan",
    steps: [
      "Les symboles UV sur le mur (67) sont la clé pour ouvrir le livre.", //
      "Convertissez ces symboles en chiffres grâce à la table (62).", //
      "Le résultat vous indique une page précise du livre 'Océan Sauvage'.", //
    ],
    solve: (s) => {
      s.setIsFlipped31(true);
    },
  },
  card50: {
    title: "Identifiant Machine",
    steps: [
      "Le mot surligné dans le livre doit être traduit en Morse (carte 75).", //
      "Une fois traduit, ne gardez que le rythme des signaux.", //
      "Comptez précisément le nombre de points présents entre chaque tiret pour obtenir une suite de chiffres.", //
    ],
    solve: (s) => {
      s.setShowCard88(true);
      s.setIsFlipped50(true);
    },
  },
  card88: {
    title: "Mot de passe Ordinateur",
    steps: [
      "Quatre animaux apparaissent sous la lampe UV. Notez leur ordre.", //
      "Chaque animal a une valeur cachée dans les livres de la bibliothèque (14).", //
      "Assemblez les nombres des animaux dans l'ordre de leur apparition pour créer le code final.", //
    ],
    solve: (s) => {
      s.setShowCard55(true);
      s.setIsFlipped88(true);
    },
  },
  card96: {
    title: "Énigme du Chiffrement",
    steps: [
      "Observez bien le texte crypté sur la carte. Il ne semble pas suivre un décalage simple.",
      "L'énigme mentionne un système où la clé change à chaque lettre (poly-alphabétique).",
      "Cherchez parmi les propositions le nom d'un célèbre diplomate français connu pour ce type de chiffre."
    ],
    solve: (s) => { 
      s.handleSafeCardClick('reveal-39', () => s.setShowCard39(true)); 
      s.handleSafeCardClick('reveal-97', () => s.setShowCard97(true));
      s.setIsFlipped96(true);
    }
  },
  card97: {
    title: "Décryptage du Code",
    steps: [
      "Les suites de chiffres en bas de la carte correspondent à des mots convertis.",
      "Utilisez le code A=65, B=66... (Code ASCII) pour traduire les nombres en lettres.",
      "Un seul de ces codes correspond à un mot de passe logique lié à la sécurité ou au système."
    ],
    solve: (s) => { 
      s.handleSafeCardClick('reveal-55', () => s.setShowCard55(true));
      s.setIsFlipped97(true);
      s.handleFlip97(); 
    }
  }
};

export default JeuCartes;
