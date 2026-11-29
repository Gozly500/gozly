"use client";

import { IconX } from "@/components/icons/Pictogrammes";

export function Fenetre({ titre, onFermer, large, children }) {
  return (
    <div className="cs-voile" onClick={onFermer}>
      <div className={"cs-fenetre" + (large ? (large === "xl" ? " large xl" : " large") : "")} onClick={(e) => e.stopPropagation()}>
        <div className="cs-fenetre-tete">
          <h2>{titre}</h2>
          <button className="cs-rond" onClick={onFermer} aria-label="Fermer"><IconX className="gozly-icon" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
