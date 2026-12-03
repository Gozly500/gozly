"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useT } from "@/components/LangProvider";
import SimpleSelect from "@/components/SimpleSelect";
import { LOGICIELS, forfaitPermetLogiciel } from "@/lib/logiciels";

function Choix({ titre, options, valeur, onChoisir }) {
  return (
    <div className="field">
      <label>{titre}</label>
      <div className="caisseV-choix">
        {options.map(([v, nom]) => (
          <button type="button" key={v} className={valeur === v ? "actif" : ""} aria-pressed={valeur === v} onClick={() => onChoisir(v)}>
            {nom}
          </button>
        ))}
      </div>
    </div>
  );
}

// Étape avant le téléchargement de la caisse : le commerce envoie un document, un admin Gozly l'approuve à la main.
export default function VerificationCaisse() {
  const { t } = useT();
  const [etat, setEtat] = useState("chargement"); // chargement | connexion | forfait | pret | erreur
  const [entreprises, setEntreprises] = useState([]);
  const [entrepriseId, setEntrepriseId] = useState(null);
  const [type, setType] = useState(null);
  const [places, setPlaces] = useState(null);
  const [fichier, setFichier] = useState(null);
  const [declare, setDeclare] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState("");

  async function jeton() {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token;
  }

  async function charger() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setEtat("connexion");
    const { data: profil } = await supabase.from("profils").select("forfait").eq("id", data.session.user.id).maybeSingle();
    if (!forfaitPermetLogiciel(profil?.forfait, "caisse")) return setEtat("forfait");
    const r = await fetch("/api/caisse/verification", { headers: { Authorization: `Bearer ${data.session.access_token}` } });
    const json = await r.json().catch(() => ({}));
    if (!r.ok) {
      setMessage(json.error || t("tele.erreur"));
      return setEtat("erreur");
    }
    setEntreprises(json.entreprises);
    setEntrepriseId((id) => id || json.entreprises[0]?.id || null);
    setEtat("pret");
  }

  useEffect(() => {
    charger();
  }, []);

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    setMessage("");
    const corps = new FormData();
    corps.set("entreprise_id", entrepriseId);
    corps.set("type_commerce", type);
    corps.set("vingt_places", places);
    corps.set("declaration", "oui");
    corps.set("document", fichier);
    try {
      const r = await fetch("/api/caisse/verification", { method: "POST", headers: { Authorization: `Bearer ${await jeton()}` }, body: corps });
      const json = await r.json().catch(() => ({}));
      if (!r.ok) setMessage(json.error || t("tele.erreur"));
      else await charger();
    } catch {
      setMessage(t("tele.erreur"));
    }
    setEnvoi(false);
  }

  const entreprise = entreprises.find((x) => x.id === entrepriseId);
  const approuve = entreprises.some((x) => x.statut === "approuvee");
  const complet = entrepriseId && type && places && fichier && declare;

  return (
    <div className="inst-carte caisseV">
      {etat === "chargement" && <div className="inst-rond" />}
      {etat === "connexion" && (
        <Link href={`/login?retour=${encodeURIComponent("/verification-caisse")}`} className="submit-btn">
          {t("tele.connexion")}
        </Link>
      )}
      {etat === "forfait" && (
        <>
          <p>{t("tele.pasForfait", { nom: LOGICIELS.caisse.nom })}</p>
          <Link href="/parametres?tab=abonnement" className="submit-btn">
            {t("tele.voirForfaits")}
          </Link>
        </>
      )}
      {etat === "erreur" && <p>{message}</p>}
      {etat === "pret" && (
        <>
          {approuve && (
            <Link href="/telecharger/caisse" className="submit-btn">
              {t("caisseV.telecharger")}
            </Link>
          )}
          {!entreprises.length ? (
            !approuve && <p>{t("caisseV.proprio")}</p>
          ) : (
            <form onSubmit={envoyer}>
              <div className="field">
                <label>{t("caisseV.entreprise")}</label>
                <SimpleSelect options={entreprises.map((x) => ({ id: x.id, label: x.nom }))} value={entrepriseId} onChange={setEntrepriseId} placeholder={t("caisseV.choisir")} />
              </div>
              {entreprise?.statut && <p className={`caisseV-statut ${entreprise.statut}`}>{t(`caisseV.${entreprise.statut === "en_attente" ? "attente" : entreprise.statut}`)}</p>}
              {entreprise?.statut !== "approuvee" && entreprise?.statut !== "en_attente" && (
                <>
                  <Choix titre={t("caisseV.type")} valeur={type} onChoisir={setType} options={[["detaillant", t("caisseV.detaillant")], ["restaurant", t("caisseV.restaurant")]]} />
                  <Choix titre={t("caisseV.places")} valeur={places} onChoisir={setPlaces} options={[["oui", t("caisseV.oui")], ["non", t("caisseV.non")]]} />
                  <div className="field">
                    <label htmlFor="caisseV-doc">{t("caisseV.document")}</label>
                    <input id="caisseV-doc" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFichier(e.target.files[0] || null)} />
                  </div>
                  <label className="caisseV-declare">
                    <input type="checkbox" checked={declare} onChange={(e) => setDeclare(e.target.checked)} />
                    <span>{t("caisseV.declare")}</span>
                  </label>
                  {message && <p className="settings-msg err">{message}</p>}
                  <button type="submit" className="submit-btn" disabled={!complet || envoi}>
                    {t(envoi ? "caisseV.envoi" : "caisseV.envoyer")}
                  </button>
                </>
              )}
            </form>
          )}
        </>
      )}
    </div>
  );
}
