"use client";

// Les périodes du rapport et la période d'avant, pour comparer.
import { useState } from "react";
import CalendrierJour from "@/components/ventes/CalendrierJour";
import { Fenetre } from "./fenetre";

export const PERIODES = [
  ["auj", "Aujourd'hui", { type: "jour", decalage: 0 }],
  ["hier", "Hier", { type: "jour", decalage: 1 }],
  ["semaine", "7 jours", { type: "semaine" }],
  ["mois", "Mois dernier", { type: "mois" }],
  ["dates", "Dates"],
];

const cle = (d) => d.toLocaleDateString("en-CA"); // AAAA-MM-JJ
const lire = (c) => new Date(`${c}T12:00:00`);
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const court = (c) => lire(c).toLocaleDateString("fr-CA", { day: "numeric", month: "short" });

// Les jours couverts par un choix, et ceux de la période précédente de même longueur (le mois d'avant pour un mois).
export function bornes(choix) {
  const auj = new Date();
  auj.setHours(12, 0, 0, 0);
  if (choix.type === "mois") {
    const mois = (n, jour) => cle(new Date(auj.getFullYear(), auj.getMonth() + n, jour, 12));
    return { type: "mois", debut: mois(-1, 1), fin: mois(0, 0), avantDebut: mois(-2, 1), avantFin: mois(-1, 0) };
  }
  let debut, fin;
  if (choix.type === "jour") debut = fin = plus(auj, -choix.decalage);
  else if (choix.type === "semaine") { debut = plus(auj, -6); fin = auj; }
  else { debut = lire(choix.du); fin = lire(choix.au); }
  const jours = Math.round((fin - debut) / 86400000) + 1;
  return { type: choix.type, debut: cle(debut), fin: cle(fin), avantDebut: cle(plus(debut, -jours)), avantFin: cle(plus(debut, -1)) };
}

export function titrePeriode({ type, debut, fin }) {
  if (type === "mois") return lire(debut).toLocaleDateString("fr-CA", { month: "long", year: "numeric" });
  if (debut !== fin) return `${court(debut)} au ${court(fin)}`;
  const auj = new Date();
  if (debut === cle(auj)) return "Aujourd'hui";
  if (debut === cle(plus(auj, -1))) return "Hier";
  return lire(debut).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
}

// Rien à comparer quand la période d'avant est vide.
export const ecartPourcent = (valeur, avant) => (avant ? Math.round(((valeur - avant) / avant) * 100) : null);

export function FenetreDates({ depart, onValider, onFermer }) {
  const [du, setDu] = useState(depart.debut);
  const [au, setAu] = useState(depart.fin);
  const [champ, setChamp] = useState("du");

  function choisir(jour) {
    if (champ === "du") {
      setDu(jour);
      if (jour > au) setAu(jour);
      setChamp("au");
    } else {
      setAu(jour);
      if (jour < du) setDu(jour);
    }
  }

  return (
    <Fenetre titre="Dates" onFermer={onFermer}>
      <div className="cs-dates">
        {[["du", "Du", du], ["au", "Au", au]].map(([c, nom, v]) => (
          <button key={c} className={champ === c ? "actif" : ""} onClick={() => setChamp(c)}><small>{nom}</small>{court(v)}</button>
        ))}
      </div>
      <CalendrierJour key={champ} value={champ === "du" ? du : au} max={cle(new Date())} onChange={choisir} />
      <button className="cs-gros" onClick={() => onValider(du, au)}>Afficher</button>
    </Fenetre>
  );
}
