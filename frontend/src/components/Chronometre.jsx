import React from 'react'; 
const Chrono = ({ time }) => {
  /*
  const [temps, setTemps] = useState(3600);
  useEffect(() => {
    const timer = setInterval(() => {
      setTemps((prevTemps) => {
        if (prevTemps <= 0) {
          clearInterval(timer);
          return 0;
        }
        return prevTemps - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  */
  const formatTemps = (secondes) => {
    if (secondes === undefined) return "00:00"; 
    const minutes = Math.floor(secondes / 60);
    const restSecs = secondes % 60;
    return `${minutes < 10 ? '0' : ''}${minutes}:${restSecs < 10 ? '0' : ''}${restSecs}`;
  };

  return (
    <div className="chrono-badge">
      ⏱ {formatTemps(time)}
    </div>
  );
};

export default Chrono;