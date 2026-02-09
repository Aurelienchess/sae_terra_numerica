import { Routes, Route } from "react-router-dom";
import PageAccueil from "./pages/PageAccueil";
import JeuCartes from "./pages/JeuCartes";
import Victoire from "./pages/Victoire";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<PageAccueil />} />
      <Route path="/jeu/:roomId" element={<JeuCartes />} />
      <Route path="/jeu" element={<JeuCartes />} />         
      <Route path="/victoire" element={<Victoire />} />
    </Routes>
  )
}

export default App;
