"use client";

// Le clavier du comptant : le pavé, puis en glissant vers la gauche les billets et les pièces (chaque appui s'ajoute au montant reçu).
import { useRef, useState } from "react";
import { Pave, argent } from "./outils";

// [valeur en cents, couleur des billets canadiens]
const BILLETS = [[10000, "#8a6a45"], [5000, "#c0485a"], [2000, "#2f8f5b"], [1000, "#7651ad"], [500, "#3a72cf"]];
const PIECES = [[200, "deux"], [100, "or"], [25, "argent"], [10, "argent petite"], [5, "argent"]];
const NOMS = ["Chiffres", "Billets et pièces"];

const court = (c) => (c < 100 ? `${c} ¢` : `${c / 100} $`);

export function ClavierComptant({ onChiffre, onEfface, onAjouter, onVider }) {
  const [page, setPage] = useState(0);
  const [dx, setDx] = useState(0);
  const depart = useRef(null);
  const aGlisse = useRef(false);

  function appuyer(e) {
    aGlisse.current = false;
    depart.current = { x: e.clientX, y: e.clientY, horizontal: false };
  }
  function bouger(e) {
    const d = depart.current;
    if (!d) return;
    const x = e.clientX - d.x;
    if (!d.horizontal) {
      if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(e.clientY - d.y)) return;
      d.horizontal = true;
      aGlisse.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.dx = x;
    // Au bout, ça résiste.
    setDx((page === 0 && x > 0) || (page === 1 && x < 0) ? x * 0.25 : x);
  }
  function lacher() {
    const x = depart.current?.dx || 0;
    depart.current = null;
    setDx(0);
    if (x < -60) setPage(1);
    if (x > 60) setPage(0);
  }

  return (
    <div className="cs-comptant">
      <div className="cs-glisse" onPointerDown={appuyer} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}
        onClickCapture={(e) => { if (aGlisse.current) { aGlisse.current = false; e.stopPropagation(); } }}>
        <div className={"cs-glisse-rail" + (dx ? " glisse" : "")} style={{ transform: `translateX(calc(${-page * 100}% + ${dx}px))` }}>
          <div inert={page === 0 ? undefined : ""}>
            <Pave onChiffre={onChiffre} onEfface={onEfface} />
          </div>
          <div className="cs-monnaie" inert={page === 1 ? undefined : ""}>
            <div className="cs-billets">
              {BILLETS.map(([v, couleur]) => (
                <button key={v} className="cs-billet" style={{ "--c": couleur }} aria-label={`Ajouter ${argent(v)}`} onClick={() => onAjouter(v)}>{court(v)}</button>
              ))}
              <button className="cs-vider" onClick={onVider}>Effacer</button>
            </div>
            <div className="cs-pieces">
              {PIECES.map(([v, sorte]) => (
                <button key={v} className={"cs-piece " + sorte} aria-label={`Ajouter ${argent(v)}`} onClick={() => onAjouter(v)}><span>{court(v)}</span></button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="cs-glisse-points">
        {NOMS.map((nom, i) => <button key={nom} className={page === i ? "actif" : ""} aria-label={nom} onClick={() => setPage(i)} />)}
      </div>
    </div>
  );
}
