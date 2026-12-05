"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { annulerCommande, changerEtapeCommande, imprimerCommande, impressionActive, mettreAJourTachesCommandes, planifierSynchro } from "@/lib/commandesClient";
import { useSignalDirect } from "@/lib/useSignalDirect";
import { estOuvertMaintenant } from "@/lib/horairesOuverture";
import { supabase } from "@/lib/supabaseClient";
import { IconIntegration, IconTableauDeBord, IconCommandes } from "@/components/icons/GozlyIcons";
import CommandeManuelleModal from "@/components/commandes/CommandeManuelleModal";
import PlanificationBoite from "@/components/commandes/PlanificationBoite";
import { telechargerPdfCommandes } from "@/lib/exportPdf";
import { comparateurCommandes } from "@/lib/nomClient";
import EmplacementSelect from "@/components/EmplacementSelect";
import { getEmplacementSelectionne, setEmplacementSelectionne } from "@/lib/entreprise";
import { commandeDeSuccursale } from "@/lib/commandesSuccursale";
import { useFermerAuClicExterieur } from "@/lib/useFermerAuClicExterieur";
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
import { IconCrochet, IconDocument, IconFlecheBas, IconFlecheDroite, IconFlecheGauche, IconTelecharger, IconTroisPoints } from "@/components/icons/Pictogrammes";
import { useT } from "@/components/LangProvider";
import { loc } from "@/lib/i18n/locale";


async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

