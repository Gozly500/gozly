"use client";

// Le NIP d'un employé (le même que dans l'app employé de Gozly, une fois la caisse branchée).
import { useRef, useState } from "react";
import { IconRetour } from "@/components/icons/Pictogrammes";
import { EMPLOYES } from "./donnees";
import { Fenetre } from "./fenetre";

const LONGUEUR = 4;

export function FenetreNip({ titre, onValide, onFermer }) {
  const [nip, setNip] = useState("");
  const [faux, setFaux] = useState(false);
  const points = useRef(null);

  function taper(c) {
    if (nip.length >= LONGUEUR) return;
    const suite = nip + c;
    setFaux(false);
    setNip(suite);
    if (suite.length < LONGUEUR) return;
    // On laisse voir le dernier point avant de réagir.
    setTimeout(() => {
      const employe = EMPLOYES.find((e) => e.nip === suite);
      if (employe) return onValide(employe);
      setFaux(true);
      setNip("");
      points.current?.animate(
        [0, -14, 12, -9, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 450, easing: "ease-out" },
      );
    }, 180);
  }

  return (
    <Fenetre titre={titre} onFermer={onFermer}>
      <div ref={points} className={"cs-nip" + (faux ? " faux" : "")} aria-label={`${nip.length} chiffres sur ${LONGUEUR}`}>
        {Array.from({ length: LONGUEUR }, (_, i) => <i key={i} className={i < nip.length ? "plein" : ""} />)}
      </div>
      <div className="cs-nip-message">{faux ? "NIP invalide" : " "}</div>
      <div className="cs-pave">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((c) => <button key={c} onClick={() => taper(c)}>{c}</button>)}
        <span />
        <button onClick={() => taper("0")}>0</button>
        <button onClick={() => setNip((n) => n.slice(0, -1))} aria-label="Effacer"><IconRetour className="gozly-icon" /></button>
      </div>
    </Fenetre>
  );
}
