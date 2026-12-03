"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useGestion } from "@/components/gestion/GestionShell";
import CommandeManuelleModal from "@/components/commandes/CommandeManuelleModal";
import CommandeEmployeModal from "@/components/moi/CommandeEmployeModal";
import { chargerProduitsInventaire, creerCommandeManuelle } from "@/lib/commandesNouvelle";
import { telechargerPdfCommandes } from "@/lib/exportPdf";
import EmplacementSelect from "@/components/EmplacementSelect";
import { getEmplacementSelectionne, setEmplacementSelectionne } from "@/lib/entreprise";
import { commandeDeSuccursale } from "@/lib/commandesSuccursale";
import { changerEtapeCommande, imprimerCommande, impressionActive, mettreAJourTachesCommandes, planifierSynchro } from "@/lib/commandesClient";
import { useSignalDirect } from "@/lib/useSignalDirect";
import { motAcceptee } from "@/lib/statutsWix";
import { estOuvertMaintenant } from "@/lib/horairesOuverture";
import {
  formatMontant,
  dateAujourdhui,
  decalerJour,
  bornesJour,
  heureCommande,
  libelleMode,
  filtrerParDateEffective,
  dateEffective,
  libelleRamassage,
  etatCommande,
  etapeCommande,
  libellePaiement,
  noteCommande,
} from "@/lib/commandes";
import { IconCrochet, IconDocument, IconFlecheDroite, IconFlecheGauche, IconRafraichir, IconTelecharger } from "@/components/icons/Pictogrammes";
import { useT } from "@/components/LangProvider";


const FILTRES = [
  ["toutes", "Toutes"],
  ["en_attente", "En attente"],
  ["traitee", "Traitées"],
  ["terminee", "Terminées"],
];

