"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLangue } from "@/components/moi/LangueContext";
import { Clavier, Calendrier, ChoixHeure } from "@/components/saisie/PanneauxSaisie";

const Ctx = createContext(null);

const TYPES_CLAVIER = ["texte", "textarea", "tel", "entier", "decimal"];

// Ce qu'un clavier physique a le droit d'écrire dans les champs de chiffres (mêmes touches que le pavé de Gozly).
const FILTRES = {
  tel: (t) => t.replace(/[^0-9+() -]/g, ""),
  entier: (t) => t.replace(/\D/g, ""),
  decimal: (t) => t.replace(/\./g, ",").replace(/[^0-9,]/g, ""),
};

// « 2026-10-22 » -> « jeu. 22 oct. 2026 »
function dateLisible(iso, langue) {
  if (!iso) return "";
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j).toLocaleDateString(langue === "en" ? "en-CA" : "fr-CA", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

// Fournit à ses champs (ChampGozly) un panneau de saisie propre à Gozly : quand on touche un champ, la fenêtre
// glisse à gauche et le panneau (clavier, calendrier ou choix d'heure) apparaît à droite, au lieu du clavier du
// système qui prend la moitié de l'écran. Pour une tablette. `actif = false` : aucun changement, les champs
// redeviennent des champs normaux. Un clavier physique (Bluetooth ou USB) écrit aussi dans ces champs : dès qu'on
// tape dessus, le panneau se range ; toucher le champ le ramène.
export function SaisieGozly({ actif = true, children }) {
  const registre = useRef({});
  const [ouvertId, setOuvertId] = useState(null);
  const [physique, setPhysique] = useState(false); // on tape sur un vrai clavier
  const dernier = useRef(null);
  if (ouvertId) dernier.current = ouvertId;

  // Le panneau se ferme aussi quand on touche n'importe où ailleurs sur l'écran (hors du panneau et des champs).
  // On écoute le « click » (pas le toucher) : l'élément touché reçoit son clic normalement, à sa place d'origine,
  // et la fenêtre ne se redimensionne qu'après (sinon le bouton bougerait sous le doigt et le clic le manquerait).
  useEffect(() => {
    if (!actif || !ouvertId) return;
    const surClic = (e) => {
      if (e.target?.closest?.(".sg-panneau, .sg-champ")) return;
      setOuvertId(null);
    };
    document.addEventListener("click", surClic, true);
    return () => document.removeEventListener("click", surClic, true);
  }, [actif, ouvertId]);

  if (!actif) return children;

  const ctx = { registre, ouvertId, physique, setPhysique, ouvrir: setOuvertId, fermer: () => setOuvertId(null) };

  return (
    <Ctx.Provider value={ctx}>
      <div className={`sg-duo${ouvertId && !physique ? " ouvert" : ""}`} onClick={(e) => e.stopPropagation()}>
        {children}
        <Panneau ctx={ctx} champId={dernier.current} />
      </div>
    </Ctx.Provider>
  );
}

// Le panneau est rendu APRÈS les champs : chaque champ s'inscrit dans le registre pendant son rendu, donc ici on lit
// toujours la valeur à jour (sinon une touche tapée vite partirait d'une valeur périmée et perdrait des lettres).
function Panneau({ ctx, champId }) {
  const { langue } = useLangue();
  const champ = ctx.registre.current[champId];
  return (
    <div className="sg-panneau" aria-hidden={!ctx.ouvertId || ctx.physique}>
      <div className="sg-interne">
        {champ &&
          (TYPES_CLAVIER.includes(champ.type) ? (
            <Clavier champ={champ} onFermer={ctx.fermer} />
          ) : champ.type === "date" ? (
            <Calendrier champ={champ} onFermer={ctx.fermer} langue={langue} />
          ) : (
            <ChoixHeure champ={champ} onFermer={ctx.fermer} />
          ))}
      </div>
    </div>
  );
}

// Champ de formulaire : un champ normal sans SaisieGozly autour, ouvre le panneau Gozly avec.
// type : "texte" | "textarea" | "tel" | "entier" | "decimal" | "date" | "heure".
// onOuvre : appelé quand le champ est touché ; onBlur : quand il perd le focus (champ normal seulement).
// masque : le texte tapé s'affiche en points (mot de passe, code).
export function ChampGozly({ id, type = "texte", label, value, onChange, placeholder, style, disabled, maxLength, rows, onOuvre, onBlur, autoOuvrir, masque = false }) {
  const sg = useContext(Ctx);
  const { langue } = useLangue();
  const element = useRef(null);
  // autoOuvrir : le panneau s’ouvre dès l’apparition du champ (fenêtre de recherche).
  useEffect(() => {
    if (!autoOuvrir || !sg) return;
    sg.ouvrir(id);
    // Le champ prend aussi le curseur, pour qu'un clavier physique écrive tout de suite.
    element.current?.focus({ preventScroll: true });
  }, []);

  if (!sg) {
    const commun = { value, onChange: (e) => onChange(e.target.value), placeholder, "aria-label": label, maxLength, style, disabled, onFocus: onOuvre, onBlur, autoComplete: "off" };
    if (type === "textarea") return <textarea {...commun} rows={rows} />;
    const natif = masque ? "password" : { texte: "text", tel: "tel", entier: "number", decimal: "text", date: "date", heure: "time" }[type];
    const mode = { tel: "tel", decimal: "decimal" }[type];
    return <input type={natif} inputMode={mode} min={type === "entier" ? 1 : undefined} {...commun} />;
  }

  sg.registre.current[id] = { id, type, label: label || placeholder || "", value, onChange, maxLength, placeholder };
  const actif = sg.ouvertId === id;
  const ouvrir = (e) => {
    if (disabled) return;
    sg.ouvrir(id);
    onOuvre?.();
    // Écran étroit : la fenêtre rétrécit au-dessus du panneau, on garde le champ touché bien en vue.
    const el = e?.currentTarget;
    setTimeout(() => el?.scrollIntoView?.({ block: "center", behavior: "smooth" }), 420);
  };
  // Les champs de texte restent modifiables (inputMode « none » empêche le clavier du système) pour recevoir un clavier
  // physique, avec ses accents ; la date et l'heure se choisissent seulement dans le panneau.
  const ecrit = TYPES_CLAVIER.includes(type);
  const affiche = type === "date" ? dateLisible(value, langue) : value;
  const proprietes = {
    ref: element,
    readOnly: !ecrit,
    inputMode: "none",
    value: affiche,
    placeholder,
    "aria-label": label,
    disabled,
    maxLength,
    autoComplete: masque ? "new-password" : "off",
    onChange: ecrit ? (e) => onChange(FILTRES[type] ? FILTRES[type](e.target.value) : e.target.value) : undefined,
    onKeyDown: (e) => {
      if (!ecrit || e.key === "Tab") return;
      if (e.key === "Escape" || (e.key === "Enter" && type !== "textarea")) {
        e.preventDefault();
        sg.fermer();
        e.currentTarget.blur();
        return;
      }
      sg.setPhysique(true);
    },
    onFocus: ouvrir,
    onClick: (e) => {
      sg.setPhysique(false);
      ouvrir(e);
    },
    className: `sg-champ${actif ? " actif" : ""}${actif && sg.physique ? " physique" : ""}`,
    style,
  };

  return type === "textarea" ? <textarea {...proprietes} rows={rows} /> : <input {...proprietes} type={masque ? "password" : "text"} />;
}
