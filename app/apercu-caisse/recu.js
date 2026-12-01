"use client";

// Le reçu du client, et les informations du commerce qui y paraissent.
import { Fragment } from "react";
import { argent, kilos, montantLigne, nomLigne, nomMode, partsDe } from "./outils";

export const COMMERCE_DEPART = { nom: "", adresse: "", telephone: "", tps: "", tvq: "", message: "Merci de votre visite !" };

export const CHAMPS_COMMERCE = [
  ["nom", "Nom du commerce"],
  ["adresse", "Adresse"],
  ["telephone", "Téléphone"],
  ["tps", "Numéro de TPS"],
  ["tvq", "Numéro de TVQ"],
  ["message", "Message au bas du reçu"],
];

// apercu : affiché à l'écran dans les paramètres ; sinon, seulement à l'impression.
export function Recu({ vente, commerce, apercu }) {
  return (
    <div className={apercu ? "cs-ticket" : "cs-recu cs-ticket"}>
      <header>
        {commerce.nom && <h3>{commerce.nom}</h3>}
        {commerce.adresse && <p>{commerce.adresse}</p>}
        {commerce.telephone && <p>{commerce.telephone}</p>}
        {commerce.tps && <p>TPS : {commerce.tps}</p>}
        {commerce.tvq && <p>TVQ : {commerce.tvq}</p>}
      </header>
      <hr />
      <p>Reçu n° {vente.numero} · {new Date(vente.date).toLocaleString("fr-CA")}</p>
      {vente.employe && <p>Servi par {vente.employe}</p>}
      <hr />
      {vente.lignes.map((l) => (
        <div key={l.cle}><span>{l.kg ? `${nomLigne(l)} (${kilos(l.grammes)})` : `${l.qte} × ${nomLigne(l)}`}</span><span>{argent(montantLigne(l))}</span></div>
      ))}
      <hr />
      {vente.rabais > 0 && <div><span>Rabais</span><span>-{argent(vente.rabais)}</span></div>}
      <div><span>Sous-total</span><span>{argent(vente.sousTotal)}</span></div>
      <div><span>TPS</span><span>{argent(vente.tps)}</span></div>
      <div><span>TVQ</span><span>{argent(vente.tvq)}</span></div>
      <div className="gras"><span>Total</span><span>{argent(vente.comptant)}</span></div>
      {partsDe(vente).map((p, i) => (
        <Fragment key={i}>
          <div><span>{nomMode(p.mode)}</span><span>{argent(p.recu)}</span></div>
          {p.mode === "comptant" && <div><span>Monnaie</span><span>{argent(p.recu - p.encaisse)}</span></div>}
          {p.mode === "cadeau" && <div><span>Solde de la carte</span><span>{argent(p.solde)}</span></div>}
        </Fragment>
      ))}
      {commerce.message && <footer>{commerce.message}</footer>}
    </div>
  );
}
