"use client";

// Le rapport d'une journée : totaux, taxes, tiroir-caisse et transactions.
import { useState } from "react";
import { IconFlecheGauche, IconFlecheDroite, IconImprimante } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, kilos, montantLigne, nomLigne, retirerChiffre } from "./outils";
import { Fenetre } from "./fenetre";
import { Calculatrice } from "./calculatrice";
import { IconCalculatrice } from "./icone-calculatrice";
import { FenetreNip } from "./nip";

export const cleJour = (d) => new Date(d).toLocaleDateString("en-CA"); // AAAA-MM-JJ
const heure = (d) => new Date(d).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" });
const articlesDe = (lignes) => lignes.reduce((n, l) => n + l.qte, 0);

function titreJour(date) {
  const hier = new Date();
  hier.setDate(hier.getDate() - 1);
  if (cleJour(date) === cleJour(new Date())) return "Aujourd'hui";
  if (cleJour(date) === cleJour(hier)) return "Hier";
  return date.toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
}

export function resumer(ventes) {
  const bonnes = ventes.filter((v) => !v.annulee);
  const annulees = ventes.filter((v) => v.annulee);
  const somme = (liste, champ) => liste.reduce((t, v) => t + v[champ], 0);
  const total = somme(bonnes, "comptant");
  return {
    nb: bonnes.length,
    total,
    moyen: bonnes.length ? Math.round(total / bonnes.length) : 0,
    articles: bonnes.reduce((t, v) => t + articlesDe(v.lignes), 0),
    rabais: somme(bonnes, "rabais"),
    nbAnnulees: annulees.length,
    annule: somme(annulees, "comptant"),
    sousTotal: somme(bonnes, "sousTotal"),
    tps: somme(bonnes, "tps"),
    tvq: somme(bonnes, "tvq"),
    arrondi: total - somme(bonnes, "total"),
  };
}

const Rangee = ({ nom, valeur, classe = "" }) => (
  <div className={"cs-total " + classe}><span>{nom}</span><span>{valeur}</span></div>
);

export function FenetreArgent({ titre, depart, bouton = "Enregistrer", classe = "", onValider, onFermer }) {
  const [valeur, setValeur] = useState(depart || 0);
  const [neuf, setNeuf] = useState(true);
  return (
    <Fenetre titre={titre} onFermer={onFermer}>
      <div className="cs-ecran"><strong>{argent(valeur)}</strong></div>
      <Pave onChiffre={(c) => { setValeur((n) => ajouterChiffre(neuf ? 0 : n, c)); setNeuf(false); }} onEfface={() => { setValeur(retirerChiffre); setNeuf(false); }} />
      <button className={"cs-gros " + classe} onClick={() => onValider(valeur)}>{bouton}</button>
    </Fenetre>
  );
}

function FenetreVente({ vente, fermee, onImprimer, onAnnuler, onFermer }) {
  const [aConfirmer, setAConfirmer] = useState(false);
  return (
    <Fenetre titre={`Vente n° ${vente.numero}`} onFermer={onFermer}>
      <div className="cs-detail">
        <p>{heure(vente.date)}{vente.client ? ` · ${vente.client}` : ""}{vente.employe ? ` · ${vente.employe}` : ""}</p>
        {vente.lignes.map((l) => (
          <Rangee key={l.cle} nom={l.kg ? `${nomLigne(l)} (${kilos(l.grammes)})` : `${l.qte} × ${nomLigne(l)}`} valeur={argent(montantLigne(l))} />
        ))}
        <hr />
        {vente.rabais > 0 && <Rangee nom="Rabais" valeur={`-${argent(vente.rabais)}`} />}
        <Rangee nom="Sous-total" valeur={argent(vente.sousTotal)} />
        <Rangee nom="TPS" valeur={argent(vente.tps)} />
        <Rangee nom="TVQ" valeur={argent(vente.tvq)} />
        <Rangee nom="Total" valeur={argent(vente.comptant)} classe="grand" />
        <Rangee nom="Comptant reçu" valeur={argent(vente.recu)} />
        <Rangee nom="Monnaie rendue" valeur={argent(vente.recu - vente.comptant)} />
      </div>
      <button className="cs-secondaire pleine" onClick={() => onImprimer(vente)}><IconImprimante className="gozly-icon" /> Imprimer le reçu</button>
      {vente.annulee ? <div className="cs-annulee">Vente annulée</div> : fermee ? null : aConfirmer ? (
        <button className="cs-gros rouge" onClick={() => { onAnnuler(vente.numero); onFermer(); }}>Confirmer l'annulation</button>
      ) : (
        <button className="cs-lien pleine" onClick={() => setAConfirmer(true)}>Annuler la vente</button>
      )}
    </Fenetre>
  );
}

