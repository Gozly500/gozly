"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";

const SECOURS_MS = 5 * 60 * 1000;

// Temps réel : la base envoie un simple « quelque chose a changé » (sans aucune donnée) sur le sujet donné, et l'écran relit.
// Voir supabase/reappro_temps_reel.sql. En secours : relecture à la (re)connexion, au retour sur la page et aux 5 minutes.
export function useSignalDirect(sujet, recharger) {
  const ref = useRef(recharger);
  ref.current = recharger;

  useEffect(() => {
    if (!sujet) return;
    const relire = () => document.visibilityState === "visible" && ref.current();
    // Plusieurs lignes changées d’un coup envoient plusieurs signaux : on ne relit qu’une fois.
    let attente = null;
    const signal = () => {
      clearTimeout(attente);
      attente = setTimeout(() => ref.current(), 300);
    };
    const canal = supabase
      .channel(sujet)
      .on("broadcast", { event: "change" }, signal)
      .subscribe((etat) => etat === "SUBSCRIBED" && relire());
    const secours = setInterval(relire, SECOURS_MS);
    document.addEventListener("visibilitychange", relire);
    return () => {
      clearTimeout(attente);
      clearInterval(secours);
      document.removeEventListener("visibilitychange", relire);
      supabase.removeChannel(canal);
    };
  }, [sujet]);
}
