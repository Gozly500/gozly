"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSignalDirect } from "@/lib/useSignalDirect";

const VIDE = { ecrivent: [], ecriventEmojis: [], vus: [] };

// "En train d'écrire" et "Vu" d'une conversation ouverte, en temps réel (voir supabase/chat_temps_reel.sql).
// appeler(corps) : envoie { conversationId, ecrit?, lu? } à la bonne route et renvoie sa réponse JSON.
// On ne se déclare « en train de regarder » (lu) qu'à l'ouverture, au retour et à chaque nouveau message (marquerLecture) ;
// un signal reçu ne fait que LIRE l'état (jamais d'écriture, sinon les écrans se renverraient des signaux sans fin).
export function useChatPresence(conversationId, appeler) {
  const [etat, setEtat] = useState(VIDE);
  const appelerRef = useRef(appeler);
  appelerRef.current = appeler;
  const dernierSignalRef = useRef(0);

  const demander = useCallback(
    async (corps) => {
      if (!conversationId) return;
      try {
        const data = await appelerRef.current({ conversationId, ...corps });
        if (data) setEtat({ ecrivent: data.ecrivent || [], ecriventEmojis: data.ecriventEmojis || [], vus: data.vus || [] });
      } catch {}
    },
    [conversationId]
  );

  const marquerLecture = useCallback(() => {
    if (document.visibilityState === "visible") demander({ lu: true });
  }, [demander]);

  useEffect(() => {
    setEtat(VIDE);
    dernierSignalRef.current = 0;
    if (!conversationId) return;
    marquerLecture();
    document.addEventListener("visibilitychange", marquerLecture);
    return () => document.removeEventListener("visibilitychange", marquerLecture);
  }, [conversationId, marquerLecture]);

  useSignalDirect(conversationId && `presence:${conversationId}`, () => demander({}));

  // « écrit… » expire après 15 s sans nouveau signal : on relit alors pour l'effacer.
  useEffect(() => {
    if (!etat.ecrivent.length) return;
    const t = setTimeout(() => demander({}), 16000);
    return () => clearTimeout(t);
  }, [etat, demander]);

  // À appeler à chaque frappe : n'envoie qu'un signal toutes les 8 secondes.
  const signalerEcriture = useCallback(() => {
    const maintenant = Date.now();
    if (maintenant - dernierSignalRef.current < 8000) return;
    dernierSignalRef.current = maintenant;
    demander({ ecrit: true });
  }, [demander]);

  const arreterEcriture = useCallback(() => {
    if (dernierSignalRef.current === 0) return;
    dernierSignalRef.current = 0;
    demander({ ecrit: false });
  }, [demander]);

  return { ...etat, signalerEcriture, arreterEcriture, marquerLecture };
}
