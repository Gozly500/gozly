"use client";

// La connexion de la caisse au compte Gozly. Prototype : rien n'est vérifié ni gardé, sauf le fait d'être connecté.
import { useState } from "react";
import { ClavierTexte } from "./paniers";

const CHAMPS = [["courriel", "Courriel"], ["passe", "Mot de passe"]];

export function Connexion({ onConnecte }) {
  const [valeurs, setValeurs] = useState({ courriel: "", passe: "" });
  const [champ, setChamp] = useState("courriel");
  const valide = /^\S+@\S+\.\S+$/.test(valeurs.courriel) && valeurs.passe;
  const nom = CHAMPS.find(([c]) => c === champ)[1];
  const suivant = () => (champ === "courriel" ? setChamp("passe") : valide && onConnecte());

  return (
    <div className="cs-connexion">
      <div className="cs-connexion-boite">
        <img src="/gozly-logo.svg" alt="Gozly" />
        {CHAMPS.map(([c, titre]) => (
          <button key={c} className={"cs-champ" + (champ === c ? " actif" : "")} onClick={() => setChamp(c)}>
            {valeurs[c] ? (c === "passe" ? "•".repeat(valeurs[c].length) : valeurs[c]) : <em>{titre}</em>}
          </button>
        ))}
        <ClavierTexte key={champ} label={nom} value={valeurs[champ]} longueur={80} onOk={suivant}
          onChange={(v) => setValeurs((x) => ({ ...x, [champ]: v }))} />
        <button className="cs-gros" disabled={!valide} onClick={onConnecte}>Se connecter</button>
      </div>
    </div>
  );
}
