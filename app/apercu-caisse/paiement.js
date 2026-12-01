"use client";

// Le choix du mode de paiement, puis la carte-cadeau ou la carte (le comptant est dans page.js).
// Prototype : les soldes sont fictifs et l'approbation de la carte se simule.
import { useState } from "react";
import { Pave, argent, nomMode } from "./outils";
import { Fenetre } from "./fenetre";

export function FenetreModes({ modes, totaux, onChoisir, onDiviser, onFermer }) {
  return (
    <Fenetre titre="Mode de paiement" onFermer={onFermer}>
      <div className="cs-modes">
        {modes.map((m, i) => (
          <button key={m} style={{ "--n": i }} onClick={() => onChoisir(m)}>
            <span>{nomMode(m)}</span>
            {/* Seul le comptant s'arrondit aux 5 cents. */}
            <strong>{argent(m === "comptant" ? totaux.comptant : totaux.total)}</strong>
          </button>
        ))}
        <button className="diviser" style={{ "--n": modes.length }} onClick={onDiviser}><span>Diviser le paiement</span></button>
      </div>
    </Fenetre>
  );
}

const LONGUEUR = 4;

export function FenetreCadeau({ du, soldes, onPayer, onFermer }) {
  const [numero, setNumero] = useState("");
  const solde = numero.length === LONGUEUR ? soldes[numero] : undefined;
  const complet = numero.length === LONGUEUR;
  // Un solde trop petit paie ce qu'il peut ; le reste se paie autrement.
  const paye = Math.min(du, solde || 0);
  const assez = solde >= du;

  return (
    <Fenetre titre="Carte-cadeau" onFermer={onFermer}>
      <div className="cs-somme"><span>À payer</span><strong>{argent(du)}</strong></div>
      <div className="cs-ecran cs-numero"><strong>{numero || "Numéro"}</strong></div>
      {complet && (
        <div className={"cs-ecart " + (assez ? "bon" : "mauvais")}>
          <span>{solde === undefined ? "Carte introuvable" : assez ? "Solde" : solde ? "Solde partiel" : "Carte vide"}</span>
          <strong>{solde === undefined ? "" : argent(solde)}</strong>
        </div>
      )}
      <Pave onChiffre={(c) => setNumero((n) => (n + c).slice(0, LONGUEUR))} onEfface={() => setNumero((n) => n.slice(0, -1))} />
      <button className="cs-gros" disabled={!paye} onClick={() => onPayer(numero, paye)}>{paye && !assez ? `Payer ${argent(paye)}` : "Terminer"}</button>
    </Fenetre>
  );
}

export function FenetreCarte({ du, terminal, onPayer, onFermer }) {
  return (
    <Fenetre titre="Carte" onFermer={onFermer}>
      <div className="cs-fin cs-terminal">
        <span>Présentez la carte</span>
        <strong>{argent(du)}</strong>
        {terminal && <em>{terminal}</em>}
      </div>
      <button className="cs-gros" onClick={onPayer}>Simuler l’approbation</button>
    </Fenetre>
  );
}
