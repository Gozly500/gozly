"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { resoudreEntrepriseActive } from "@/lib/entreprise";
import { integrationsPourKiosques } from "@/lib/kiosques";
import { estVerrouille } from "@/lib/verrouNip";
import { nettoyerCode } from "@/lib/cartesCadeaux";
import CarteFenetre from "@/components/cartes/CarteFenetre";

// Scan d'une carte-cadeau depuis n'importe quel écran de l'app kiosque. Rien n'est lu tant qu'on ne scanne pas.
// Seule une rafale de touches (lecteur) compte, jamais pendant qu'un champ est actif. Le kiosque Cartes a sa propre écoute.
export default function ScanCarteGlobal() {
  const pathname = usePathname();
  const [scan, setScan] = useState(null); // { entrepriseId, code }
  const [message, setMessage] = useState(null);
  const occupe = useRef(false);
  occupe.current = !!scan;

  useEffect(() => {
    if (pathname === "/kiosque/cartes") return;
    let texte = "";
    let debut = 0;
    let dernier = 0;
    let attente = null;
    let enCours = false;

    const rafale = () => texte.length >= 6 && (dernier - debut) / texte.length < 50;

    async function ouvrir(code) {
      if (enCours) return;
      enCours = true;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const { entrepriseId } = await resoudreEntrepriseActive(supabase);
        if (!entrepriseId) return;
        const installees = await integrationsPourKiosques(supabase, entrepriseId);
        if (installees.includes("integration:cartes-cadeaux")) setScan({ entrepriseId, code });
      } finally {
        enCours = false;
      }
    }
    const terminer = () => {
      clearTimeout(attente);
      const code = rafale() ? nettoyerCode(texte) : "";
      texte = "";
      if (code) ouvrir(code);
      return !!code;
    };
    const touche = (e) => {
      if (occupe.current || estVerrouille() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable='true']")) return;
      const maintenant = Date.now();
      if (maintenant - dernier > 300) texte = "";
      if (e.key === "Enter" || e.key === "Tab") {
        if (texte && terminer()) e.preventDefault(); // sinon l'Entrée du lecteur « clique » le bouton actif
        return;
      }
      if (e.key.length !== 1) return;
      if (!texte) debut = maintenant;
      dernier = maintenant;
      texte += e.key;
      clearTimeout(attente);
      attente = setTimeout(terminer, 300); // lecteur sans Entrée
    };
    window.addEventListener("keydown", touche, true);
    return () => {
      clearTimeout(attente);
      window.removeEventListener("keydown", touche, true);
    };
  }, [pathname]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  return (
    <div className="cc-global">
      {message && <p className="cc-toast">{message}</p>}
      {scan && (
        <CarteFenetre key={scan.code} entrepriseId={scan.entrepriseId} code={scan.code} nipRequis onFermer={() => setScan(null)}
          onFait={(m) => { setScan(null); setMessage(m); }} />
      )}
    </div>
  );
}
