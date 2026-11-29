"use client";

import { useState } from "react";
import { IconRetour } from "@/components/icons/Pictogrammes";
import { Fenetre } from "./fenetre";

const CALCULS = { "+": (a, b) => a + b, "−": (a, b) => a - b, "×": (a, b) => a * b, "÷": (a, b) => (b ? a / b : NaN) };
const TOUCHES = ["C", "⌫", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "00", "0", ",", "="];
const VIDE = { affiche: "0", garde: null, op: null, neuf: true };

const nombre = (t) => Number(t.replace(",", "."));
// Dix décimales au plus : évite les 0,30000000000000004.
const ecrire = (n) => (Number.isFinite(n) ? String(Number(n.toFixed(10))).replace(".", ",") : "Erreur");

function appuyer(e, t) {
  if (t === "C" || e.affiche === "Erreur") return t === "C" || !/^\d/.test(t) ? VIDE : { ...VIDE, affiche: String(Number(t)), neuf: false };
  if (/^\d+$/.test(t)) {
    const suite = e.neuf || e.affiche === "0" ? String(Number(t)) : e.affiche + t;
    return { ...e, affiche: suite.slice(0, 14), neuf: false };
  }
  if (t === ",") {
    if (e.neuf) return { ...e, affiche: "0,", neuf: false };
    return e.affiche.includes(",") ? e : { ...e, affiche: e.affiche + "," };
  }
  if (t === "⌫") {
    // Juste après un + − × ÷ : on retire le signe.
    if (e.op && e.neuf) return { affiche: ecrire(e.garde), garde: null, op: null, neuf: false };
    const reste = e.affiche.slice(0, -1);
    if (reste && reste !== "-") return { ...e, affiche: reste, neuf: false };
    return { ...e, affiche: "0", neuf: !!e.op };
  }
  // Après + ou −, le pourcentage se calcule sur le premier nombre (100 + 15 % = 115).
  if (t === "%") {
    const part = nombre(e.affiche) / 100;
    return { ...e, affiche: ecrire(e.op === "+" || e.op === "−" ? e.garde * part : part), neuf: false };
  }
  const resultat = e.op && !e.neuf ? CALCULS[e.op](e.garde, nombre(e.affiche)) : e.op ? e.garde : nombre(e.affiche);
  // « fini » garde le calcul qu'on vient de terminer, pour l'afficher au-dessus du résultat.
  const fini = e.op && !e.neuf ? `${ecrire(e.garde)} ${e.op} ${e.affiche}` : undefined;
  if (t === "=") return { affiche: ecrire(resultat), garde: null, op: null, neuf: true, fini };
  return { affiche: ecrire(resultat), garde: resultat, op: t, neuf: true };
}

export function Calculatrice({ onFermer }) {
  const [e, setE] = useState(VIDE);
  // Le calcul s'écrit au complet (« 5 + 5 »), avec son résultat en dessous ; avec =, le résultat monte et grandit.
  const calcul = e.fini || (e.op ? `${ecrire(e.garde)} ${e.op}${e.neuf ? "" : ` ${e.affiche}`}` : e.affiche);
  const resultat = e.fini ? e.affiche : e.op && !e.neuf ? `= ${ecrire(CALCULS[e.op](e.garde, nombre(e.affiche)))}` : "\u00a0";
  return (
    <Fenetre titre="Calculatrice" onFermer={onFermer}>
      <div className={"cs-ecran cs-calc-ecran" + (e.fini ? " fini" : "")}>
        <strong>{calcul}</strong>
        <span>{resultat}</span>
      </div>
      <div className="cs-calc">
        {TOUCHES.map((t) => (
          <button key={t} className={t === "=" ? "egal" : CALCULS[t] ? (e.op === t && e.neuf ? "op actif" : "op") : ""}
            aria-label={t === "⌫" ? "Effacer" : t} onClick={() => setE((x) => appuyer({ ...x, fini: undefined }, t))}>
            {t === "⌫" ? <IconRetour className="gozly-icon" /> : t}
          </button>
        ))}
      </div>
    </Fenetre>
  );
}
