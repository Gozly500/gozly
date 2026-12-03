"use client";

import { useEffect, useState } from "react";
import { IconX, IconCorbeille } from "@/components/icons/Pictogrammes";
import { argent, jour, lireCarte, operationCarte, TYPES_OPERATION } from "@/lib/cartesCadeaux";
import { nipDefini, verifierNip } from "@/lib/verrouNip";

function Pave({ valeur, onValeur, argentMax = 100000 }) {
  return (
    <div className="cc-pave">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"].map((k) => (
        <button type="button" key={k} onClick={() => onValeur(k === "⌫" ? Math.floor(valeur / 10) : Math.min(argentMax, Number(`${valeur}${k}`)))}>
          {k}
        </button>
      ))}
    </div>
  );
}

// La fenêtre d'une carte : nouvelle (activation) ou connue (solde, achat, recharge, suppression).
// nipRequis : au kiosque, la suppression demande le NIP de la tablette s'il y en a un.
export default function CarteFenetre({ entrepriseId, code, nipRequis = false, onFermer, onFait }) {
  const [info, setInfo] = useState(null); // { carte, journal, error }
  const [action, setAction] = useState(null); // activation | achat | recharge | suppression
  const [montant, setMontant] = useState(0);
  const [nip, setNip] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    lireCarte(entrepriseId, code).then((r) => {
      setInfo(r);
      if (!r.carte && !r.error) setAction("activation");
    });
  }, [entrepriseId, code]);

  const carte = info?.carte;
  const demandeNip = nipRequis && action === "suppression" && nipDefini();
  const reste = action === "achat" && carte && montant > carte.solde_cents ? montant - carte.solde_cents : 0;

  async function valider() {
    setBusy(true);
    setErreur("");
    if (demandeNip && !(await verifierNip(nip))) {
      setNip("");
      setErreur("NIP invalide");
      setBusy(false);
      return;
    }
    const { solde, error } = await operationCarte(entrepriseId, code, action, montant);
    if (error) {
      setErreur("L’opération a échoué.");
      setBusy(false);
      return;
    }
    onFait(action === "activation" ? `Carte activée : ${argent(solde)}` : action === "suppression" ? "Carte supprimée" : !solde ? "Carte vide, prête à réutiliser" : `Nouveau solde : ${argent(solde)}`);
  }

  const titres = { activation: "Nouvelle carte-cadeau", achat: "Retirer un achat", recharge: "Recharger", suppression: "Supprimer la carte ?" };

  return (
    <div className="modal-overlay" onClick={onFermer}>
      <div className="modal-card cc-fenetre" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{titres[action] || "Carte-cadeau"}</h3>
          <button type="button" className="cc-x" aria-label="Fermer" onClick={onFermer}>
            <IconX className="gozly-icon" />
          </button>
        </div>
        <p className="cc-code">{code}</p>
        {!info && <p>Chargement…</p>}
        {info?.error && <p className="cc-erreur">Impossible de lire la carte.</p>}

        {carte && !action && (
          <>
            <p className="cc-solde">{argent(carte.solde_cents)}</p>
            <div className="cc-boutons">
              <button type="button" className="submit-btn" onClick={() => setAction("achat")}>Retirer un achat</button>
              <button type="button" className="cc-secondaire" onClick={() => setAction("recharge")}>Recharger</button>
            </div>
            <ul className="cc-historique">
              {info.journal.map((o) => (
                <li key={o.id}>
                  <span>{TYPES_OPERATION[o.type]}</span>
                  <small>{jour(o.le)}</small>
                  <strong>{argent(o.montant_cents)}</strong>
                </li>
              ))}
            </ul>
            <button type="button" className="cc-supprimer" onClick={() => setAction("suppression")}>
              <IconCorbeille className="gozly-icon" /> Supprimer la carte
            </button>
          </>
        )}

        {action === "suppression" && carte && (
          <>
            <p className="cc-solde">{argent(carte.solde_cents)}</p>
            {demandeNip && <input className="cc-nip" type="password" inputMode="numeric" autoComplete="off" placeholder="NIP" value={nip} onChange={(e) => setNip(e.target.value.replace(/\D/g, ""))} />}
            {erreur && <p className="cc-erreur">{erreur}</p>}
            <div className="cc-boutons">
              <button type="button" className="submit-btn cc-rouge" disabled={busy || (demandeNip && !nip)} onClick={valider}>Supprimer</button>
              <button type="button" className="cc-secondaire" onClick={() => { setAction(null); setErreur(""); }}>Annuler</button>
            </div>
          </>
        )}

        {action && action !== "suppression" && (
          <>
            {carte && <p className="cc-dispo">Solde : {argent(carte.solde_cents)}</p>}
            <p className="cc-solde">{argent(montant)}</p>
            {reste > 0 && <p className="cc-reste">Reste à payer : {argent(reste)}</p>}
            {erreur && <p className="cc-erreur">{erreur}</p>}
            <Pave valeur={montant} onValeur={setMontant} />
            <button type="button" className="submit-btn cc-plein" disabled={!montant || busy} onClick={valider}>
              {action === "activation" ? "Activer" : action === "achat" ? "Retirer" : "Recharger"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
