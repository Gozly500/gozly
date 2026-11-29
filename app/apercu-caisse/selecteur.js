"use client";

// Le nom de la page affichée ; on le touche pour voir les autres, ou on garde le doigt appuyé et on glisse jusqu'à son choix.
import { useLayoutEffect, useRef, useState } from "react";
import { IconFlecheBas } from "@/components/icons/Pictogrammes";

export function SelecteurPage({ options, valeur, onChoisir }) {
  const [ouvert, setOuvert] = useState(false);
  const [survol, setSurvol] = useState(null);
  const boite = useRef(null);
  // La bulle violette : sur le nom de la page, ou sous le doigt pendant qu'il glisse.
  const [bulle, setBulle] = useState({ y: 4, h: 38 });

  useLayoutEffect(() => {
    const el = boite.current.querySelector(`[data-choix="${survol && survol !== "tete" ? survol : "tete"}"]`);
    const base = boite.current.querySelector(".cs-selecteur-boite");
    if (!el) return;
    const r = el.getBoundingClientRect(), b = base.getBoundingClientRect();
    setBulle({ y: r.top - b.top - 1, h: el.offsetHeight });
  }, [survol, valeur, ouvert]);

  const cible = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-choix]");
    return el && boite.current.contains(el) ? el.dataset.choix : null;
  };

  function choisir(v) {
    onChoisir(v);
    setOuvert(false);
    setSurvol(null);
  }

  function appuyer(e) {
    e.preventDefault();
    const dejaOuvert = ouvert;
    setOuvert(true);
    const bouger = (m) => setSurvol(cible(m));
    function finir(f) {
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("pointerup", lacher);
      window.removeEventListener("pointercancel", finir);
      setSurvol(null);
    }
    function lacher(u) {
      finir();
      const v = cible(u);
      if (v === "tete") { if (dejaOuvert) setOuvert(false); }
      else if (v) choisir(v);
      else setOuvert(false);
    }
    window.addEventListener("pointermove", bouger);
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", finir);
  }

  // Clavier (Entrée ou Espace) : un clic sans pointeur.
  const auClavier = (faire) => (e) => { if (e.detail === 0) faire(); };
  const courant = options.find(([v]) => v === valeur);

  return (
    <div ref={boite} className={"cs-selecteur" + (ouvert ? " ouvert" : "")}>
      {ouvert && <div className="cs-dehors" onPointerDown={() => setOuvert(false)} />}
      <div className="cs-selecteur-boite" onPointerDown={appuyer}>
        <i className="cs-bulle" style={{ transform: `translateY(${bulle.y}px)`, height: bulle.h }} />
        <button data-choix="tete" className="cs-selecteur-tete" aria-expanded={ouvert} onClick={auClavier(() => setOuvert(!ouvert))}>
          <span key={valeur}>{courant?.[1]}</span>
          <IconFlecheBas className={"gozly-icon cs-chevron" + (ouvert ? " ouvert" : "")} />
        </button>
        <div className={"cs-depli" + (ouvert ? " ouvert" : "")}>
          <div>
            {options.filter(([v]) => v !== valeur).map(([v, nom], i) => (
              <button key={v} data-choix={v} style={{ "--n": i }} className={survol === v ? "survol" : ""} onClick={auClavier(() => choisir(v))}>{nom}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
