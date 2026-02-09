import React, { useState, useEffect } from "react";
import "../styles/ClavierMorse.css";
import morseSound from "../assets/audio/audio-clavier-morse.mp3";

const MORSE_CODE = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  0: "-----",
  1: ".----",
  2: "..---",
  3: "...--",
  4: "....-",
  5: ".....",
  6: "-....",
  7: "--...",
  8: "---..",
  9: "----.",
};

const ClavierMorse = ({ onClose, onSuccess }) => {
  const [input, setInput] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const audio = new Audio(morseSound);
    audio.loop = true;
    audio.volume = 0.5;

    const playPromise = audio.play();

    if (playPromise !== undefined) {
      playPromise.catch((error) => {
        console.log("Lecture audio bloquée :", error);
      });
    }
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, []);

  const handleKeyPress = (char) => {
    if (isSuccess) return;
    const newInput = (input + char).slice(-12);
    setInput(newInput);
  };

  const handleBackspace = () => {
    if (isSuccess) return;
    setInput(input.slice(0, -1));
  };

  useEffect(() => {
    if (input.toUpperCase().includes("PINNIPEDES")) {
      setIsSuccess(true);
      if (onSuccess) onSuccess();
    }
  }, [input, onSuccess]);

  return (
    <div className="morse-modal-overlay" onClick={onClose}>
      <div className="morse-modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="close-btn-morse" onClick={onClose}>
          ×
        </button>

        <h2>Clavier de Traduction Morse</h2>

        <div className={`morse-display ${isSuccess ? "success" : ""}`}>
          {isSuccess ? "CODE VALIDE !" : input || "Saisissez le code..."}
        </div>

        {isSuccess && (
          <div className="success-message fade-in">
            <p>Bravo ! Vous avez décodé le message.</p>
            <p>
              <strong>Fermez ce clavier et récupérez la carte 88.</strong>
            </p>
          </div>
        )}

        <div className="morse-keyboard">
          {Object.entries(MORSE_CODE).map(([char, code]) => (
            <button
              key={char}
              className="morse-key"
              onClick={() => handleKeyPress(char)}
              disabled={isSuccess}
            >
              <span className="morse-char">{char}</span>
              <span className="morse-code">{code}</span>
            </button>
          ))}

          <button className="morse-key delete-key" onClick={handleBackspace}>
            <span className="morse-char">⌫</span>
            <span className="morse-code">EFFACER</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClavierMorse;