export default function CommandesSection({ entrepriseId }) {
  const { t } = useT();
  const [date, setDate] = useState(dateAujourdhui);
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState(null);
  const [filtre, setFiltre] = useState("toutes");
  // Ordre des commandes, gardé sur cet appareil : heure de ramassage, prénom ou nom de famille.
  const [tri, setTri] = useState("ramassage");
  const [triOuvert, setTriOuvert] = useState(false);
  const triRef = useRef(null);
  useFermerAuClicExterieur(triRef, triOuvert, () => setTriOuvert(false));
  useEffect(() => {
    try {
      const sauve = window.localStorage.getItem("gozly_cmd_tri_dashboard");
      if (sauve === "prenom" || sauve === "famille") setTri(sauve);
    } catch {}
  }, []);
  function choisirTri(id) {
    setTri(id);
    setTriOuvert(false);
    try {
      window.localStorage.setItem("gozly_cmd_tri_dashboard", id);
    } catch {}
  }
  const [vue, setVue] = useState("apercu"); // "apercu" ou "commandes"
  // Boîte "Planification" (Modules > Commandes en ligne) : seulement si
  // le réglage est activé ET que le module Tâches est actif.
  const [planifActive, setPlanifActive] = useState(false);
  const [premierJourDimanche, setPremierJourDimanche] = useState(false);
  const [modal, setModal] = useState(null);
  const [imprimanteActive, setImprimanteActive] = useState(false);
  const [entrepriseNom, setEntrepriseNom] = useState("");
  const [exportEnCours, setExportEnCours] = useState(false);
  const [exportOuvert, setExportOuvert] = useState(false);
  // Plusieurs succursales : on choisit celle dont on voit les commandes.
  const [emplacements, setEmplacements] = useState([]);
  const [emplacementId, setEmplacementId] = useState(null);
  const horairesRef = useRef({ emplacements: [], emplacementId: null });
  horairesRef.current = { emplacements, emplacementId };
  const exportRef = useRef(null);
  useFermerAuClicExterieur(exportRef, exportOuvert, () => setExportOuvert(false));
  const dateRef = useRef(date);
  dateRef.current = date;

  const charger = useCallback(async () => {
    const { debut, fin } = bornesJour(dateRef.current);
    const { data } = await filtrerParDateEffective(
      supabase.from("commandes_en_ligne").select("*").eq("entreprise_id", entrepriseId).neq("canal", "POS"),
      debut,
      fin
    );
    // Ordre chronologique du ramassage (ou de la commande s'il n'y a pas de ramassage).
    setCommandes((data || []).filter((c) => commandeDeSuccursale(c, emplacementId, emplacements)).sort((a, b) => new Date(dateEffective(a)) - new Date(dateEffective(b))));
    setLoading(false);
  }, [entrepriseId, emplacementId, emplacements]);

  const synchroniser = useCallback(
    async ({ silencieux = false } = {}) => {
      if (!silencieux) setSyncing(true);
      let resultat = null;
      try {
        const res = await fetch("/api/commandes/synchroniser", {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({ entrepriseId }),
        });
        const data = await res.json();
        resultat = data;
        if (!res.ok) {
          // La synchro automatique reste muette (ex: Wix pas connecté, mais
          // des commandes manuelles à afficher) ; seul le bouton montre l'erreur.
          if (!silencieux) {
            setSyncMsg({
              type: "err",
              text: `${data.error || t("La synchronisation a échoué.")}${data.detail ? ` [${data.detail}]` : ""}`,
            });
          }
        } else {
          setSyncMsg(silencieux ? null : { type: "ok", text: t("{n} commande(s) synchronisée(s) depuis Wix.", { n: data.count }) });
          await charger();
        }
      } catch {
        if (!silencieux) setSyncMsg({ type: "err", text: t("La synchronisation a échoué.") });
      }
      if (!silencieux) setSyncing(false);
      return resultat;
    },
    [entrepriseId, charger]
  );

  // Au changement de jour : relit la table (instantané).
  useEffect(() => {
    setLoading(true);
    charger();
  }, [date, charger]);

  // Au montage : synchronise tout de suite, puis aux 30 s tant que la page
  // est visible (pas de sync pour un onglet en arrière-plan).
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

  useEffect(() => {
    impressionActive(entrepriseId).then(setImprimanteActive);

    Promise.all([
      supabase.from("entreprises").select("nom, commandes_planning_integre, premier_jour_semaine").eq("id", entrepriseId).maybeSingle(),
      supabase.from("modules_actifs").select("module").eq("entreprise_id", entrepriseId).eq("module", "planning"),
    ]).then(([{ data: entreprise }, { data: modules }]) => {
      setPlanifActive(!!entreprise?.commandes_planning_integre && (modules || []).length > 0);
      setPremierJourDimanche(entreprise?.premier_jour_semaine === "dimanche");
      setEntrepriseNom(entreprise?.nom || "");
    });
  }, [entrepriseId]);

  async function imprimer(c) {
    const { ok, error } = await imprimerCommande(entrepriseId, c.id, "manuel");
    setSyncMsg(
      ok
        ? { type: "ok", text: t("Bon de la commande #{n} envoyé à l'imprimante.", { n: c.numero }) }
        : { type: "err", text: error || t("L'impression a échoué.") }
    );
  }

  async function passerEtape(c, etape) {
    const { ok, error } = await changerEtapeCommande(entrepriseId, c.id, etape);
    if (!ok) setSyncMsg({ type: "err", text: error });
    charger();
  }

  // Commande en ligne : l'annulation n'existe que dans Gozly (Wix reste intact). Rétablir la remet comme avant.
  async function annuler(c, annulee) {
    if (annulee && !window.confirm(t("Annuler la commande #{n}? Elle est aussi annulée chez Wix (sans courriel au client). L'annulation ne rembourse pas : si elle est payée, rembourse le client dans Wix.", { n: c.numero }))) return;
    const { ok, error } = await annulerCommande(entrepriseId, c.id, annulee);
    if (!ok) setSyncMsg({ type: "err", text: error });
    charger();
  }

  async function retirer(c) {
    if (!window.confirm(t("Retirer la commande #{n}?", { n: c.numero }))) return;
    await supabase.from("commandes_en_ligne").delete().eq("id", c.id);
    await mettreAJourTachesCommandes(entrepriseId);
    charger();
  }

  const dateLabelPdf = () => new Date(`${date}T00:00:00`).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // « Journée complète » : toutes les commandes. « À ce moment » : seulement celles pas encore terminées, et leurs produits.
  async function exporterPdf(restantes) {
    setExportEnCours(true);
    try {
      const choisies = restantes ? valides.filter((c) => etapeCommande(c) === "en_attente" || etapeCommande(c) === "traitee") : valides;
      const heure = new Date().toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" });
      await telechargerPdfCommandes({
        entrepriseNom,
        dateLabel: restantes ? `${dateLabelPdf()} (à ${heure})` : dateLabelPdf(),
        dateIso: restantes ? `${date}-restantes` : date,
        titre: restantes ? "Commandes restantes" : "Commandes du jour",
        commandes: [...choisies].sort(comparateurCommandes(tri, dateEffective)),
        totauxProduits: totaliser(choisies),
      });
    } finally {
      setExportEnCours(false);
    }
  }

  const aujourdhui = dateAujourdhui();
  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString(loc(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const visibles = commandes.filter((c) => filtre === "toutes" || etapeCommande(c) === filtre).sort(comparateurCommandes(tri, dateEffective));
  const valides = commandes.filter((c) => c.statut !== "CANCELED");

  // Total à préparer par produit (nom + valeurs d'options) pour la page Aperçu,
  // même regroupement que les tâches automatiques.
  function totaliser(liste) {
    const totaux = [];
    const index = new Map();
    for (const c of liste) {
      for (const it of c.items || []) {
        const options = (it.options || []).join(", ");
        const valeurs = (it.options || []).map((o) => String(o).split(": ").pop()).join(", ").toLowerCase();
        const cle = `${String(it.nom).toLowerCase()}|${valeurs}`;
        if (!index.has(cle)) {
          const ligne = { cle, nom: options ? `${it.nom} (${options})` : it.nom, quantite: 0 };
          index.set(cle, ligne);
          totaux.push(ligne);
        }
        index.get(cle).quantite += Number(it.quantite) || 0;
      }
    }
    return totaux.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  }
  const totauxProduits = totaliser(valides);
  const totalJour = valides.reduce((sum, c) => sum + Number(c.total), 0);

  return (
    <div className={planifActive ? "cmd-avec-planif" : undefined}>
      <div className="cmd-principal">
      <EmplacementSelect
        emplacements={emplacements}
        value={emplacementId}
        onChange={(id) => {
          setEmplacementId(id);
          setEmplacementSelectionne(entrepriseId, id);
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "16px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2>{t("Commandes")}</h2>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button className="submit-btn" onClick={() => setModal({ commande: null })}>
            {t("+ Nouvelle commande")}
          </button>
          <div className="account-wrap" ref={exportRef}>
            <button className="admin-icon-btn" onClick={() => setExportOuvert((v) => !v)} disabled={exportEnCours || commandes.length === 0}>
              {exportEnCours ? t("PDF...") : <><IconTelecharger className="gozly-icon" />{" "}{t("Exporter")}{" "}<IconFlecheBas className="gozly-icon-inline" /></>}
            </button>
            {exportOuvert && (
              <div className="account-dropdown open">
                {[
                  [false, "Journée complète"],
                  [true, "À ce moment"],
                ].map(([restantes, libelle]) => (
                  <button
                    key={libelle}
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      setExportOuvert(false);
                      exporterPdf(restantes);
                    }}
                  >
                    {t(libelle)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="admin-icon-btn" onClick={() => synchroniser()} disabled={syncing}>
            <IconIntegration className="gozly-icon" /> {syncing ? t("Synchronisation...") : t("Synchroniser Wix")}
          </button>
        </div>
      </div>

      {syncMsg && <p className={`settings-msg ${syncMsg.type}`}>{syncMsg.text}</p>}

      <div className="settings-nav horaire-tabs-sticky" style={{ flexDirection: "row", width: "fit-content" }}>
        {[
          { id: "apercu", label: "Aperçu", Icone: IconTableauDeBord },
          { id: "commandes", label: "Commandes", Icone: IconCommandes },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`settings-nav-item${vue === tab.id ? " active" : ""}`}
            onClick={() => setVue(tab.id)}
          >
            <span className="icon">
              <tab.Icone className="gozly-icon" />
            </span>{" "}
            {t(tab.label)}
          </button>
        ))}
      </div>

      <div className="planning-week-nav">
        <button className="admin-icon-btn" onClick={() => setDate((d) => decalerJour(d, -1))}>
          <IconFlecheGauche className="gozly-icon" />{" "}{t("Jour précédent")}
        </button>
        <span className="planning-week-label" style={{ textTransform: "capitalize" }}>
          {dateLabel}
          {date !== aujourdhui && (
            <button className="admin-icon-btn" style={{ marginLeft: "10px" }} onClick={() => setDate(aujourdhui)}>
              {t("Aujourd'hui")}
            </button>
          )}
        </span>
        <button className="admin-icon-btn" onClick={() => setDate((d) => decalerJour(d, 1))}>
          {t("Jour suivant")}{" "}<IconFlecheDroite className="gozly-icon" />
        </button>
      </div>

      {loading ? (
        <p style={{ color: "var(--text-dim)" }}>{t("Chargement...")}</p>
      ) : commandes.length === 0 ? (
        <div className="admin-list" style={{ maxWidth: "700px" }}>
          <div className="admin-empty">{t("Aucune commande ce jour-là.")}</div>
        </div>
      ) : vue === "apercu" ? (
        <>
          <div className="admin-list" style={{ maxWidth: "500px", marginBottom: "16px" }}>
            <div className="admin-row">
              <div className="admin-row-main">
                <div className="admin-row-title">{t("Commandes")}</div>
              </div>
              <div className="admin-row-controls">{valides.length}</div>
            </div>
            <div className="admin-row">
              <div className="admin-row-main">
                <div className="admin-row-title">{t("Total (sans les annulées)")}</div>
              </div>
              <div className="admin-row-controls" style={{ fontWeight: 700 }}>
                {formatMontant(totalJour)}
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px", maxWidth: "700px", marginBottom: "24px" }}>
            {[
              ["en_attente", "En attente"],
              ["traitee", "Traitées"],
              ["terminee", "Terminées"],
              ["annulee", "Annulées"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="settings-section"
                style={{ margin: 0, padding: "14px 16px", textAlign: "left", cursor: "pointer", color: "inherit", font: "inherit" }}
                onClick={() => {
                  setFiltre(id);
                  setVue("commandes");
                }}
              >
                <div style={{ fontSize: "26px", fontWeight: 700 }}>{commandes.filter((c) => etapeCommande(c) === id).length}</div>
                <div className="section-hint" style={{ margin: 0 }}>
                  {t(label)}
                </div>
              </button>
            ))}
          </div>

          <h3 style={{ marginBottom: "10px" }}>{t("À préparer ce jour-là")}</h3>
          {totauxProduits.length === 0 ? (
            <div className="admin-list" style={{ maxWidth: "700px" }}>
              <div className="admin-empty">{t("Aucun produit à préparer.")}</div>
            </div>
          ) : (
            <div className="admin-list" style={{ maxWidth: "700px" }}>
              {totauxProduits.map((p) => (
                <div className="admin-row" key={p.cle}>
                  <div className="admin-row-main">
                    <div className="admin-row-title">{p.nom}</div>
                  </div>
                  <div className="admin-row-controls" style={{ fontWeight: 700 }}>
                    {t("×")}{" "}{p.quantite}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
            {[
              ["toutes", "Toutes"],
              ["en_attente", "En attente"],
              ["traitee", "Acceptées"],
              ["terminee", "Terminées"],
            ].map(([id, label]) => (
              <button
                key={id}
                className={`admin-icon-btn${filtre === id ? " active" : ""}`}
                style={filtre === id ? { background: "rgba(122,63,224,0.35)", borderColor: "rgba(122,63,224,0.6)" } : undefined}
                onClick={() => setFiltre(id)}
              >
                {t(label)}
              </button>
            ))}
            <div className="account-wrap" ref={triRef}>
              <button type="button" className="admin-icon-btn" aria-label={t("Trier les commandes")} aria-expanded={triOuvert} onClick={() => setTriOuvert((v) => !v)}>
                <IconTroisPoints width="20" height="20" aria-hidden="true" />
              </button>
              {triOuvert && (
                <div className="account-dropdown open">
                  {[
                    ["ramassage", "Heure de ramassage"],
                    ["prenom", "Prénom"],
                    ["famille", "Nom de famille"],
                  ].map(([id, libelle]) => (
                    <button key={id} type="button" className="menu-item" aria-pressed={tri === id} onClick={() => choisirTri(id)}>
                      {t(libelle)} {tri === id && <IconCrochet className="gozly-icon" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="admin-list" style={{ maxWidth: "700px" }}>
            {visibles.length === 0 && <div className="admin-empty">{t("Aucune commande dans ce filtre.")}</div>}
            {visibles.map((c) => {
              const etat = etatCommande(c);
              const mode = libelleMode(c.mode);
              const paiement = libellePaiement(c);
              return (
                <div className="admin-row" key={c.id} style={{ alignItems: "flex-start" }}>
                  <div className="admin-row-main">
                    <div className="admin-row-title">
                      #{c.numero || "—"} · {libelleRamassage(c) ? t("Ramassage {x}", { x: libelleRamassage(c) }) : heureCommande(c.date_commande)}
                      {c.client_nom ? ` · ${c.client_nom}` : ""}
                      {c.client_telephone ? ` · ${c.client_telephone}` : ""}
                    </div>
                    <div className="admin-row-sub" style={{ marginBottom: "6px" }}>
                      <span style={{ color: etat.couleur, fontWeight: 600 }}>{t(etat.id === "traitee" ? "Acceptée" : etat.texte)}</span>
                      {mode && ` · ${mode}`}
                      {c.lieu_nom && ` · ${c.lieu_nom}`}
                      {paiement && ` · ${paiement}`}
                      {c.source === "manuel" && t(" · Manuelle")}
                      {c.modifiee_gozly && ` · ${t("Modifiée ici")}`}
                    </div>
                    {(c.items || []).map((it, i) => (
                      <div key={i} style={{ fontSize: "13.5px" }}>
                        {it.quantite}{" "}{t("×")}{" "}{it.nom}
                        {it.options?.length > 0 && (
                          <span style={{ color: "var(--text-dim)", fontSize: "12.5px" }}> ({it.options.join(", ")})</span>
                        )}
                      </div>
                    ))}
                    {noteCommande(c) && <div style={{ fontSize: "13px", marginTop: "6px", color: "#ffd479" }}><IconDocument className="gozly-icon" /> {noteCommande(c)}</div>}
                  </div>
                  <div className="admin-row-controls" style={{ flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                    <span style={{ fontWeight: 700 }}>{formatMontant(c.total)}</span>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {etat.id === "en_attente" && (
                        <button className="admin-icon-btn" onClick={() => passerEtape(c, "traitee")}>
                          {t("Traitée")}
                        </button>
                      )}
                      {etat.id === "traitee" && (
                        <button className="admin-icon-btn" onClick={() => passerEtape(c, "terminee")}>
                          {t("Terminer")}
                        </button>
                      )}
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
                      {c.source === "manuel" ? (
                        <>
                          <button className="admin-icon-btn" onClick={() => setModal({ commande: c })}>
                            {t("Modifier")}
                          </button>
                          <button className="admin-icon-btn danger" onClick={() => retirer(c)}>
                            {t("Retirer")}
                          </button>
                        </>
                      ) : etat.id === "annulee" ? (
                        <button className="admin-icon-btn" onClick={() => annuler(c, false)}>
                          {t("Rétablir")}
                        </button>
                      ) : (
                        <>
                          <button className="admin-icon-btn" onClick={() => setModal({ commande: c })}>
                            {t("Modifier")}
                          </button>
                          <button className="admin-icon-btn danger" onClick={() => annuler(c, true)}>
                            {t("Annuler la commande")}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      </div>

      {planifActive && (
        <PlanificationBoite
          entrepriseId={entrepriseId}
          date={date}
          onChangerDate={setDate}
          versionCommandes={commandes.length}
          premierJourDimanche={premierJourDimanche}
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
