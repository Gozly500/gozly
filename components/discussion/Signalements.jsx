"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useT } from "@/components/LangProvider";
import { RAISONS_SIGNALEMENT } from "@/lib/chatSignalements";

// Les messages signalés par les employés, à traiter (supabase/chat_signalements.sql). Rien ne s'affiche quand il n'y en a aucun.
export default function Signalements({ entrepriseId }) {
  const { t, lang } = useT();
  const [liste, setListe] = useState([]);
  const [occupe, setOccupe] = useState(null);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    const { data, error } = await supabase
      .from("chat_signalements")
      .select("*")
      .eq("entreprise_id", entrepriseId)
      .is("traite_le", null)
      .order("created_at", { ascending: false });
    // Table absente (SQL pas encore exécuté) : on n'affiche rien.
    if (!error) setListe(data || []);
  }, [entrepriseId]);

  useEffect(() => {
    charger();
    const id = setInterval(charger, 30000);
    return () => clearInterval(id);
  }, [charger]);

  async function traiter(signalement, supprimer) {
    setOccupe(signalement.id);
    setErreur("");
    let erreurAction = null;
    // Le message part avant que le signalement soit marqué traité : c'est ce signalement qui autorise la suppression.
    if (supprimer && signalement.message_id) {
      ({ error: erreurAction } = await supabase.from("messages").delete().eq("id", signalement.message_id));
    }
    if (!erreurAction) {
      ({ error: erreurAction } = await supabase.from("chat_signalements").update({ traite_le: new Date().toISOString() }).eq("id", signalement.id));
    }
    if (erreurAction) setErreur(t("L'action a échoué."));
    await charger();
    setOccupe(null);
  }

  if (liste.length === 0) return null;

  return (
    <section className="signalements">
      <h2>{t("Messages signalés")} ({liste.length})</h2>
      {erreur && <p className="signalements-erreur">{erreur}</p>}
      {liste.map((s) => (
        <article key={s.id}>
          <div className="signalements-tete">
            <strong>{s.auteur_nom}</strong>
            <span>{t(RAISONS_SIGNALEMENT[s.raison] || "Autre")}</span>
          </div>
          <p>{s.contenu}</p>
          <small>
            {t("Signalé par")} {s.signale_par_nom} · {new Date(s.created_at).toLocaleString(lang === "en" ? "en-CA" : "fr-CA", { dateStyle: "medium", timeStyle: "short" })}
          </small>
          <div className="signalements-actions">
            {s.message_id && (
              <button className="btn-danger" disabled={occupe === s.id} onClick={() => traiter(s, true)}>{t("Supprimer le message")}</button>
            )}
            <button className="admin-icon-btn" disabled={occupe === s.id} onClick={() => traiter(s, false)}>{t("Marquer comme traité")}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
