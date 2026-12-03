"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLangue } from "@/components/moi/LangueContext";
import { IconCrochet } from "@/components/icons/Pictogrammes";
import { useT } from "@/components/LangProvider";

export default function KioskReapproSection({ entrepriseId }) {
  const { t: tr } = useT();
  const { t } = useLangue();
  const [liste, setListe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    load();
    const interval = setInterval(() => document.visibilityState === "visible" && load(), 30000);
    return () => clearInterval(interval);
  }, [entrepriseId]);

  async function load() {
    const { data } = await supabase
      .from("demandes_reappro")
      .select("*")
      .eq("entreprise_id", entrepriseId)
      .order("created_at", { ascending: true });
    setListe(data || []);
    setLoading(false);
  }

  async function handleFait(id) {
    setBusyId(id);
    await supabase.from("demandes_reappro").delete().eq("id", id);
    setListe((l) => l.filter((item) => item.id !== id));
    setBusyId(null);
  }

  if (loading) {
    return <p style={{ color: "var(--text-dim)" }}>{t("kq.chargement")}</p>;
  }

  return (
    <div>
      <h2>{t("kq.i.titre")}</h2>
      {liste.length === 0 ? (
        <p className="panel-hint">{t("kq.i.rien")}</p>
      ) : (
        <div className="kiosk-reappro-list">
          {liste.map((item) => (
            <button
              key={item.id}
              type="button"
              className="kiosk-reappro-item"
              onClick={() => handleFait(item.id)}
              disabled={busyId === item.id}
            >
              <span className="kiosk-reappro-check"><IconCrochet className="gozly-icon" /></span>
              <span className="kiosk-reappro-nom">{item.nom}</span>
              <span className="kiosk-reappro-qte">{tr("×")}{" "}{item.quantite}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
