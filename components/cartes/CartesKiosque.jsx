"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { resoudreEntrepriseActive } from "@/lib/entreprise";
import { IconCarte } from "@/components/icons/Pictogrammes";
import { nettoyerCode } from "@/lib/cartesCadeaux";
import { SaisieGozly, ChampGozly } from "@/components/saisie/SaisieGozly";
import CarteFenetre from "@/components/cartes/CarteFenetre";

// Écran kiosque : on scanne, la fenêtre de la carte s'ouvre. Le lecteur « tape » le code, avec ou sans Entrée à la fin.
export default function CartesKiosque() {
  const router = useRouter();
  const [entrepriseId, setEntrepriseId] = useState(undefined);
  const [code, setCode] = useState(null);
  const [message, setMessage] = useState(null);
  const [saisie, setSaisie] = useState("");
  const ouverte = useRef(false);
  ouverte.current = !!code;

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return router.push("/login");
      const r = await resoudreEntrepriseActive(supabase);
      if (r.besoinChoix) return router.push("/dashboards");
      setEntrepriseId(r.entrepriseId || null);
    });
  }, [router]);

  useEffect(() => {
    let texte = "";
    let debut = 0;
    let dernier = 0;
    let attente = null;
    const terminer = () => {
      clearTimeout(attente);
      const lu = nettoyerCode(texte);
      texte = "";
      if (lu.length >= 3 && !ouverte.current) {
        setMessage(null);
        setCode(lu);
      }
    };
    const touche = (e) => {
      if (ouverte.current || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input")) return;
      const maintenant = Date.now();
      if (maintenant - dernier > 1000) texte = "";
      dernier = maintenant;
      if (e.key === "Enter" || e.key === "Tab") {
        if (texte) e.preventDefault();
        terminer();
        return;
      }
      if (e.key.length !== 1) return;
      if (!texte) debut = maintenant;
      texte += e.key;
      // Lecteur sans Entrée : des touches très rapprochées, puis le silence.
      clearTimeout(attente);
      attente = setTimeout(() => texte.length >= 6 && (dernier - debut) / texte.length < 50 && terminer(), 300);
    };
    window.addEventListener("keydown", touche);
    return () => {
      clearTimeout(attente);
      window.removeEventListener("keydown", touche);
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  function ouvrirSaisie(e) {
    e.preventDefault();
    const lu = nettoyerCode(saisie);
    if (lu.length < 3) return;
    document.activeElement?.blur(); // ferme le clavier de la tablette
    setSaisie("");
    setMessage(null);
    setCode(lu);
  }

  // Le clavier de Gozly : celui du système ne s’ouvre pas quand un lecteur est branché à la tablette.
  return (
    <>
    <SaisieGozly>
    <div className="kiosk-screen">
      <div className="kiosk-inner">
        {entrepriseId === undefined && <p>Chargement…</p>}
        {entrepriseId === null && <p>Aucune entreprise.</p>}
        {entrepriseId && (
          <>
            <IconCarte className="gozly-icon cc-grosse" />
            <h1>Scanne une carte</h1>
            <form className="cc-saisie" onSubmit={ouvrirSaisie}>
              <ChampGozly id="carte-numero" type="entier" label="Numéro de la carte" placeholder="Numéro de la carte" maxLength={64} value={saisie} onChange={setSaisie} />
              <button type="submit" className="submit-btn" disabled={nettoyerCode(saisie).length < 3}>OK</button>
            </form>
            {message && <p className="cc-ok">{message}</p>}
          </>
        )}
      </div>
    </div>
    </SaisieGozly>
      {entrepriseId && code && (
        <CarteFenetre key={code} entrepriseId={entrepriseId} code={code} nipRequis onFermer={() => setCode(null)}
          onFait={(m) => { setCode(null); setMessage(m); }} />
      )}
    </>
  );
}