// Commandes pour le téléphone : une carte par commande avec le bouton de l'étape suivante
// bien visible, navigation par jour, filtres, total à préparer par produit.
export default function CommandesGestion() {
  const { t } = useT();
  const { entrepriseId, entrepriseNom } = useGestion();
  const [exportEnCours, setExportEnCours] = useState(false);
  const [date, setDate] = useState(dateAujourdhui);
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtre, setFiltre] = useState("toutes");
  const [message, setMessage] = useState(null);
  const [modal, setModal] = useState(null); // modification d'une commande manuelle
  const [nouvelle, setNouvelle] = useState(false); // formulaire de nouvelle commande
  const [imprimanteActive, setImprimanteActive] = useState(false);
  const [syncing, setSyncing] = useState(false);
  // Plusieurs succursales : on choisit celle dont on voit les commandes.
  const [emplacements, setEmplacements] = useState([]);
  const [emplacementId, setEmplacementId] = useState(null);
  const horairesRef = useRef({ emplacements: [], emplacementId: null });
  horairesRef.current = { emplacements, emplacementId };
  const dateRef = useRef(date);
  dateRef.current = date;

  const charger = useCallback(async () => {
    const { debut, fin } = bornesJour(dateRef.current);
    const { data } = await filtrerParDateEffective(
      supabase.from("commandes_en_ligne").select("*").eq("entreprise_id", entrepriseId).neq("canal", "POS"),
      debut,
      fin
    );
    setCommandes((data || []).filter((c) => commandeDeSuccursale(c, emplacementId, emplacements)).sort((a, b) => new Date(dateEffective(a)) - new Date(dateEffective(b))));
    setLoading(false);
  }, [entrepriseId, emplacementId, emplacements]);

  useEffect(() => {
    supabase
      .from("emplacements")
      .select("*")
      .eq("entreprise_id", entrepriseId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        const liste = data || [];
        setEmplacements(liste);
        if (liste.length > 1) {
          const sauve = getEmplacementSelectionne(entrepriseId);
          setEmplacementId(sauve && liste.some((e) => e.id === sauve) ? sauve : liste[0].id);
        }
      });
  }, [entrepriseId]);

  const synchroniser = useCallback(
    async ({ silencieux = false } = {}) => {
      if (!silencieux) setSyncing(true);
      let resultat = null;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const res = await fetch("/api/commandes/synchroniser", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData?.session?.access_token}` },
          body: JSON.stringify({ entrepriseId }),
        });
        const data = await res.json().catch(() => ({}));
        resultat = data;
        if (res.ok) {
          if (!silencieux) setMessage({ type: "ok", text: t("{n} commande(s) synchronisée(s).", { n: data.count }) });
          await charger();
        } else if (!silencieux) {
          setMessage({ type: "err", text: data.error || t("La synchronisation a échoué.") });
        }
      } catch {
        if (!silencieux) setMessage({ type: "err", text: t("La synchronisation a échoué.") });
      }
      if (!silencieux) setSyncing(false);
      return resultat;
    },
    [entrepriseId, charger]
  );

  useEffect(() => {
    setLoading(true);
    charger();
  }, [date, charger]);

  // Synchro Wix au montage puis aux 30 s tant que l'écran est visible.
  useEffect(() => {
    synchroniser({ silencieux: true });
    return planifierSynchro(
      () => synchroniser({ silencieux: true }),
      () => estOuvertMaintenant(horairesRef.current.emplacements, horairesRef.current.emplacementId),
      () => charger()
    );
  }, [synchroniser, charger]);

  useSignalDirect(entrepriseId && `commandes:${entrepriseId}`, () => charger());

  useEffect(() => {
    impressionActive(entrepriseId).then(setImprimanteActive);
  }, [entrepriseId]);

  // « Traiter automatiquement à l'acceptation » (colonne de commandes_traitement_copies.sql).
  const [traiterAuto, setTraiterAuto] = useState(false);
  useEffect(() => {
    supabase
      .from("entreprises")
      .select("commandes_traiter_auto")
      .eq("id", entrepriseId)
      .maybeSingle()
      .then(({ data }) => setTraiterAuto(!!data?.commandes_traiter_auto));
  }, [entrepriseId]);

  async function passerEtape(c, etape) {
    const { ok, error } = await changerEtapeCommande(entrepriseId, c.id, etape);
    if (!ok) setMessage({ type: "err", text: error });
    charger();
  }

  async function imprimer(c) {
    const { ok, error } = await imprimerCommande(entrepriseId, c.id, "manuel");
    setMessage(
      ok ? { type: "ok", text: t("Bon #{n} envoyé à l'imprimante.", { n: c.numero }) } : { type: "err", text: error || t("L'impression a échoué.") }
    );
  }

  async function retirer(c) {
    if (!window.confirm(t("Retirer la commande #{n}?", { n: c.numero }))) return;
    await supabase.from("commandes_en_ligne").delete().eq("id", c.id);
    await mettreAJourTachesCommandes(entrepriseId);
    charger();
  }

  async function exporterPdf() {
    setExportEnCours(true);
    try {
      const dateLongue = new Date(`${date}T00:00:00`).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      await telechargerPdfCommandes({ entrepriseNom, dateLabel: dateLongue, dateIso: date, commandes, totauxProduits });
    } finally {
      setExportEnCours(false);
    }
  }

  const aujourdhui = dateAujourdhui();
  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
  const valides = commandes.filter((c) => c.statut !== "CANCELED");
  const totalJour = valides.reduce((s, c) => s + Number(c.total), 0);
  const visibles = commandes.filter((c) => filtre === "toutes" || etapeCommande(c) === filtre);

  // Total à préparer par produit (même regroupement que les tâches automatiques).
  const totauxProduits = [];
  const index = new Map();
  for (const c of valides) {
    for (const it of c.items || []) {
      const options = (it.options || []).join(", ");
      const valeurs = (it.options || []).map((o) => String(o).split(": ").pop()).join(", ").toLowerCase();
      const cle = `${String(it.nom).toLowerCase()}|${valeurs}`;
      if (!index.has(cle)) {
        const ligne = { cle, nom: options ? `${it.nom} (${options})` : it.nom, quantite: 0 };
        index.set(cle, ligne);
        totauxProduits.push(ligne);
      }
      index.get(cle).quantite += Number(it.quantite) || 0;
    }
  }
  totauxProduits.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
        <h2 style={{ margin: 0 }}>{t("Commandes")}</h2>
        <button type="button" className="btn-small" onClick={() => setNouvelle(true)}>
          {t("+ Nouvelle")}
        </button>
      </div>

      <div className="moi-week-nav">
        <button className="admin-icon-btn" onClick={() => setDate((d) => decalerJour(d, -1))}>
          <IconFlecheGauche className="gozly-icon" />
        </button>
        <span className="moi-week-label" style={{ textTransform: "capitalize" }}>
          {dateLabel}
        </span>
        <button className="admin-icon-btn" onClick={() => setDate((d) => decalerJour(d, 1))}>
          <IconFlecheDroite className="gozly-icon" />
        </button>
      </div>
      {date !== aujourdhui && (
        <div style={{ textAlign: "center", marginTop: "-8px", marginBottom: "12px" }}>
          <button className="admin-icon-btn" onClick={() => setDate(aujourdhui)}>
            {t("Aujourd'hui")}
          </button>
        </div>
      )}

      <EmplacementSelect
        emplacements={emplacements}
        value={emplacementId}
        onChange={(id) => {
          setEmplacementId(id);
          setEmplacementSelectionne(entrepriseId, id);
        }}
      />

      {message && <p className={`settings-msg ${message.type}`}>{message.text}</p>}

      <div className="gestion-resume">
        <span>
          {valides.length}{" "}{t("commande")}{valides.length > 1 ? "s" : ""} · <strong>{formatMontant(totalJour)}</strong>
        </span>
        <span style={{ display: "flex", gap: "6px" }}>
          <button type="button" className="admin-icon-btn" onClick={exporterPdf} disabled={exportEnCours || commandes.length === 0}>
            {exportEnCours ? t("PDF...") : <><IconTelecharger className="gozly-icon" />{" "}{t("PDF")}</>}
          </button>
          <button type="button" className="admin-icon-btn" onClick={() => synchroniser()} disabled={syncing}>
            {syncing ? "..." : <><IconRafraichir className="gozly-icon" />{" "}{t("Actualiser")}</>}
          </button>
        </span>
      </div>

      {totauxProduits.length > 0 && (
        <details className="planning-day gestion-apreparer">
          <summary>{t("À préparer (")}{totauxProduits.length}{" "}{t("produit")}{totauxProduits.length > 1 ? "s" : ""})</summary>
          {totauxProduits.map((p) => (
            <div className="gestion-ligne-produit" key={p.cle}>
              <span>{p.nom}</span>
              <strong>{t("×")}{" "}{p.quantite}</strong>
            </div>
          ))}
        </details>
      )}

      <div className="gestion-filtres">
        {FILTRES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`admin-icon-btn${filtre === id ? " active" : ""}`}
            style={filtre === id ? { background: "rgba(122,63,224,0.35)", borderColor: "rgba(122,63,224,0.6)" } : undefined}
            onClick={() => setFiltre(id)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {loading ? (
        <p style={{ color: "var(--text-dim)" }}>{t("Chargement...")}</p>
      ) : visibles.length === 0 ? (
        <p className="chat-empty">{t("Aucune commande.")}</p>
      ) : (
        <div className="gestion-cartes">
          {visibles.map((c) => {
            const etat = etatCommande(c);
            const mode = libelleMode(c.mode);
            const paiement = libellePaiement(c);
            return (
              <div className="planning-day gestion-commande" key={c.id}>
                <div className="gestion-commande-tete">
                  <strong>
                    #{c.numero || "—"} · {libelleRamassage(c) ? t("Ramassage {x}", { x: libelleRamassage(c) }) : heureCommande(c.date_commande)}
                  </strong>
                  <span style={{ color: etat.couleur, fontWeight: 600, fontSize: "12.5px", whiteSpace: "nowrap" }}>{etat.id === "traitee" && motAcceptee(c, traiterAuto) ? t("Acceptée") : t(etat.texte)}</span>
                </div>
                {(c.client_nom || c.client_telephone) && (
                  <div className="gestion-commande-client">
                    {c.client_nom}
                    {c.client_telephone && (
                      <>
                        {c.client_nom ? " · " : ""}
                        <a href={`tel:${c.client_telephone}`} style={{ color: "inherit" }}>
                          {c.client_telephone}
                        </a>
                      </>
                    )}
                  </div>
                )}
                <div className="gestion-commande-sous">
                  {[mode, c.lieu_nom, paiement, c.source === "manuel" ? "Manuelle" : null].filter(Boolean).join(" · ")}
                </div>
                <div className="gestion-commande-items">
                  {(c.items || []).map((it, i) => (
                    <div key={i}>
                      {it.quantite}{" "}{t("×")}{" "}{it.nom}
                      {it.options?.length > 0 && <span style={{ color: "var(--text-dim)", fontSize: "12.5px" }}> ({it.options.join(", ")})</span>}
                    </div>
                  ))}
                </div>
                {noteCommande(c) && <div className="gestion-commande-note"><IconDocument className="gozly-icon" /> {noteCommande(c)}</div>}
                <div className="gestion-commande-pied">
                  <strong>{formatMontant(c.total)}</strong>
                  <div className="gestion-commande-actions">
                    {etat.id === "en_attente" && (
                      <button className="btn-small" onClick={() => passerEtape(c, "traitee")}>
                        {motAcceptee(c, traiterAuto) ? t("Accepter") : t("Traitée")}{" "}<IconFlecheDroite className="gozly-icon-inline" />
                      </button>
                    )}
                    {etat.id === "traitee" && (
                      <button className="btn-small" onClick={() => passerEtape(c, "terminee")}>
                        {t("Terminer")}{" "}<IconCrochet className="gozly-icon" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="gestion-commande-secondaire">
                  {imprimanteActive && etat.id !== "annulee" && (
                    <button className="admin-icon-btn" onClick={() => imprimer(c)}>
                      {c.imprime_le ? t("Réimprimer") : t("Imprimer")}
                    </button>
                  )}
                  {(etat.id === "traitee" || etat.id === "terminee") && (
                    <button className="admin-icon-btn" onClick={() => passerEtape(c, "en_attente")}>
                      {t("Rouvrir")}
                    </button>
                  )}
                  {c.source === "manuel" && (
                    <>
                      <button className="admin-icon-btn" onClick={() => setModal({ commande: c })}>
                        {t("Modifier")}
                      </button>
                      <button className="admin-icon-btn danger" onClick={() => retirer(c)}>
                        {t("Retirer")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {nouvelle && (
        <CommandeEmployeModal
          dateParDefaut={date}
          chargerProduits={() => chargerProduitsInventaire(entrepriseId)}
          enregistrer={(c) => creerCommandeManuelle(entrepriseId, { ...c, lieu_nom: emplacements.length > 1 ? emplacements.find((e) => e.id === emplacementId)?.nom : undefined })}
          onClose={() => setNouvelle(false)}
          onSaved={() => {
            setNouvelle(false);
            charger();
          }}
        />
      )}

      {modal && (
        <CommandeManuelleModal
          entrepriseId={entrepriseId}
          commande={modal.commande}
          lieuNom={emplacements.length > 1 ? emplacements.find((e) => e.id === emplacementId)?.nom : undefined}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            charger();
          }}
        />
      )}
    </div>
  );
}
