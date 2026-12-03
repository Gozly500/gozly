"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { argent, estPetite, jour, listerCartes } from "@/lib/cartesCadeaux";
import { useSignalDirect } from "@/lib/useSignalDirect";
import CarteFenetre from "@/components/cartes/CarteFenetre";

// Liste des cartes qui ont encore de l'argent, avec le total à honorer.
export default function CartesListe({ entrepriseId }) {
  const [cartes, setCartes] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [onglet, setOnglet] = useState("actives");
  const [code, setCode] = useState(null);

  async function charger() {
    const r = await listerCartes(entrepriseId);
    setErreur(!!r.error);
    setCartes(r.cartes);
  }

  useEffect(() => {
    charger();
  }, [entrepriseId]);
  useSignalDirect(entrepriseId && `cartes:${entrepriseId}`, charger);

  if (!cartes) return <p style={{ color: "var(--text-dim)" }}>Chargement…</p>;
  if (erreur) return <p className="settings-msg err">Table introuvable : exécute cartes_cadeaux.sql dans Supabase.</p>;

  const petites = cartes.filter(estPetite);
  const actives = cartes.filter((c) => !estPetite(c));
  const listees = onglet === "actives" ? actives : petites;

  return (
    <div className="cc-liste">
      <div className="cc-total">
        <div>
          <small>Solde total à honorer</small>
          <strong>{argent(cartes.reduce((s, c) => s + c.solde_cents, 0))}</strong>
        </div>
        <Link href="/dashboard/cartes-kiosk" target="_blank" className="submit-btn" style={{ textDecoration: "none" }}>
          Ouvrir le kiosque
        </Link>
      </div>
      <div className="cc-onglets">
        {[["actives", "Actives", actives.length], ["petits", "Petits soldes", petites.length]].map(([v, nom, n]) => (
          <button type="button" key={v} className={onglet === v ? "actif" : ""} onClick={() => setOnglet(v)}>
            {nom} ({n})
          </button>
        ))}
      </div>
      <div className="admin-list">
        {listees.map((c) => (
          <button type="button" className="admin-row cc-ligne" key={c.code} onClick={() => setCode(c.code)}>
            <div className="admin-row-main">
              <div className="admin-row-title">{c.code}</div>
              <div className="admin-row-sub">{jour(c.derniere_le)}</div>
            </div>
            <strong>{argent(c.solde_cents)}</strong>
          </button>
        ))}
        {!listees.length && <p className="cc-vide">Aucune carte</p>}
      </div>
      {code && <CarteFenetre key={code} entrepriseId={entrepriseId} code={code} onFermer={() => setCode(null)} onFait={() => { setCode(null); charger(); }} />}
    </div>
  );
}
