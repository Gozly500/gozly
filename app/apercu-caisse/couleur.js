"use client";

// Le choix d'une couleur : des couleurs prêtes, puis un sélecteur libre (teinte, vivacité et clarté au doigt).
import { useState } from "react";
import { IconCrochet } from "@/components/icons/Pictogrammes";

export const PRETES = ["#f2b84b", "#f29a3f", "#e8637a", "#dc404b", "#e65aa8", "#b07cff", "#7a65f6", "#3f7de8", "#0cc0df", "#3ec28f", "#8bc34a"];

const borne = (n) => Math.max(0, Math.min(1, n));

// Teinte 0-360, saturation et valeur 0-1.
function versHex({ t, s, v }) {
  const canal = (n) => {
    const k = (n + t / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${canal(5)}${canal(3)}${canal(1)}`;
}

function versTsv(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b), ecart = v - Math.min(r, g, b);
  const t = !ecart ? 0 : v === r ? ((g - b) / ecart + 6) % 6 : v === g ? (b - r) / ecart + 2 : (r - g) / ecart + 4;
  return { t: t * 60, s: v ? ecart / v : 0, v };
}

// Suit le doigt sur une zone et donne sa position de 0 à 1.
const glisser = (surPoint) => {
  const lire = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    surPoint(borne((e.clientX - r.left) / r.width), borne((e.clientY - r.top) / r.height));
  };
  return {
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); lire(e); },
    onPointerMove: (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) lire(e); },
  };
};

export function SelecteurCouleur({ couleur, onCouleur }) {
  const [libre, setLibre] = useState(!PRETES.includes(couleur));
  // Gardé à part : la teinte ne se perd pas quand on passe par le blanc ou le noir.
  const [tsv, setTsv] = useState(() => versTsv(couleur));

  function regler(x) {
    const neuf = { ...tsv, ...x };
    setTsv(neuf);
    onCouleur(versHex(neuf));
  }

  return (
    <div className="cs-teintes">
      <div className="cs-pastilles">
        {PRETES.map((c) => (
          <button key={c} style={{ "--p": c }} aria-label={c} className={!libre && couleur === c ? "actif" : ""} onClick={() => { setLibre(false); setTsv(versTsv(c)); onCouleur(c); }}>
            {!libre && couleur === c && <IconCrochet className="gozly-icon" />}
          </button>
        ))}
        <button className={"libre" + (libre ? " actif" : "")} style={{ "--p": couleur }} aria-label="Autre couleur" aria-pressed={libre} onClick={() => setLibre(!libre)}><i /></button>
      </div>
      {libre && (
        <div className="cs-libre">
          <div className="cs-nuancier" style={{ "--teinte": versHex({ t: tsv.t, s: 1, v: 1 }) }} {...glisser((x, y) => regler({ s: x, v: 1 - y }))}>
            <i style={{ left: `${tsv.s * 100}%`, top: `${(1 - tsv.v) * 100}%`, background: couleur }} />
          </div>
          <div className="cs-arcenciel" {...glisser((x) => regler({ t: x * 359.9 }))}>
            <i style={{ left: `${(tsv.t / 360) * 100}%`, background: versHex({ t: tsv.t, s: 1, v: 1 }) }} />
          </div>
        </div>
      )}
    </div>
  );
}
