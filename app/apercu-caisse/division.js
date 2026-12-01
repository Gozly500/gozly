"use client";

// Diviser le paiement : on paie une part à la fois (montant, puis mode) jusqu'à ce qu'il ne reste rien.
import { useState } from "react";
import { Pave, ajouterChiffre, argent, nomMode, retirerChiffre } from "./outils";
import { Fenetre } from "./fenetre";

export function FenetreDivision({ total, parts, modes, onChoisir, onFermer }) {
  const reste = total - parts.reduce((t, p) => t + p.applique, 0);
  const [montant, setMontant] = useState(reste);
  const [neuf, setNeuf] = useState(true); // le premier chiffre remplace le montant proposé
  const [aConfirmer, setAConfirmer] = useState(false);
  const valide = montant > 0 && montant <= reste;
  const proposer = (n) => { setMontant(Math.min(reste, n)); setNeuf(true); };
  // Quitter après des paiements les efface : on le fait confirmer.
  const quitter = () => (parts.length ? setAConfirmer(true) : onFermer());

  return (
    <Fenetre titre="Diviser le paiement" onFermer={quitter}>
      <div className="cs-paiement">
        <div className="cs-paiement-gauche">
          <div className="cs-somme grosse"><span>Reste à payer</span><strong key={reste}>{argent(reste)}</strong></div>
          {parts.map((p, i) => (
            <div key={i} className="cs-part">
              <span>{nomMode(p.mode)}{p.recu > p.encaisse && <small>Monnaie : {argent(p.recu - p.encaisse)}</small>}</span>
              <strong>{argent(p.encaisse)}</strong>
            </div>
          ))}
          <div className="cs-rapides">
            {[2, 3, 4].map((n) => <button key={n} onClick={() => proposer(Math.round(total / n))}>En {n}</button>)}
            <button onClick={() => proposer(reste)}>Le reste</button>
          </div>
          {aConfirmer && <button className="cs-gros rouge" onClick={onFermer}>Annuler les paiements</button>}
        </div>
        <div className="cs-division-saisie">
          <div className="cs-ecran"><strong>{argent(montant)}</strong></div>
          <Pave onChiffre={(c) => { setMontant((n) => ajouterChiffre(neuf ? 0 : n, c)); setNeuf(false); }} onEfface={() => { setMontant(retirerChiffre); setNeuf(false); }} />
          <div className="cs-division-modes">
            {modes.map((m) => <button key={m} className="cs-gros" disabled={!valide} onClick={() => onChoisir(m, montant)}>{nomMode(m)}</button>)}
          </div>
        </div>
      </div>
    </Fenetre>
  );
}
