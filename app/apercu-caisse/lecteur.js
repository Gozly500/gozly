"use client";

// Le lecteur de code-barres se présente comme un clavier : il tape le code d'un trait, puis Entrée.
import { useEffect, useRef } from "react";

const PAUSE_MAX = 100; // ms entre deux touches ; une personne tape moins vite
const LONGUEUR_MIN = 4;

export function useLecteur(onScan, actif) {
  const suite = useRef(onScan);
  suite.current = onScan;

  useEffect(() => {
    if (!actif) return;
    let tampon = "", dernier = 0;
    function touche(e) {
      const maintenant = performance.now();
      if (maintenant - dernier > PAUSE_MAX) tampon = "";
      dernier = maintenant;
      if (e.key === "Enter") {
        if (tampon.length >= LONGUEUR_MIN) {
          // Sinon Entrée toucherait aussi le bouton qui a le focus.
          e.preventDefault();
          e.stopPropagation();
          suite.current(tampon);
        }
        tampon = "";
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) tampon += e.key;
    }
    window.addEventListener("keydown", touche, true);
    return () => window.removeEventListener("keydown", touche, true);
  }, [actif]);
}