export function Rapport({ ventes, ouverte, onFermee, onOuvrir, clotures, onClotures, fondDefaut, tiroirs, onTiroirs, onImprimerVente, onImprimerRapport, onAnnuler }) {
  const [decalage, setDecalage] = useState(0); // jours avant aujourd'hui
  const [saisie, setSaisie] = useState(null); // fond | compte
  const [numero, setNumero] = useState(null); // la vente ouverte
  const [calculatrice, setCalculatrice] = useState(false);
  const [fermeture, setFermeture] = useState(null); // compte | resume | nip | rouvrir

  const date = new Date();
  date.setDate(date.getDate() - decalage);
  const jour = cleJour(date);
  const duJour = ventes.filter((v) => cleJour(v.date) === jour);
  const r = resumer(duJour);
  const tiroir = tiroirs[jour] || {};
  // Le fond des paramètres s'applique tant qu'on ne l'a pas changé pour la journée.
  const fond = tiroir.fond ?? fondDefaut;
  // Après une réouverture, le tiroir repart du montant compté à ce moment-là : seules les ventes suivantes s'ajoutent.
  const ventesTiroir = resumer(duJour.filter((v) => !tiroir.depuis || v.date >= tiroir.depuis)).total;
  const attendu = fond + ventesTiroir;
  const ecart = tiroir.compte === undefined ? null : tiroir.compte - attendu;
  const vente = duJour.find((v) => v.numero === numero);
  const cloture = clotures[jour];

  function fermerJournee(employe) {
    // Le fond de la journée est figé : changer le réglage plus tard ne modifie pas le rapport.
    onTiroirs({ ...tiroirs, [jour]: { ...tiroir, fond } });
    onClotures({ ...clotures, [jour]: { par: employe.nom, date: new Date().toISOString() } });
    if (!decalage) onFermee();
    setFermeture(null);
  }

  function rouvrir() {
    const reste = { ...clotures };
    delete reste[jour];
    onClotures(reste);
    setFermeture(null);
  }

  return (
    <section className="cs-rapport">
      <div className="cs-rapport-tete">
        <h1>Rapport</h1>
        <div className="cs-jour">
          <button className="cs-rond" aria-label="Jour précédent" onClick={() => setDecalage(decalage + 1)}><IconFlecheGauche className="gozly-icon" /></button>
          <strong key={jour}>{titreJour(date)}</strong>
          <button className="cs-rond" aria-label="Jour suivant" disabled={!decalage} onClick={() => setDecalage(decalage - 1)}><IconFlecheDroite className="gozly-icon" /></button>
        </div>
        <div className="cs-outils">
          <button className="cs-secondaire icone" aria-label="Calculatrice" onClick={() => setCalculatrice(true)}><IconCalculatrice className="gozly-icon" /></button>
          <button className="cs-secondaire" disabled={!duJour.length} onClick={() => onImprimerRapport({ titre: date.toLocaleDateString("fr-CA"), r, fond, tiroir, attendu, ecart, cloture })}>
            <IconImprimante className="gozly-icon" /> Imprimer
          </button>
        </div>
      </div>

      {cloture && (
        <div className="cs-fermee">
          <span>Caisse fermée à {heure(cloture.date)} par {cloture.par}</span>
          <button onClick={() => (decalage ? setFermeture("rouvrir") : onOuvrir())}>Rouvrir</button>
        </div>
      )}

      <div key={jour} className="cs-rapport-corps">
        <div className="cs-chiffres">
          <div className="principal"><span>Total de la journée</span><strong>{argent(r.total)}</strong></div>
          <div><span>Transactions</span><strong>{r.nb}</strong></div>
          <div><span>Panier moyen</span><strong>{argent(r.moyen)}</strong></div>
          <div><span>Articles vendus</span><strong>{r.articles}</strong></div>
        </div>

        <div className="cs-colonnes">
          <div>
            <div className="cs-carte">
              <h2>Transactions</h2>
              {duJour.length === 0 && <div className="cs-aucun">Aucune vente</div>}
              {[...duJour].reverse().map((v) => (
                <button key={v.numero} className={"cs-transaction" + (v.annulee ? " annulee" : "")} onClick={() => setNumero(v.numero)}>
                  <span>n° {v.numero}<small>{heure(v.date)}</small></span>
                  <span>{v.client || `${articlesDe(v.lignes)} article${articlesDe(v.lignes) > 1 ? "s" : ""}`}{v.annulee && <small>Annulée</small>}</span>
                  <strong>{argent(v.comptant)}</strong>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="cs-carte">
              <h2>Sommaire</h2>
              <Rangee nom="Ventes avant taxes" valeur={argent(r.sousTotal)} />
              <Rangee nom="TPS" valeur={argent(r.tps)} />
              <Rangee nom="TVQ" valeur={argent(r.tvq)} />
              <Rangee nom="Arrondi comptant" valeur={argent(r.arrondi)} />
              <Rangee nom="Total encaissé" valeur={argent(r.total)} classe="fort" />
              <hr />
              <Rangee nom="Rabais accordés" valeur={argent(r.rabais)} />
              <Rangee nom={`Ventes annulées (${r.nbAnnulees})`} valeur={argent(r.annule)} />
            </div>
            <div className="cs-carte">
              <h2>Tiroir-caisse</h2>
              <button className="cs-total cs-touchable" disabled={!!cloture} onClick={() => setSaisie("fond")}><span>Fond de caisse</span><span>{argent(fond)}</span></button>
              <Rangee nom="Ventes comptant" valeur={argent(ventesTiroir)} />
              <Rangee nom="Attendu dans le tiroir" valeur={argent(attendu)} classe="fort" />
              <button className="cs-tiroir" disabled={!!cloture} onClick={() => setSaisie("compte")}><span>Montant compté</span><strong>{tiroir.compte === undefined ? "—" : argent(tiroir.compte)}</strong></button>
              {ecart !== null && (
                <div key={ecart} className={"cs-ecart " + (ecart === 0 ? "bon" : "mauvais")}>
                  <span>{ecart === 0 ? "Caisse balancée" : ecart > 0 ? "En trop" : "Il manque"}</span>
                  <strong>{argent(Math.abs(ecart))}</strong>
                </div>
              )}
            </div>
            {!cloture && (decalage ? duJour.length > 0 : ouverte) && (
              <button className="cs-fermer-caisse" onClick={() => setFermeture(tiroir.compte === undefined ? "compte" : "resume")}>Fermer la caisse</button>
            )}
          </div>
        </div>
      </div>

      {saisie && (
        <FenetreArgent titre={saisie === "fond" ? "Fond de caisse" : "Montant compté"} depart={saisie === "fond" ? fond : tiroir.compte} onFermer={() => setSaisie(null)}
          onValider={(v) => { onTiroirs({ ...tiroirs, [jour]: { ...tiroir, [saisie]: v } }); setSaisie(null); }} />
      )}
      {fermeture === "compte" && (
        <FenetreArgent titre="Montant compté" depart={tiroir.compte} onFermer={() => setFermeture(null)}
          onValider={(v) => { onTiroirs({ ...tiroirs, [jour]: { ...tiroir, compte: v } }); setFermeture("resume"); }} />
      )}
      {fermeture === "resume" && (
        <Fenetre titre="Fermer la caisse" onFermer={() => setFermeture(null)}>
          <div className="cs-detail">
            <Rangee nom="Total de la journée" valeur={argent(r.total)} classe="fort" />
            <Rangee nom="Transactions" valeur={r.nb} />
            <hr />
            <Rangee nom="Attendu dans le tiroir" valeur={argent(attendu)} />
            <button className="cs-total cs-touchable" onClick={() => setFermeture("compte")}><span>Montant compté</span><span>{argent(tiroir.compte || 0)}</span></button>
            {ecart !== null && (
              <div className={"cs-ecart " + (ecart === 0 ? "bon" : "mauvais")}>
                <span>{ecart === 0 ? "Caisse balancée" : ecart > 0 ? "En trop" : "Il manque"}</span>
                <strong>{argent(Math.abs(ecart))}</strong>
              </div>
            )}
          </div>
          <button className="cs-gros" onClick={() => setFermeture("nip")}>Continuer</button>
        </Fenetre>
      )}
      {(fermeture === "nip" || fermeture === "rouvrir") && (
        <FenetreNip titre={fermeture === "nip" ? "Fermer la caisse" : "Rouvrir la caisse"} onFermer={() => setFermeture(null)}
          onValide={fermeture === "nip" ? fermerJournee : rouvrir} />
      )}
      {calculatrice && <Calculatrice onFermer={() => setCalculatrice(false)} />}
      {vente && <FenetreVente vente={vente} fermee={!!cloture} onImprimer={onImprimerVente} onAnnuler={onAnnuler} onFermer={() => setNumero(null)} />}
    </section>
  );
}

export function ImpressionRapport({ titre, r, fond, tiroir, attendu, ecart, cloture }) {
  const rangees = [
    ["Transactions", r.nb], ["Ventes avant taxes", argent(r.sousTotal)], ["TPS", argent(r.tps)], ["TVQ", argent(r.tvq)], ["Arrondi", argent(r.arrondi)],
    ["Total encaissé", argent(r.total)], ["Rabais accordés", argent(r.rabais)], [`Annulées (${r.nbAnnulees})`, argent(r.annule)],
    ["Fond de caisse", argent(fond)], ["Attendu", argent(attendu)],
    ...(ecart === null ? [] : [["Compté", argent(tiroir.compte)], ["Écart", argent(ecart)]]),
    ...(cloture ? [["Fermée par", cloture.par]] : []),
  ];
  return (
    <div className="cs-recu">
      <h3>Rapport du {titre}</h3>
      {rangees.map(([nom, v]) => <div key={nom}><span>{nom}</span><span>{v}</span></div>)}
    </div>
  );
}
