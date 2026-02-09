import React, { useState, useRef, useEffect } from "react";
import "../styles/PhoneModal.css";
import audioTelephone from "../assets/audio/audio-telephone.mp3"; 
const PhoneModal = ({ onClose, onVerify, getCardImage, isMuted }) => { 
  const [inputValue, setInputValue] = useState("");
  const [tempLetter, setTempLetter] = useState("");
  const [lastKey, setLastKey] = useState(null);
  const [clickCount, setClickCount] = useState(0);

  const timerRef = useRef(null);
  
  const audioRef = useRef(new Audio(audioTelephone));

  useEffect(() => {
    const audio = audioRef.current;
    
    if (!isMuted) {
      audio.play().catch((e) => console.log("Lecture audio bloquée :", e));
    }

    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [isMuted]);

  const keys = {
    1: ".,!",
    2: "ABC",
    3: "DEF",
    4: "GHI",
    5: "JKL",
    6: "MNO",
    7: "PQRS",
    8: "TUV",
    9: "WXYZ",
    0: " ",
  };

  const confirmLetter = () => {
    if (tempLetter) {
      setInputValue((prev) => prev + tempLetter);
      setTempLetter("");
      setLastKey(null);
      setClickCount(0);
    }
    if (timerRef.current) clearTimeout(timerRef.current);
  };

  const handleKeyClick = (num) => {
    const letters = keys[num];
    if (timerRef.current) clearTimeout(timerRef.current);

    if (lastKey === num) {
      const newCount = clickCount + 1;
      const letterIndex = (newCount - 1) % letters.length;
      setTempLetter(letters[letterIndex]);
      setClickCount(newCount);
    } else {
      if (tempLetter) setInputValue((prev) => prev + tempLetter);
      setTempLetter(letters[0]);
      setLastKey(num);
      setClickCount(1);
    }

    timerRef.current = setTimeout(() => {
      confirmLetter();
    }, 40000); 
  };

  const handleClear = () => {
    setInputValue("");
    setTempLetter("");
    setLastKey(null);
    setClickCount(0);
    if (timerRef.current) clearTimeout(timerRef.current);
  };

  const checkCode = () => {
    const finalResult = tempLetter ? inputValue + tempLetter : inputValue;
    onVerify(finalResult.trim().toUpperCase());
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
  const replaySound = () => {
    if (!isMuted) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    }
  };

  return (
    <div className="phone-overlay">
      <div className="phone-container">
        <div className="phone-hints">
          <div className="hint-numbers">
            <p>988667</p>
            <p>5338899</p>
            <p>555886633</p>
            <p>888444833</p>
          </div>
          <div className="hint-image" onClick={replaySound} style={{cursor: 'pointer'}} title="Rejouer le son">
            <img src={getCardImage("lune-telephone.png")} alt="Lune" />
          </div>
        </div>

        <div className="phone-screen">
          <div className="screen-text">
            {inputValue}
            <span className="cursor-letter">{tempLetter}</span>
            <span className="blinking-cursor">_</span>
          </div>
        </div>

        <div className="phone-keypad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button key={num} onClick={() => handleKeyClick(num)}>
              <span className="num">{num}</span>
              <span className="letters">{keys[num]}</span>
            </button>
          ))}
          <button className="btn-clear" onClick={handleClear}>
            C
          </button>
          <button key="0" onClick={() => handleKeyClick("0")}>
            <span className="num">0</span>
            <span className="letters">_</span>
          </button>
          <button className="btn-ok" onClick={checkCode}>
            OK
          </button>
        </div>
        <button className="phone-close" onClick={onClose}>
          Quitter
        </button>
      </div>
    </div>
  );
};

export default PhoneModal;