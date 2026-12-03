"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { IconIntegration } from "@/components/icons/GozlyIcons";
import { IconFlecheBas } from "@/components/icons/Pictogrammes";
import DiagnosticWixModal from "@/components/inventaire/DiagnosticWixModal";
import PageIA from "@/components/settings/PageIA";
import EnteteIntegration from "@/components/settings/EnteteIntegration";
import MagasinIntegrations from "@/components/settings/MagasinIntegrations";
import { catalogue } from "@/lib/integrationsCatalogue";
import CartesListe from "@/components/cartes/CartesListe";
import PageAppTierce from "@/components/settings/PageAppTierce";
import { useT } from "@/components/LangProvider";

const STOCKAGES = {
  microsoft: { nom: "OneDrive" },
  google: { nom: "Google Drive" },
};

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
}

// vue : "magasin" ou l'id d'une intégration installée (wix, onedrive, google-drive, nethris, ia-assistants) : chacune a sa page.
export default function IntegrationsSection({ entrepriseId, vue = "magasin", installees = [], onInstaller, onRetirer, onOuvrir }) {
  const [supportWixOuvert, setSupportWixOuvert] = useState(false); // « Outils de support » de Wix (caché tant qu'on n'en a pas besoin)
  const [diagWixOuvert, setDiagWixOuvert] = useState(false);
  const { t } = useT();

  const [statut, setStatut] = useState("chargement"); // "chargement" | "deconnecte" | "en_attente" | "connecte"
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [autreBoutique, setAutreBoutique] = useState(null); // une autre boutique en ligne (Shopify) déjà connectée : bloque la connexion de Wix
  const [deconnexionOuverte, setDeconnexionOuverte] = useState(false);
  const [nbWix, setNbWix] = useState({ produits: 0, commandes: 0 });
  const pollRef = useRef(null);
  // Autres dashboards de l'utilisateur qui ont déjà Wix connecté (même site, plusieurs succursales).
  const [autresDashboards, setAutresDashboards] = useState([]);

  const [nethrisStatut, setNethrisStatut] = useState("chargement"); // "chargement" | "deconnecte" | "connecte"
  const [nethrisBusy, setNethrisBusy] = useState(false);
  const [nethrisMsg, setNethrisMsg] = useState(null);
  const [nethrisModalOuvert, setNethrisModalOuvert] = useState(false);
  const [nethrisForm, setNethrisForm] = useState({ codeEntreprise: "", codeUtilisateur: "", motDePasse: "" });

  // Stockage (OneDrive = "microsoft", Google Drive = "google") : etat = "chargement" | "deconnecte" | "connecte" | "a_reconnecter"
  const [stock, setStock] = useState({ microsoft: { etat: "chargement" }, google: { etat: "chargement" } });
  const [stockBusy, setStockBusy] = useState({});
  const [stockMsg, setStockMsg] = useState({});

  useEffect(() => {
    if (!entrepriseId) return;
    charger();
    chargerNethris();
    chargerStockage();
    return () => clearInterval(pollRef.current);
  }, [entrepriseId]);

  // Retour de la page de connexion Microsoft/Google (?stockage=ok|annule|erreur&fournisseur=...) : on rouvre la bonne catégorie et on dit comment ça s'est passé.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resultat = params.get("stockage");
    if (!resultat) return;
    const fournisseur = STOCKAGES[params.get("fournisseur")] ? params.get("fournisseur") : "microsoft";
    const nom = STOCKAGES[fournisseur].nom;
    definirMsgStockage(
      fournisseur,
      resultat === "ok"
        ? { type: "ok", text: t("{nom} est connecté.", { nom }) }
        : resultat === "annule"
        ? { type: "err", text: t("Connexion à {nom} annulée.", { nom }) }
        : { type: "err", text: t("La connexion a échoué.") }
    );
    params.delete("fournisseur");
    params.delete("stockage");
    params.delete("onglet");
    const reste = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (reste ? `?${reste}` : ""));
  }, []);

  function definirMsgStockage(fournisseur, msg) {
    setStockMsg((cur) => ({ ...cur, [fournisseur]: msg }));
  }

  function definirOccupeStockage(fournisseur, valeur) {
    setStockBusy((cur) => ({ ...cur, [fournisseur]: valeur }));
  }

  async function chargerStockage() {
    try {
      const res = await fetch(`/api/stockage/statut?entrepriseId=${entrepriseId}`, { headers: await authHeaders() });
      const data = await res.json();
      const suivant = {};
      for (const fournisseur of Object.keys(STOCKAGES)) {
        const c = data.connexions?.[fournisseur];
        suivant[fournisseur] = c
          ? {
              etat: c.statut === "connecte" ? "connecte" : "a_reconnecter",
              email: c.email,
              frequence: c.exportTemperatures,
              dernierExport: c.dernierExport,
              erreur: c.erreur,
            }
          : { etat: "deconnecte" };
      }
      setStock(suivant);
    } catch {
      setStock({ microsoft: { etat: "deconnecte" }, google: { etat: "deconnecte" } });
    }
  }

  async function handleConnecterStockage(fournisseur) {
    definirOccupeStockage(fournisseur, true);
    definirMsgStockage(fournisseur, null);
    try {
      const res = await fetch(`/api/stockage/${fournisseur}/connecter`, {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId }),
      });
      const data = await res.json();
      if (!res.ok || !data.lien) {
        definirMsgStockage(fournisseur, { type: "err", text: data.error || t("La connexion a échoué.") });
        definirOccupeStockage(fournisseur, false);
        return;
      }
      window.location.href = data.lien;
    } catch {
      definirMsgStockage(fournisseur, { type: "err", text: t("La connexion a échoué.") });
      definirOccupeStockage(fournisseur, false);
    }
  }

  async function handleDeconnecterStockage(fournisseur) {
    definirOccupeStockage(fournisseur, true);
    definirMsgStockage(fournisseur, null);
    try {
      await fetch("/api/stockage/deconnecter", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId, fournisseur }),
      });
      setStock((cur) => ({ ...cur, [fournisseur]: { etat: "deconnecte" } }));
      definirMsgStockage(fournisseur, { type: "ok", text: t("{nom} est déconnecté.", { nom: STOCKAGES[fournisseur].nom }) });
    } catch {
      definirMsgStockage(fournisseur, { type: "err", text: t("La déconnexion a échoué.") });
    }
    definirOccupeStockage(fournisseur, false);
  }

  async function chargerNethris() {
    try {
      const res = await fetch(`/api/paie/nethris/statut?entrepriseId=${entrepriseId}`, { headers: await authHeaders() });
      const data = await res.json();
      setNethrisStatut(data.connecte ? "connecte" : "deconnecte");
    } catch {
      setNethrisStatut("deconnecte");
    }
  }

  async function handleConnecterNethris(e) {
    e.preventDefault();
    setNethrisBusy(true);
    setNethrisMsg(null);

    try {
      const res = await fetch("/api/paie/nethris/connecter", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ ...nethrisForm, entrepriseId }),
      });
      const data = await res.json();

      if (!res.ok) {
        setNethrisMsg({ type: "err", text: data.error || t("La connexion a échoué.") });
      } else {
        setNethrisStatut("connecte");
        setNethrisForm({ codeEntreprise: "", codeUtilisateur: "", motDePasse: "" });
        setNethrisModalOuvert(false);
      }
    } catch {
      setNethrisMsg({ type: "err", text: t("La connexion a échoué.") });
    }
    setNethrisBusy(false);
  }

  async function handleDeconnecterNethris() {
    setNethrisBusy(true);
    setNethrisMsg(null);

    try {
      await fetch("/api/paie/nethris/deconnecter", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId }),
      });
      setNethrisStatut("deconnecte");
      setNethrisMsg({ type: "ok", text: t("Nethris est déconnecté.") });
    } catch {
      setNethrisMsg({ type: "err", text: t("La déconnexion a échoué.") });
    }
    setNethrisBusy(false);
  }

  async function charger() {
    try {
      const res = await fetch(`/api/wix/statut?entrepriseId=${entrepriseId}`, { headers: await authHeaders() });
      const data = await res.json();
      setStatut(data.connecte ? "connecte" : data.enAttente ? "en_attente" : "deconnecte");
      setAutreBoutique(data.autreBoutique || null);
      if (data.enAttente) demarrerSurveillance();
      if (!data.connecte && !data.enAttente) chargerAutresDashboards();
    } catch {
      setStatut("deconnecte");
    }
  }

  async function chargerAutresDashboards() {
    try {
      const res = await fetch("/api/wix/autres-connexions", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId }),
      });
      const data = await res.json();
      setAutresDashboards(data.entreprises || []);
    } catch {
      setAutresDashboards([]);
    }
  }

  // Réutilise l'installation Wix d'un autre dashboard (même site Wix, autre succursale).
  async function handleUtiliserMemeConnexion(depuisEntrepriseId) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/wix/copier-connexion", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId, depuisEntrepriseId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: `${data.error || "La connexion a échoué."}${data.detail ? ` [${data.detail}]` : ""}` });
      } else {
        setStatut("connecte");
      }
    } catch {
      setMsg({ type: "err", text: t("La connexion a échoué.") });
    }
    setBusy(false);
  }

  function demarrerSurveillance() {
    clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      const res = await fetch(`/api/wix/statut?entrepriseId=${entrepriseId}`, { headers: await authHeaders() });
      const data = await res.json();
      if (data.connecte) {
        setStatut("connecte");
        clearInterval(pollRef.current);
      }
    }, 4000);
  }

  async function handleConnecter() {
    setBusy(true);
    setMsg(null);

    try {
      const res = await fetch("/api/wix/connecter", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId }),
      });
      const data = await res.json();

      if (!res.ok || !data.lienInstallation) {
        setMsg({ type: "err", text: data.error || t("La connexion a échoué.") });
        setBusy(false);
        return;
      }

      window.open(data.lienInstallation, "_blank", "noopener,noreferrer");
      setStatut("en_attente");
      demarrerSurveillance();
    } catch {
      setMsg({ type: "err", text: t("La connexion a échoué.") });
    }
    setBusy(false);
  }

  // Déconnecter une connexion Wix active : on demande d'abord quoi faire de ce qui vient de Wix (garder ou supprimer).
  async function demanderDeconnexion() {
    setMsg(null);
    const compte = async (table) => {
      const { count } = await supabase.from(table).select("id", { count: "exact", head: true }).eq("entreprise_id", entrepriseId).eq("source", "wix");
      return count || 0;
    };
    try {
      setNbWix({ produits: await compte("produits_inventaire"), commandes: await compte("commandes_en_ligne") });
    } catch {}
    setDeconnexionOuverte(true);
  }

  async function handleDeconnecter(donnees) {
    setDeconnexionOuverte(false);
    setBusy(true);
    setMsg(null);
    clearInterval(pollRef.current);

    try {
      await fetch("/api/wix/deconnecter", {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ entrepriseId, donnees }),
      });
      setStatut("deconnecte");
      setMsg({ type: "ok", text: t("Wix est déconnecté.") });
    } catch {
      setMsg({ type: "err", text: t("La déconnexion a échoué.") });
    }
    setBusy(false);
  }

  function renderWix() {
    return (
      <div>
        {deconnexionOuverte && (
          <div className="modal-overlay" onClick={() => setDeconnexionOuverte(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h3>{t("Déconnecter Wix")}</h3>
                <button className="admin-icon-btn" onClick={() => setDeconnexionOuverte(false)}>
                  {t("Annuler")}
                </button>
              </div>
              <p className="section-hint" style={{ marginBottom: "14px" }}>
                {t("Que faire des produits et des commandes qui viennent de Wix ({p} produit(s), {c} commande(s)) ?", { p: nbWix.produits, c: nbWix.commandes })}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <button type="button" className="submit-btn" onClick={() => handleDeconnecter("garder")}>
                  {t("Les garder")}
                </button>
                <button type="button" className="admin-icon-btn danger" onClick={() => handleDeconnecter("supprimer")}>
                  {t("Tout supprimer")}
                </button>
              </div>
              <p className="section-hint" style={{ marginTop: "12px" }}>
                {t("Les garder : les produits deviennent des produits Gozly ordinaires. Tout supprimer : produits, catégories, commandes et journées de ventes importés de Wix.")}
              </p>
            </div>
          </div>
        )}
        <EnteteIntegration id="wix" etat={statut === "chargement" ? null : statut} />

        <div className="corps-integration">
          {statut === "chargement" && <p className="section-hint">{t("Vérification du statut...")}</p>}

          {statut === "deconnecte" && (
            <>
              <p className="section-hint">
                {t("Connecte ton compte Wix pour lire l'inventaire de ta boutique Wix Stores directement dans Gozly.")}
              </p>
              {autreBoutique && (
                <p className="settings-msg err">
                  {t("{autre} est déjà connecté à ce dashboard. Une seule boutique en ligne à la fois : déconnecte {autre} avant de connecter Wix.", { autre: autreBoutique })}
                </p>
              )}
              <button type="button" className="submit-btn" onClick={handleConnecter} disabled={busy || !!autreBoutique}>
                {busy ? "..." : t("Connecter Wix")}
              </button>

              {!autreBoutique && autresDashboards.length > 0 && (
                <div style={{ marginTop: "18px" }}>
                  <p className="section-hint">
                    {t("Ce site Wix est déjà connecté à un autre de tes dashboards (ex: l'autre département)? Réutilise la même connexion, sans réinstaller l'app.")}
                  </p>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {autresDashboards.map((e) => (
                      <button key={e.id} type="button" className="admin-icon-btn" onClick={() => handleUtiliserMemeConnexion(e.id)} disabled={busy}>
                        {t("Utiliser la connexion de «")}{" "}{e.nom} »
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {statut === "en_attente" && (
            <>
              <p className="section-hint">
                {t("En attente de la fin de l'installation sur Wix... Reviens ici une fois l'installation terminée, cette page se met à jour automatiquement.")}
              </p>
              <button type="button" className="admin-icon-btn" onClick={handleConnecter} disabled={busy}>
                {busy ? "..." : t("Réessayer / ouvrir le lien à nouveau")}
              </button>
              <button type="button" className="admin-icon-btn danger" onClick={() => handleDeconnecter()} disabled={busy}>
                {t("Annuler")}
              </button>
            </>
          )}

          {statut === "connecte" && (
            <>
              <button type="button" className="admin-icon-btn danger" onClick={demanderDeconnexion} disabled={busy}>
                {busy ? "..." : t("Déconnecter")}
              </button>

              <div style={{ marginTop: "18px" }}>
                <button type="button" className="outils-support-toggle" aria-expanded={supportWixOuvert} onClick={() => setSupportWixOuvert((v) => !v)}>
                  {t("Outils de support")}
                  <span className={`param-nav-fleche${supportWixOuvert ? " ouvert" : ""}`}>
                    <IconFlecheBas className="gozly-icon-inline" />
                  </span>
                </button>
                {supportWixOuvert && (
                  <div className="outils-support-corps">
                    <p className="section-hint">{t("À utiliser seulement si un produit Wix manque ou si la synchronisation se comporte bizarrement, de préférence avec le support Gozly.")}</p>
                    <button type="button" className="admin-icon-btn" onClick={() => setDiagWixOuvert(true)}>
                      {t("Diagnostic Wix")}
                    </button>
                  </div>
                )}
              </div>
              {diagWixOuvert && <DiagnosticWixModal entrepriseId={entrepriseId} onClose={() => setDiagWixOuvert(false)} />}
            </>
          )}

          {msg && <p className={`settings-msg ${msg.type}`}>{msg.text}</p>}
        </div>
      </div>
    );
  }

  function renderNethris() {
    return (
      <div>
        <EnteteIntegration id="nethris" etat={nethrisStatut === "chargement" ? null : nethrisStatut} />

        <div className="corps-integration">
          {nethrisStatut === "chargement" && <p className="section-hint">{t("Vérification du statut...")}</p>}

          {nethrisStatut === "deconnecte" && (
            <>
              <p className="section-hint">{t("Connecte ton utilisateur de services Nethris pour envoyer la feuille de temps automatiquement.")}</p>
              <button type="button" className="submit-btn" onClick={() => setNethrisModalOuvert(true)}>
                {t("Connecter Nethris")}
              </button>
            </>
          )}

          {nethrisStatut === "connecte" && (
            <>
              <p className="section-hint">{t("Nethris est connecté.")}</p>
              <button type="button" className="admin-icon-btn danger" onClick={handleDeconnecterNethris} disabled={nethrisBusy}>
                {nethrisBusy ? "..." : t("Déconnecter")}
              </button>
            </>
          )}

          {nethrisMsg && <p className={`settings-msg ${nethrisMsg.type}`}>{nethrisMsg.text}</p>}
        </div>
      </div>
    );
  }

  function renderStockage(fournisseur) {
    const nom = STOCKAGES[fournisseur].nom;
    const od = stock[fournisseur] || { etat: "chargement" };
    const occupe = !!stockBusy[fournisseur];
    const msg = stockMsg[fournisseur];
    return (
      <div>
        <EnteteIntegration id={fournisseur === "google" ? "google-drive" : "onedrive"} etat={od.etat === "chargement" ? null : od.etat} />

        <div className="corps-integration">
          {od.etat === "chargement" && <p className="section-hint">{t("Vérification du statut...")}</p>}

          {od.etat === "deconnecte" && (
            <>
              <p className="section-hint">
                {t("Connecte ton {nom} pour que Gozly y dépose automatiquement tes fiches de température (un fichier Excel par semaine ou par mois, dans un dossier « Gozly »). Tu gardes ainsi tes fiches même après leur suppression de Gozly.", { nom })}
              </p>
              <button type="button" className="submit-btn" onClick={() => handleConnecterStockage(fournisseur)} disabled={occupe}>
                {occupe ? "..." : t("Connecter {nom}", { nom })}
              </button>
            </>
          )}

          {od.etat === "a_reconnecter" && (
            <>
              <p className="section-hint">{od.erreur || t("La connexion à {nom} a expiré : reconnecte ton compte.", { nom })}</p>
              <button type="button" className="submit-btn" onClick={() => handleConnecterStockage(fournisseur)} disabled={occupe}>
                {occupe ? "..." : t("Reconnecter {nom}", { nom })}
              </button>{" "}
              <button type="button" className="admin-icon-btn danger" onClick={() => handleDeconnecterStockage(fournisseur)} disabled={occupe}>
                {t("Déconnecter")}
              </button>
            </>
          )}

          {od.etat === "connecte" && (
            <>
              {od.email && <p className="section-hint">{t("Compte : {email}", { email: od.email })}</p>}
              <button type="button" className="admin-icon-btn danger" onClick={() => handleDeconnecterStockage(fournisseur)} disabled={occupe}>
                {occupe ? "..." : t("Déconnecter")}
              </button>
            </>
          )}

          {msg && <p className={`settings-msg ${msg.type}`}>{msg.text}</p>}
        </div>
      </div>
    );
  }

  function renderBientotDisponible(service) {
    return (
      <div className="integration-item" key={service.id}>
        <div className="integration-header disabled">
          <span className="ih-label">{t(service.label)}</span>
          <span className="ih-hint">{t("Bientôt disponible")}</span>
        </div>
      </div>
    );
  }

  function renderService(service) {
    if (!service.disponible) return renderBientotDisponible(service);
    if (service.id.startsWith("app:")) return <PageAppTierce key={service.id} id={service.id} entrepriseId={entrepriseId} />;
    if (service.id === "wix") return <div key={service.id}>{renderWix()}</div>;
    if (service.id === "cartes-cadeaux") {
      return (
        <div key={service.id}>
          <EnteteIntegration id="cartes-cadeaux" />
          <CartesListe entrepriseId={entrepriseId} />
        </div>
      );
    }
    if (service.id === "nethris") return <div key={service.id}>{renderNethris()}</div>;
    if (service.id === "onedrive") return <div key={service.id}>{renderStockage("microsoft")}</div>;
    if (service.id === "google-drive") return <div key={service.id}>{renderStockage("google")}</div>;
    if (service.id === "ia-assistants") {
      return (
        <div key={service.id}>
          <EnteteIntegration id="ia-assistants" />
          <PageIA entrepriseId={entrepriseId} />
        </div>
      );
    }
    return renderBientotDisponible(service);
  }

  const integration = catalogue().find((i) => i.id === vue && i.disponible && installees.includes(i.id));

  return (
    <div>
      {integration ? (
        <div style={{ maxWidth: "820px" }}>{renderService({ id: integration.id, label: integration.nom, disponible: true })}</div>
      ) : (
        <MagasinIntegrations installees={installees} onInstaller={onInstaller} onRetirer={onRetirer} onOuvrir={onOuvrir} />
      )}

      {nethrisModalOuvert && (
        <div className="modal-overlay" onClick={() => setNethrisModalOuvert(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{t("Connecter Nethris")}</h3>
              <button className="admin-icon-btn" onClick={() => setNethrisModalOuvert(false)}>
                {t("Fermer")}
              </button>
            </div>
            <form onSubmit={handleConnecterNethris}>
              <p className="section-hint">
                {t("Entre les identifiants de l'utilisateur de services créé dans ta Suite Internet Nethris (Administration → Ajout d'un utilisateur).")}
              </p>
              <div className="field-row">
                <div className="field">
                  <label>{t("Code d'entreprise")}</label>
                  <input
                    type="text"
                    value={nethrisForm.codeEntreprise}
                    onChange={(e) => setNethrisForm((f) => ({ ...f, codeEntreprise: e.target.value }))}
                    required
                  />
                </div>
                <div className="field">
                  <label>{t("Code d'utilisateur")}</label>
                  <input
                    type="text"
                    value={nethrisForm.codeUtilisateur}
                    onChange={(e) => setNethrisForm((f) => ({ ...f, codeUtilisateur: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="field">
                <label>{t("Mot de passe")}</label>
                <input
                  type="password"
                  value={nethrisForm.motDePasse}
                  onChange={(e) => setNethrisForm((f) => ({ ...f, motDePasse: e.target.value }))}
                  required
                />
              </div>
              <button type="submit" className="submit-btn" disabled={nethrisBusy} style={{ marginTop: "10px", width: "100%" }}>
                {nethrisBusy ? "..." : t("Connecter Nethris")}
              </button>
              {nethrisMsg && <p className={`settings-msg ${nethrisMsg.type}`}>{nethrisMsg.text}</p>}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
