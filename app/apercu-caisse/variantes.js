"use client";

// Une liste de choix (variantes ou extras) : ceux qui sortent de la zone rapetissent et s'effacent un peu, sans disparaître tout à fait.
import { useLayoutEffect, useRef } from "react";
import { IconCrochet } from "@/components/icons/Pictogrammes";
import { argent } from "./outils";

const ZONE = 56; // hauteur (px) des bandes du haut et du bas où l'effet se produit
const borne = (n) => Math.max(0, Math.min(1, n));

// plusieurs : on peut en choisir plus d'un (les extras, dont le prix s'ajoute).
export function ListeChoix({ titre, options, estChoisie, onChoisir, plusieurs }) {
  const liste = useRef(null);

  function ajuster() {
    const l = liste.current;
    if (!l) return;
    const reste = l.scrollHeight - l.clientHeight - l.scrollTop;
    for (const el of l.children) {
      const haut = el.offsetTop - l.scrollTop;
      const bas = haut + el.offsetHeight;
      // L'effet n'agit que du côté où il reste quelque chose à faire défiler.
      const enHaut = borne((ZONE - haut) / el.offsetHeight) * borne(l.scrollTop / ZONE);
      const enBas = borne((bas - (l.clientHeight - ZONE)) / el.offsetHeight) * borne(reste / ZONE);
      const t = Math.max(enHaut, enBas);
      el.style.transform = t ? `scale(${1 - 0.2 * t})` : "";
      el.style.opacity = t ? String(1 - 0.65 * t) : "";
      el.style.transformOrigin = enHaut > enBas ? "center bottom" : "center top";
    }
  }

  useLayoutEffect(() => {
    ajuster();
    const observateur = new ResizeObserver(ajuster);
    observateur.observe(liste.current);
    return () => observateur.disconnect();
  }, [options]);

  return (
    <div className={"cs-fp-variantes" + (plusieurs ? " plusieurs" : "")}>
      <h3>{titre}</h3>
      <div ref={liste} onScroll={ajuster}>
        {options.map((v, i) => {
          const choisie = estChoisie(v);
          return (
            <button key={v.nom} style={{ "--n": i }} className={choisie ? "choisie" : ""} aria-pressed={choisie} onClick={() => onChoisir(v)}>
              <span>{v.nom}</span>
              <strong>{plusieurs ? "+ " : ""}{argent(v.prix)}</strong>
              {plusieurs && <i>{choisie && <IconCrochet className="gozly-icon" />}</i>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
