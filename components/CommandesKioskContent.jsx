"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { resoudreEntrepriseActive } from "@/lib/entreprise";
import CommandeEmployeModal from "@/components/moi/CommandeEmployeModal";
import { SaisieGozly, ChampGozly } from "@/components/saisie/SaisieGozly";
import { commandeDeSuccursale } from "@/lib/commandesSuccursale";
import { comparateurCommandes } from "@/lib/nomClient";
import { CalendrierPlage } from "@/components/saisie/PanneauxSaisie";
import { useAnimationCartes } from "@/lib/useAnimationCartes";
import { LangueProvider, useLangue } from "@/components/moi/LangueContext";
import { chargerProduitsInventaire, chargerCategoriesInventaire, creerCommandeManuelle, modifierCommandeManuelle, retirerCommandeManuelle } from "@/lib/commandesNouvelle";
import { useSignalDirect } from "@/lib/useSignalDirect";
import { synchroniserCommandes, changerEtapeCommande, imprimerCommande, impressionActive, annulerCommande, modifierCommandeEnLigne, planifierSynchro } from "@/lib/commandesClient";
import { estOuvertMaintenant } from "@/lib/horairesOuverture";
import { COLONNES_WIX, etapeDuStatutWix, colonneWix, statutSuivantWix, statutPrecedentWix, typeCommande, motAcceptee } from "@/lib/statutsWix";
import { imprimerBonsLocaux } from "@/lib/impressionLocale";
import { saisieGozlyActive } from "@/lib/saisieGozly";
import {
  formatMontant,
  dateAujourdhui,
  decalerJour,
  bornesJour,
  heureCommande,
  libelleMode,
  libellePaiement,
  etapeCommande,
  etatCommande,
  dateEffective,
  libelleRamassage,
  noteCommande,
} from "@/lib/commandes";
import { IconTroisPoints, IconCalendrier, IconCloche, IconClocheBarree, IconCrochet, IconDocument, IconFlecheDroite, IconFlecheGauche, IconImprimante, IconLocalisation, IconX } from "@/components/icons/Pictogrammes";


// Les titres et libellés de boutons viennent du dictionnaire (kq.c.col.<id>, kq.c.traiter / kq.c.terminer).
const COLONNES = [
  { id: "en_attente", suivante: "traitee", couleur: "#ffd479" },
  { id: "traitee", suivante: "terminee", couleur: "#8ab4ff" },
  { id: "terminee", suivante: null, couleur: "#7ee2a8" },
];

// Sans accents ni majuscules, pour chercher « eve » et trouver « Ève ».
function normaliser(x) {
  return String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

// Jour (AAAA-MM-JJ, heure du Québec) d'un instant ISO.
function jourQuebec(iso) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(iso));
}

// La recherche trouve une commande par nom du client, numéro de téléphone (avec ou sans tirets) ou numéro de commande.
function correspondRecherche(c, recherche) {
  const terme = normaliser(recherche);
  if (!terme) return true;
  if (normaliser(c.client_nom).includes(terme)) return true;
  if (normaliser(c.numero).includes(terme.replace(/^#/, ""))) return true;
  const chiffres = terme.replace(/\D/g, "");
  if (chiffres.length >= 2 && String(c.client_telephone || "").replace(/\D/g, "").includes(chiffres)) return true;
  return false;
}

// Bouton rond « ⋯ » à droite du bouton Terminer : un toucher le déplie en pastille avec Modifier / Retirer (un toucher ailleurs le replie).
export function MenuCommande({ onModifier, onRetirer, t, cleRetirer = "kq.c.retirer" }) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e) => {
      if (racine.current && !racine.current.contains(e.target)) setOuvert(false);
    };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [ouvert]);
  return (
    <div className="cmd-menu-place" ref={racine}>
      <div className={`cmd-menu${ouvert ? " ouvert" : ""}`}>
        <button type="button" className="cmd-menu-option" tabIndex={ouvert ? 0 : -1} onClick={() => { setOuvert(false); onModifier(); }}>
          {t("kq.c.modifier")}
        </button>
        <button type="button" className="cmd-menu-option danger" tabIndex={ouvert ? 0 : -1} onClick={() => { setOuvert(false); onRetirer(); }}>
          {t(cleRetirer)}
        </button>
        <button type="button" className="cmd-menu-points" aria-expanded={ouvert} aria-label={t("kq.c.plus")} onClick={() => setOuvert((o) => !o)}>
          <IconTroisPoints width="26" height="26" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

// Menu « ⋯ » de l'en-tête : le son et le tri des commandes (un toucher ailleurs le ferme).
function MenuAffichage({ son, sonActif, onSon, tri, onTri, onRestants, t }) {
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef(null);
  const dejaOuvert = useRef(false); // pas de rebond de fermeture à l’arrivée sur la page
  if (ouvert) dejaOuvert.current = true;
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e) => {
      if (racine.current && !racine.current.contains(e.target)) setOuvert(false);
    };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [ouvert]);
  return (
    <div className={`cmd-reglages${!ouvert && dejaOuvert.current ? " referme" : ""}`} ref={racine}>
      <button type="button" className={`admin-icon-btn cmd-reglages-bouton${son ? "" : " muet"}`} aria-expanded={ouvert} aria-label={t("kq.c.plus")} onClick={() => setOuvert((o) => !o)}>
        {!son && <IconClocheBarree className="gozly-icon" />}
        <IconTroisPoints width="24" height="24" aria-hidden="true" />
      </button>
      {/* Le panneau part de la forme du bouton et se déplie par-dessus. */}
        <div className={`cmd-reglages-panneau${ouvert ? " ouvert" : ""}${son ? "" : " muet"}`}>
          <button type="button" className="cmd-reglages-fermer" aria-label={t("kq.c.fermer")} onClick={() => setOuvert(false)}>
            <IconTroisPoints width="24" height="24" aria-hidden="true" />
          </button>
          <button type="button" className="cmd-reglages-option" role="switch" aria-checked={son} onClick={onSon}>
            <span>{son ? <IconCloche className="gozly-icon" /> : <IconClocheBarree className="gozly-icon" />} {son || !sonActif ? t("kq.c.son") : t("kq.c.sonReactiver")}</span>
            <span className={`cmd-reglages-bascule${son ? " on" : ""}`} />
          </button>
          <button type="button" className="cmd-reglages-option" onClick={() => { setOuvert(false); onRestants(); }}>
            <span><IconDocument className="gozly-icon" /> {t("kq.c.restants")}</span>
          </button>
          <div className="cmd-reglages-titre">{t("kq.c.tri")}</div>
          {["ramassage", "prenom", "famille"].map((id) => (
            <button type="button" key={id} className={`cmd-reglages-option${tri === id ? " choisi" : ""}`} aria-pressed={tri === id} onClick={() => { onTri(id); setOuvert(false); }}>
              <span>{t(`kq.c.tri.${id}`)}</span>
              {tri === id && <IconCrochet className="gozly-icon" />}
            </button>
          ))}
        </div>
    </div>
  );
}

// Essaie de lever le verrou du navigateur sur le son (il faut un toucher de l'utilisateur, sauf sur une application installée) : on lance
// le son à volume nul puis on l'arrête tout de suite. Retourne true si le navigateur l'a accepté.
let lecteurSon = null;
function obtenirLecteurSon() {
  if (!lecteurSon) lecteurSon = new Audio(SON_NOUVELLE_COMMANDE);
  return lecteurSon;
}
async function deverrouillerSon() {
  const lecteur = obtenirLecteurSon();
  try {
    lecteur.volume = 0;
    await lecteur.play();
    lecteur.pause();
    lecteur.currentTime = 0;
    lecteur.volume = 1;
    return true;
  } catch {
    lecteur.volume = 1;
    return false;
  }
}

const SON_NOUVELLE_COMMANDE = "/sons/nouvelle-commande.mp3";
const PAUSE_ENTRE_SONS_MS = 5000;

export default function CommandesKioskContent() {
  const router = useRouter();
  const { t, langue } = useLangue();
  const locale = langue === "en" ? "en-CA" : "fr-CA";
  const dateCourte = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  const [checking, setChecking] = useState(true);
  const [entrepriseId, setEntrepriseId] = useState(null);
  const [entrepriseNom, setEntrepriseNom] = useState("");
  const [commandes, setCommandes] = useState([]);
  const [modal, setModal] = useState(false);
  const [aModifier, setAModifier] = useState(null); // commande saisie à la main en cours de modification
  const [aRetirer, setARetirer] = useState(null); // commande à retirer (confirmation)
  const [aAnnuler, setAAnnuler] = useState(null); // commande en ligne à annuler (confirmation)
  const anim = useAnimationCartes(commandes); // les cartes se décalent et la nouvelle grandit
  const dejaCharge = useRef(false); // le premier chargement n'est pas animé
  const [enCours, setEnCours] = useState(null);
  const [imprimanteActive, setImprimanteActive] = useState(false);
  const [message, setMessage] = useState(null);
  const [sonActif, setSonActif] = useState(false); // le son est voulu (mémorisé sur cet appareil)
  const [sonVerrouille, setSonVerrouille] = useState(false); // voulu, mais le navigateur attend un toucher pour l'autoriser (après un rechargement)
  const son = sonActif && !sonVerrouille; // le son peut vraiment jouer
  const [vue, setVue] = useState("jour"); // "jour" | "avenir" (mode liste seulement)
  const [restants, setRestants] = useState(null); // fenêtre « Produits restants » : null | "jour" | "tout"
  const [tri, setTri] = useState("ramassage"); // "ramassage" | "prenom" | "famille", mémorisé sur cet appareil
  useEffect(() => {
    try {
      const sauve = window.localStorage.getItem("gozly_cmd_tri");
      if (sauve === "prenom" || sauve === "famille") setTri(sauve);
    } catch {}
  }, []);
  function choisirTri(id) {
    setTri(id);
    try {
      window.localStorage.setItem("gozly_cmd_tri", id);
    } catch {}
  }
  // Affichage choisi dans Modules : "liste" (cartes, commandes du jour) ou "sections" (En attente / Traitées / Terminées).
  const [modeKiosque, setModeKiosque] = useState("liste");
  const modeWix = modeKiosque === "wix"; // sections = statuts de préparation de Wix (En attente, Acceptée, Prête, En livraison, Terminée)
  const modeSections = modeKiosque === "sections" || modeWix;
  // Son des nouvelles commandes en ligne choisi dans Modules : "une_fois" | "continu" (null = selon l'affichage, comme avant).
  const [sonMode, setSonMode] = useState(null);
  // « Traiter automatiquement à l'acceptation » (Modules) : le premier bouton dit « Traitée » et la commande est traitée chez Wix.
  const [traiterAuto, setTraiterAuto] = useState(false);
  const [pret, setPret] = useState(false); // premier chargement terminé (pas de son pour les commandes déjà là)
  const [aConfirmer, setAConfirmer] = useState(() => new Set()); // liste + son continu : commandes en ligne pas encore vues
  const [masquees, setMasquees] = useState(() => new Set()); // commandes terminées « vidées » de l'écran (mode sections)
  const [recherche, setRecherche] = useState("");
  const [rechercheOuverte, setRechercheOuverte] = useState(false); // tablette : fenêtre de recherche avec le clavier Gozly
  const [tablette, setTablette] = useState(false);
  useEffect(() => {
    setTablette(saisieGozlyActive());
  }, []);
  const [avenir, setAvenir] = useState([]); // commandes dont le ramassage est après aujourd'hui
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  // Succursales : un kiosque (tablette) est celui d'une succursale et n'affiche que ses commandes (choix mémorisé sur l'appareil).
  const [emplacements, setEmplacements] = useState([]);
  const [emplacementId, setEmplacementId] = useState(null);
  const [calendrierPlage, setCalendrierPlage] = useState(false); // calendrier pour choisir un jour ou une plage de dates
  const audioRef = useRef(null);
  const horairesRef = useRef({ emplacements: [], emplacementId: null });
  horairesRef.current = { emplacements, emplacementId };

  useEffect(() => {
    let ignore = false;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) {
        router.push("/login");
        return;
      }

      const { entrepriseId: eid, besoinChoix } = await resoudreEntrepriseActive(supabase);
      if (ignore) return;

      if (besoinChoix) {
        router.push("/dashboards");
        return;
      }

      if (eid) {
        const { data } = await supabase.from("entreprises").select("nom").eq("id", eid).maybeSingle();
        if (!ignore) setEntrepriseNom(data?.nom || "");
        // Colonne ajoutée par commandes_kiosque_mode.sql : tant qu'elle n'existe pas, mode liste.
        const { data: reglage, error: erreurReglage } = await supabase.from("entreprises").select("commandes_kiosque_mode").eq("id", eid).maybeSingle();
        if (!ignore && !erreurReglage && (reglage?.commandes_kiosque_mode === "sections" || reglage?.commandes_kiosque_mode === "wix")) setModeKiosque(reglage.commandes_kiosque_mode);
        // Colonne ajoutée par commandes_son_mode.sql : tant qu'elle n'existe pas, le son suit l'affichage (continu en 3 sections, une fois en liste).
        const { data: son, error: erreurSon } = await supabase.from("entreprises").select("commandes_son_mode").eq("id", eid).maybeSingle();
        if (!ignore && !erreurSon && son?.commandes_son_mode) setSonMode(son.commandes_son_mode === "continu" ? "continu" : "une_fois");
        // Colonne de commandes_traitement_copies.sql : tant qu'elle n'existe pas, « Accepter » puis « Terminer ».
        const { data: auto, error: erreurAuto } = await supabase.from("entreprises").select("commandes_traiter_auto").eq("id", eid).maybeSingle();
        if (!ignore && !erreurAuto) setTraiterAuto(!!auto?.commandes_traiter_auto);
        // Le son reste voulu d'une fois à l'autre (rechargement, retour au kiosque, tablette qui se rallume) : mémorisé sur cet appareil.
        // Le navigateur exige un toucher pour jouer un son : on essaie tout de suite, sinon le premier toucher sur l'écran le réactive.
        try {
          if (window.localStorage.getItem(`gozly_cmd_son_${eid}`) === "1" && !ignore) {
            setSonActif(true);
            setSonVerrouille(true);
            deverrouillerSon().then((ok) => {
              if (ok && !ignore) setSonVerrouille(false);
            });
          }
        } catch {}
        try {
          const ids = JSON.parse(window.localStorage.getItem(`gozly_cmd_masquees_${eid}`) || "[]");
          if (!ignore && Array.isArray(ids)) setMasquees(new Set(ids));
        } catch {}
        const { data: empData } = await supabase.from("emplacements").select("*").eq("entreprise_id", eid).order("created_at", { ascending: true });
        const listeEmp = empData || [];
        if (!ignore) {
          setEmplacements(listeEmp);
          try {
            const sauve = window.localStorage.getItem(`gozly_emplacement_id_${eid}`);
            if (sauve && listeEmp.some((e) => e.id === sauve)) setEmplacementId(sauve);
          } catch {}
        }
        // Seulement une fois le mode connu : sinon un premier chargement en mode liste pourrait écraser les données du mode 3 sections.
        if (!ignore) setEntrepriseId(eid);
      }
      setChecking(false);
    });

    return () => {
      ignore = true;
    };
  }, [router]);

  // Les commandes des dernières 36 h : assez pour ne pas perdre de vue une
  // commande de la veille encore pas terminée, sans afficher tout l'historique.
  const charger = useCallback(async () => {
    if (!entrepriseId) return;
    const depuis = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
    let requete = supabase
      .from("commandes_en_ligne")
      .select("*")
      .eq("entreprise_id", entrepriseId)
      .neq("canal", "POS"); // les ventes du point de vente ne passent pas par la cuisine
    if (modeSections) {
      // 3 sections : toutes les commandes récentes ou à venir, peu importe leur date (elles arrivent
      // dans « En attente »). Les 14 derniers jours suffisent pour ne pas traîner tout l'historique.
      const depuis14 = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
      requete = requete
        .or(`date_ramassage.gte.${depuis14},and(date_ramassage.is.null,date_commande.gte.${depuis14})`)
        .limit(400);
    } else {
      // Liste : aujourd'hui et avant seulement (les précommandes sont dans « Commandes à venir »).
      const finAujourdhui = bornesJour(dateAujourdhui()).fin;
      requete = requete.or(
        `and(date_ramassage.gte.${depuis},date_ramassage.lt.${finAujourdhui}),and(date_ramassage.is.null,date_commande.gte.${depuis})`
      );
    }
    const { data } = await requete;

    // Ordre chronologique du ramassage (ou de la commande sans ramassage).
    const liste = (data || []).filter((c) => commandeDeSuccursale(c, emplacementId, emplacements)).sort((a, b) => new Date(dateEffective(a)) - new Date(dateEffective(b)));
    if (dejaCharge.current) anim.preparer();
    dejaCharge.current = true;
    setCommandes(liste);
  }, [entrepriseId, modeKiosque, emplacementId, emplacements]);

  // Commandes à venir : ramassage à partir de demain (jusqu'à 500, les plus proches d'abord).
  const chargerAvenir = useCallback(async () => {
    if (!entrepriseId) return;
    const debutDemain = bornesJour(dateAujourdhui()).fin;
    const { data } = await supabase
      .from("commandes_en_ligne")
      .select("*")
      .eq("entreprise_id", entrepriseId)
      .neq("canal", "POS")
      .gte("date_ramassage", debutDemain)
      .order("date_ramassage", { ascending: true })
      .limit(500);
    setAvenir((data || []).filter((c) => c.statut !== "CANCELED" && commandeDeSuccursale(c, emplacementId, emplacements)));
  }, [entrepriseId, modeKiosque, emplacementId, emplacements]);

  useEffect(() => {
    if (!entrepriseId) return;
    let actif = true;
    async function cycle() {
      const resultat = await synchroniserCommandes(entrepriseId); // muet si Wix n'est pas connecté
      // Tablette avec imprimante Bluetooth : les bons que la synchro vient de mettre en file sortent tout de suite.
      imprimerBonsLocaux(entrepriseId, emplacementId).then(({ erreur }) => {
        if (erreur && actif) {
          setMessage({ type: "err", text: t("kq.imp.erreur", { erreur }) });
          setTimeout(() => setMessage(null), 8000);
        }
      });
      if (actif) {
        await charger();
        await chargerAvenir();
      }
      return resultat;
    }
    Promise.all([charger(), chargerAvenir()]).then(() => {
      if (actif) setPret(true);
    });
    cycle();
    const arreter = planifierSynchro(
      cycle,
      () => estOuvertMaintenant(horairesRef.current.emplacements, horairesRef.current.emplacementId),
      async () => {
        if (!actif) return;
        await charger();
        await chargerAvenir();
      }
    );
    return () => {
      actif = false;
      arreter();
    };
  }, [entrepriseId, charger, chargerAvenir]);

  useSignalDirect(entrepriseId && `commandes:${entrepriseId}`, () => {
    charger();
    chargerAvenir();
  });

  useEffect(() => {
    if (entrepriseId) impressionActive(entrepriseId).then(setImprimanteActive);
  }, [entrepriseId]);

  // Toute nouvelle commande arrive « En attente » : le son continu dure tant qu'il en reste une (liste : y compris les précommandes à accepter).
  const cacheeWix = (c) => modeWix && typeCommande(c) === "boutique"; // le modèle Wix est celui de Wix Restaurants
  const nbEnAttente = [...commandes, ...(modeKiosque === "liste" ? avenir : [])].filter((c) => etapeCommande(c) === "en_attente" && !cacheeWix(c)).length;
  const sonContinu = (sonMode ?? "continu") === "continu";
  const boucleSon = sonContinu && nbEnAttente > 0;
  // Bandeau « nouvelle commande en ligne » : celles arrivées et pas encore vues (retirées dès qu'elles sont terminées ou annulées).
  const nbAConfirmer = modeKiosque === "liste" ? [...commandes, ...avenir].filter((c) => aConfirmer.has(c.id) && etapeCommande(c) !== "terminee" && etapeCommande(c) !== "annulee").length : 0;

  // Son en boucle tant qu'une commande attend : on le joue, et 5 secondes
  // après la fin on le rejoue, jusqu'à ce que plus rien ne soit "En attente" (3 sections) ou à confirmer (liste), en mode continu.
  // (Un navigateur n'autorise le son qu'après un toucher : bouton "Activer le son".)
  useEffect(() => {
    if (!son || !boucleSon) return;
    if (!audioRef.current) audioRef.current = obtenirLecteurSon();
    const audio = audioRef.current;
    let minuteur;
    let actif = true;

    function jouer() {
      if (!actif) return;
      audio.currentTime = 0;
      audio.play().catch(() => setSonVerrouille(true)); // refusé (page rechargée, tablette rallumée) : le prochain toucher réactive
    }
    function apresFin() {
      if (actif) minuteur = setTimeout(jouer, PAUSE_ENTRE_SONS_MS);
    }

    audio.addEventListener("ended", apresFin);
    jouer();

    return () => {
      actif = false;
      clearTimeout(minuteur);
      audio.removeEventListener("ended", apresFin);
      audio.pause();
    };
  }, [son, boucleSon]);

  // Nouvelle commande en ligne (jour ou à venir), peu importe l'affichage :
  //  - son « une seule fois » : on le joue une fois ;
  //  - son « continu » : 3 sections, la boucle ci-dessus repart toute seule (la commande arrive « En attente ») ;
  //    liste, la commande est notée « à confirmer » et la boucle dure jusqu'à ce qu'on la touche ou qu'on arrête le son.
  const dejaVuesRef = useRef(null);
  useEffect(() => {
    if (!pret) return;
    const toutes = [...commandes, ...avenir];
    const ids = new Set(toutes.map((c) => c.id));
    if (dejaVuesRef.current === null) {
      dejaVuesRef.current = ids; // premier chargement : pas de son
      return;
    }
    const nouvelles = toutes.filter((c) => !dejaVuesRef.current.has(c.id) && c.source !== "manuel");
    dejaVuesRef.current = ids;
    if (nouvelles.length === 0) return;
    // Le bon est mis en file par le serveur quelques secondes après la commande : la tablette le cherche tout de suite,
    // puis encore deux fois (même la nuit, quand la synchro est espacée).
    for (const delai of [0, 8000, 20000]) setTimeout(() => imprimerBonsLocaux(entrepriseId, horairesRef.current.emplacementId).catch(() => {}), delai);
    if (sonContinu) return; // la boucle repart toute seule : la commande arrive « En attente »
    if (son) {
      if (!audioRef.current) audioRef.current = obtenirLecteurSon();
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => setSonVerrouille(true));
    }
  }, [commandes, avenir, pret, modeKiosque, son, sonContinu]);

  // Son voulu mais verrouillé par le navigateur : le premier toucher n'importe où sur l'écran le réactive (sans bruit).
  useEffect(() => {
    if (!sonActif || !sonVerrouille) return;
    const reactiver = () => {
      deverrouillerSon().then((ok) => {
        if (ok) setSonVerrouille(false);
      });
    };
    window.addEventListener("pointerdown", reactiver, { once: true });
    return () => window.removeEventListener("pointerdown", reactiver);
  }, [sonActif, sonVerrouille]);

  // Tant que le son est voulu, l'écran reste allumé : une tablette qui s'endort ne peut plus jouer le son ni recevoir les commandes.
  useEffect(() => {
    if (!sonActif || !navigator.wakeLock) return;
    let verrou = null;
    let arrete = false;
    async function demander() {
      try {
        verrou = await navigator.wakeLock.request("screen");
      } catch {}
    }
    const auRetour = () => {
      if (document.visibilityState === "visible" && !arrete) demander();
    };
    demander();
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      arrete = true;
      document.removeEventListener("visibilitychange", auRetour);
      verrou?.release?.().catch(() => {});
    };
  }, [sonActif]);

  // Liste + son continu : toucher une commande, ou « Arrêter le son », la marque comme vue.
  function confirmerVue(id) {
    setAConfirmer((prev) => {
      if (!prev.has(id)) return prev;
      const suivant = new Set(prev);
      suivant.delete(id);
      return suivant;
    });
  }

  // Activer le son : on joue le son tout de suite, PENDANT le toucher. Sur iPad/iPhone, un son doit d'abord être lancé
  // par un geste de l'utilisateur sur ce même lecteur audio, sinon les sons joués plus tard (nouvelle commande) sont
  // refusés. Ça sert aussi de confirmation : on entend que le son fonctionne.
  function basculerSon() {
    // Voulu mais verrouillé : le toucher sur le bouton suffit à réactiver (et on entend le son, comme confirmation).
    if (sonActif && sonVerrouille) {
      if (!audioRef.current) audioRef.current = obtenirLecteurSon();
      audioRef.current.currentTime = 0;
      audioRef.current.play().then(() => setSonVerrouille(false)).catch(() => {});
      return;
    }
    if (!sonActif) {
      if (!audioRef.current) audioRef.current = obtenirLecteurSon();
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      setSonVerrouille(false);
    }
    const suivant = !sonActif;
    setSonActif(suivant);
    try {
      if (suivant) window.localStorage.setItem(`gozly_cmd_son_${entrepriseId}`, "1");
      else window.localStorage.removeItem(`gozly_cmd_son_${entrepriseId}`);
    } catch {}
  }

  async function imprimer(commande) {
    const { ok, error } = await imprimerCommande(entrepriseId, commande.id, "manuel");
    setMessage(
      ok
        ? { type: "ok", text: t("kq.c.bonEnvoye", { n: commande.numero }) }
        : { type: "err", text: error || t("kq.c.impressionEchec") }
    );
    setTimeout(() => setMessage(null), 4000);
  }

  // Mode 3 sections : « Vider » cache les commandes terminées affichées (mémorisé sur cet appareil).
  function viderTerminees(liste) {
    const suivant = new Set(masquees);
    for (const c of liste) suivant.add(c.id);
    setMasquees(suivant);
    try {
      window.localStorage.setItem(`gozly_cmd_masquees_${entrepriseId}`, JSON.stringify([...suivant].slice(-400)));
    } catch {}
  }

  async function retirer(commande) {
    setEnCours(commande.id);
    setARetirer(null);
    // La carte se désagrège pendant que la suppression se fait ; les autres cartes glissent ensuite pour combler la place.
    const effet = anim.desagreger(commande.id);
    const [{ ok, error }] = await Promise.all([retirerCommandeManuelle(entrepriseId, commande.id), effet ? new Promise((r) => setTimeout(r, 650)) : null]);
    if (!ok) {
      effet?.annuler();
      setMessage({ type: "err", text: error });
      setTimeout(() => setMessage(null), 6000);
    } else {
      anim.preparer();
      setCommandes((prev) => prev.filter((c) => c.id !== commande.id));
      setAvenir((prev) => prev.filter((c) => c.id !== commande.id));
    }
    await charger();
    await chargerAvenir();
    setEnCours(null);
  }

  // Annule une commande en ligne : seulement dans Gozly (Wix reste intact). Elle disparaît du kiosque et de la liste de préparation.
  async function annuler(commande) {
    setEnCours(commande.id);
    setAAnnuler(null);
    const { ok, error } = await annulerCommande(entrepriseId, commande.id, true);
    if (!ok) {
      setMessage({ type: "err", text: error });
      setTimeout(() => setMessage(null), 8000);
    }
    await charger();
    await chargerAvenir();
    setEnCours(null);
  }

  // Boutons Modifier + Retirer (commande saisie à la main) ou Modifier + Annuler (commande en ligne : Wix reste intact, on ne retire que dans Gozly).
  const boutonsManuelle = (c) => (
    <>
      <button className="admin-icon-btn" onClick={() => setAModifier(c)}>
        {t("kq.c.modifier")}
      </button>
      {c.source === "manuel" ? (
        <button className="admin-icon-btn danger" onClick={() => setARetirer(c)}>
          {t("kq.c.retirer")}
        </button>
      ) : (
        <button className="admin-icon-btn danger" onClick={() => setAAnnuler(c)}>
          {t("kq.c.annulerCommande")}
        </button>
      )}
    </>
  );

  const menuManuelle = (c) => (
    <MenuCommande
      t={t}
      onModifier={() => setAModifier(c)}
      onRetirer={() => (c.source === "manuel" ? setARetirer(c) : setAAnnuler(c))}
      cleRetirer={c.source === "manuel" ? "kq.c.retirer" : "kq.c.annulerCommande"}
    />
  );

  async function passer(commande, etape, statutWix = null) {
    setEnCours(commande.id);
    // Mise à jour immédiate à l'écran, puis confirmation du serveur.
    anim.preparer();
    const maj = statutWix ? { etape, statut_wix: statutWix } : { etape };
    setCommandes((prev) => prev.map((c) => (c.id === commande.id ? { ...c, ...maj } : c)));
    setAvenir((prev) => prev.map((c) => (c.id === commande.id ? { ...c, ...maj } : c)));
    const { ok, error, avertissement } = await changerEtapeCommande(entrepriseId, commande.id, etape, statutWix);
    if (!ok || avertissement) {
      setMessage({ type: "err", text: ok ? t("kq.c.wixNonMaj") : error });
      setTimeout(() => setMessage(null), 8000);
    }
    await charger();
    await chargerAvenir();
    setEnCours(null);
  }

  // Modèle Wix : passer une commande à un statut Wix (l'étape Gozly en est déduite).
  const passerWix = (commande, statut) => passer(commande, etapeDuStatutWix(statut), statut);

  if (checking) {
    return (
      <div className="wrap" style={{ padding: "160px 0", textAlign: "center" }}>
        <p style={{ color: "var(--text-dim)" }}>{t("kq.chargement")}</p>
      </div>
    );
  }

  if (!entrepriseId) {
    return (
      <div className="kiosk-screen">
        <p style={{ color: "var(--text-dim)" }}>{t("kq.aucuneEntreprise")}</p>
      </div>
    );
  }

  function choisirEmplacement(id) {
    setEmplacementId(id);
    setCommandes([]);
    setAvenir([]);
    try {
      window.localStorage.setItem(`gozly_emplacement_id_${entrepriseId}`, id);
    } catch {}
  }

  // Plusieurs succursales : on choisit d'abord laquelle ce kiosque sert (les autres commandes n'y apparaissent pas).
  if (emplacements.length > 1 && !emplacementId) {
    return (
      <div className="kiosk-screen">
        <div className="kiosk-inner">
          <h2>{t("kq.p.empl")}</h2>
          <p className="panel-hint">{t("kq.p.emplHint")}</p>
          <div className="modules-picker-grid" style={{ maxWidth: "360px", margin: "0 auto" }}>
            {emplacements.map((e) => (
              <button key={e.id} className="dashboard-picker-card" onClick={() => choisirEmplacement(e.id)} style={{ aspectRatio: "auto" }}>
                <div className="dashboard-picker-logo"><IconLocalisation className="gozly-icon" style={{ width: "58%", height: "58%" }} /></div>
                <div className="dashboard-picker-nom">{e.nom}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  const emplacementActuel = emplacements.find((e) => e.id === emplacementId);

  const debutAujourdhui = bornesJour(dateAujourdhui()).debut;
  // Mode liste : une commande à venir encore « En attente » (nouvelle) s'affiche dans la liste du jour avec le bouton « Traitée ».
  const estAvenirAConfirmer = (c) => etapeCommande(c) === "en_attente" && !!c.date_ramassage && jourQuebec(c.date_ramassage) > dateAujourdhui();
  const visibles = commandes.filter((c) => etapeCommande(c) !== "annulee" && !cacheeWix(c) && correspondRecherche(c, recherche));
  // Modèle Wix : la section d'une commande vient de son statut Wix. La colonne « En livraison » n'apparaît que s'il y a une livraison.
  const idColonne = (c) => (modeWix ? colonneWix(c, etapeCommande(c)) : etapeCommande(c));
  const colonnesAffichees = modeWix ? COLONNES_WIX.filter((col) => col.id !== "livraison" || visibles.some((c) => c.mode === "livraison" || idColonne(c) === "livraison")) : COLONNES;

  // Commandes à venir filtrées (dates + recherche) et regroupées par jour de ramassage.
  const avenirFiltre = avenir.filter((c) => {
    const jour = jourQuebec(c.date_ramassage);
    if (du && jour < du) return false;
    if (au && jour > au) return false;
    return correspondRecherche(c, recherche);
  });
  const jours = [];
  for (const c of avenirFiltre) {
    const jour = jourQuebec(c.date_ramassage);
    let groupe = jours[jours.length - 1];
    if (!groupe || groupe.jour !== jour) {
      groupe = { jour, commandes: [] };
      jours.push(groupe);
    }
    groupe.commandes.push(c);
  }
  if (tri !== "ramassage") for (const g of jours) g.commandes.sort(comparateurCommandes(tri, dateEffective));
  const demain = decalerJour(dateAujourdhui(), 1);
  const debutHier = bornesJour(decalerJour(dateAujourdhui(), -1)).debut;

  // Terminées affichées : mode liste = celles d'aujourd'hui ; 3 sections = celles d'hier et d'aujourd'hui,
  // sauf celles « vidées » (le nettoyage : les plus anciennes disparaissent toutes seules).
  const terminesAffichees = (c) =>
    etapeCommande(c) === "terminee" &&
    (modeSections
      ? new Date(dateEffective(c)) >= new Date(debutHier) && !masquees.has(c.id)
      : new Date(dateEffective(c)) >= new Date(debutAujourdhui));

  // Mode liste : toutes les commandes du jour dans une seule liste. Les commandes à faire d'abord (par heure de
  // ramassage), puis les terminées. Pas d'étape « En attente » : une commande à faire est une commande « Traitée ».
  const parHeure = comparateurCommandes(tri, dateEffective);
  const nouvellesAvenir = modeKiosque === "liste" ? avenir.filter((c) => estAvenirAConfirmer(c) && correspondRecherche(c, recherche)).sort(parHeure) : [];
  const aFaireListe = [...nouvellesAvenir, ...visibles.filter((c) => etapeCommande(c) !== "terminee").sort(parHeure)];
  const terminesListe = visibles.filter(terminesAffichees).sort(parHeure);
  const aAfficherListe = [...aFaireListe, ...terminesListe];

  // Produits restants : les quantités de toutes les commandes pas encore terminées (peu importe la recherche).
  const produitsRestants = () => {
    const sources = restants === "tout" ? [...commandes, ...avenir] : commandes.filter((c) => !c.date_ramassage || jourQuebec(c.date_ramassage) <= dateAujourdhui());
    const totaux = new Map();
    const vues = new Set();
    for (const c of sources) {
      const etape = etapeCommande(c);
      if (vues.has(c.id) || etape === "terminee" || etape === "annulee" || cacheeWix(c)) continue;
      vues.add(c.id);
      for (const it of c.items || []) {
        const options = (it.options || []).join(", ");
        const cle = `${it.nom}|${options}`;
        const ligne = totaux.get(cle) || { cle, nom: it.nom, options, quantite: 0 };
        ligne.quantite += Number(it.quantite) || 0;
        totaux.set(cle, ligne);
      }
    }
    return [...totaux.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }));
  };

  // Boutons : « Accepter » (Wix Restaurants) ou « Traitée » (Boutique, saisie à la main, ou traitement automatique), puis « Terminer ».
  // En affichage « Statuts Wix », les sections suivent les étapes de Wix.
  const libellePremier = (c) => t(motAcceptee(c, traiterAuto && !modeWix) ? "kq.c.wix.Accepted" : "kq.c.traitee");
  const cleStade = (c) => (etapeCommande(c) === "traitee" && motAcceptee(c, traiterAuto) ? "acceptee" : etapeCommande(c));
  const boutonSuivantListe = (c) => {
    const etape = etapeCommande(c);
    if (etape !== "en_attente" && etape !== "traitee") return null;
    const suivante = etape === "en_attente" ? "traitee" : "terminee";
    return (
      <button className="submit-btn" disabled={enCours === c.id} onClick={() => passer(c, suivante)}>
        {suivante === "traitee" ? (
          <>{libellePremier(c)} <IconFlecheDroite className="gozly-icon-inline" /></>
        ) : (
          <>{t("kq.c.terminer")} <IconCrochet className="gozly-icon" /></>
        )}
      </button>
    );
  };

  function renderCarte(c, col, liste = false) {
    const modeTexte = libelleMode(c.mode) ? t(`kq.c.mode.${c.mode}`) : null;
    const clePaiement = c.statut_paiement === "PARTIALLY_REFUNDED" ? "REFUNDED" : c.statut_paiement;
    const paiement = libellePaiement(c) ? t(`kq.c.pay.${clePaiement}`) : null;
    const etat = etatCommande(c);
    return (
      <article className={`cmd-kiosk-card${liste && etapeCommande(c) === "terminee" ? " cmd-kiosk-card-finie" : ""}${etapeCommande(c) === "en_attente" ? " cmd-kiosk-card-attente" : ""}`} key={c.id} ref={anim.ref(c.id)} onClick={() => aConfirmer.size > 0 && confirmerVue(c.id)}>
        <div className="cmd-kiosk-card-top">
          <strong>#{c.numero || "—"}</strong>
          <span>{libelleRamassage(c, locale) ? t("kq.c.ramassageHeure", { h: libelleRamassage(c, locale) }) : heureCommande(c.date_commande, locale)}</span>
        </div>
        {c.client_nom && <div className="cmd-kiosk-client">{c.client_nom}</div>}
        {noteCommande(c) && <div className="cmd-kiosk-note"><IconDocument className="gozly-icon" /> {noteCommande(c)}</div>}
        <div className="cmd-kiosk-tags">
          {liste && etapeCommande(c) === "terminee" && (
            <span className="cmd-kiosk-tag" style={{ color: etat.couleur, fontWeight: 700 }}>
              <IconCrochet className="gozly-icon" /> {t("kq.c.terminee")}
            </span>
          )}
          {liste && etapeCommande(c) !== "terminee" && (
            <span className="cmd-kiosk-tag" style={{ color: etat.couleur, fontWeight: 700 }}>
              {t(`kq.c.stade.${cleStade(c)}`)}
            </span>
          )}
          {modeTexte && <span className="cmd-kiosk-tag">{modeTexte}</span>}
          {c.lieu_nom && <span className="cmd-kiosk-tag">{c.lieu_nom}</span>}
          {paiement && <span className="cmd-kiosk-tag">{paiement}</span>}
          {c.source === "manuel" && <span className="cmd-kiosk-tag">{t("kq.c.manuelle")}</span>}
          {c.date_ramassage && jourQuebec(c.date_ramassage) !== dateAujourdhui() && (
            <span className="cmd-kiosk-tag">
              {new Date(`${jourQuebec(c.date_ramassage)}T12:00:00`).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" })}
            </span>
          )}
        </div>
        <div className="cmd-kiosk-items">
          {(c.items || []).map((it, i) => (
            <div key={i}>
              <strong>{it.quantite} ×</strong> {it.nom}
              {it.options?.length > 0 && <div className="cmd-kiosk-options">{it.options.join(", ")}</div>}
            </div>
          ))}
        </div>
        <div className="cmd-kiosk-total">{formatMontant(c.total, locale)}</div>

        <div className="cmd-kiosk-actions">
          {imprimanteActive && (
            <button className="admin-icon-btn" onClick={() => imprimer(c)} aria-label={t("kq.c.imprimerBon")}>
              <IconImprimante className="gozly-icon" /> {t("kq.c.imprimer")}
            </button>
          )}
          {liste ? (
            boutonSuivantListe(c)
          ) : modeWix ? (
            <>
              {statutPrecedentWix(c, col.id) && (
                <button className="admin-icon-btn" disabled={enCours === c.id} onClick={() => passerWix(c, statutPrecedentWix(c, col.id))}>
                  <IconFlecheGauche className="gozly-icon" /> {t("kq.c.retour")}
                </button>
              )}
              {statutSuivantWix(c, col.id) && (
                <button className="submit-btn" disabled={enCours === c.id} onClick={() => passerWix(c, statutSuivantWix(c, col.id))}>
                  {t(`kq.c.wix.${statutSuivantWix(c, col.id)}`)} <IconFlecheDroite className="gozly-icon-inline" />
                </button>
              )}
            </>
          ) : (
            <>
              {col.id !== "en_attente" && (
                <button className="admin-icon-btn" disabled={enCours === c.id} onClick={() => passer(c, col.id === "terminee" ? "traitee" : "en_attente")}>
                  <IconFlecheGauche className="gozly-icon" /> {t("kq.c.retour")}
                </button>
              )}
              {col.suivante && (
                <button className="submit-btn" disabled={enCours === c.id} onClick={() => passer(c, col.suivante)}>
                  {col.suivante === "traitee" ? (
                    <>{libellePremier(c)} <IconFlecheDroite className="gozly-icon-inline" /></>
                  ) : (
                    <>{t("kq.c.terminer")} <IconCrochet className="gozly-icon" /></>
                  )}
                </button>
              )}
            </>
          )}
          {menuManuelle(c)}
        </div>
      </article>
    );
  }

  // Tableau des commandes à venir (les deux modes). En mode 3 sections, les vraies étapes et le bouton « Traiter » sont gardés.
  const vueAvenir = (
        <div className="cmd-kiosk-avenir">
          <div className="cmd-kiosk-filtres">
            <button className="admin-icon-btn" style={du || au ? { background: "rgba(122,63,224,0.35)", borderColor: "rgba(122,63,224,0.6)" } : undefined} onClick={() => setCalendrierPlage(true)}>
              <IconCalendrier className="gozly-icon" />{" "}
              {du || au
                ? du === au || !au || !du
                  ? dateCourte(du || au)
                  : t("kq.c.duAuLabel", { a: dateCourte(du), b: dateCourte(au) })
                : t("kq.c.choisirDates")}
            </button>
            <button className="admin-icon-btn" onClick={() => { setDu(demain); setAu(demain); }}>
              {t("kq.c.demain")}
            </button>
            <button className="admin-icon-btn" onClick={() => { setDu(demain); setAu(decalerJour(dateAujourdhui(), 7)); }}>
              {t("kq.c.sept")}
            </button>
            <button className="admin-icon-btn" onClick={() => { setDu(demain); setAu(decalerJour(dateAujourdhui(), 30)); }}>
              {t("kq.c.trente")}
            </button>
            <button className="admin-icon-btn" onClick={() => { setDu(""); setAu(""); }}>
              {t("kq.c.tout")}
            </button>
            <span className="cmd-kiosk-compte">
              {t(avenirFiltre.length > 1 ? "kq.c.nbN" : "kq.c.nb1", { n: avenirFiltre.length })}
            </span>
          </div>

          <div className="cmd-kiosk-avenir-liste">
            {jours.length === 0 ? (
              <p className="cmd-kiosk-vide">{t(du || au || recherche ? "kq.c.aucuneAvenirFiltre" : "kq.c.aucuneAvenir")}</p>
            ) : (
              <table className="cmd-kiosk-table">
                <thead>
                  <tr>
                    <th>{t("kq.c.th.heure")}</th>
                    <th>{t("kq.c.th.no")}</th>
                    <th>{t("kq.c.th.client")}</th>
                    <th>{t("kq.c.th.tel")}</th>
                    <th>{t("kq.c.th.articles")}</th>
                    <th>{t("kq.c.th.total")}</th>
                    <th>{t("kq.c.th.etat")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {jours.map((g) => (
                    <Fragment key={g.jour}>
                      <tr className="cmd-kiosk-table-jour">
                        <td colSpan={8}>
                          {new Date(`${g.jour}T12:00:00`).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
                          {" · "}
                          {t(g.commandes.length > 1 ? "kq.c.nbN" : "kq.c.nb1", { n: g.commandes.length })}
                        </td>
                      </tr>
                      {g.commandes.map((c) => {
                        const etat = etatCommande(c);
                        const etatTexte = etat;
                        return (
                          <tr key={c.id} className={etat.id === "en_attente" ? "cmd-kiosk-ligne-attente" : undefined}>
                            <td style={{ whiteSpace: "nowrap" }}>{libelleRamassage(c, locale) || "—"}</td>
                            <td>#{c.numero || "—"}</td>
                            <td>{c.client_nom || "—"}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{c.client_telephone || "—"}</td>
                            <td>
                              {(c.items || []).map((it, i) => (
                                <div key={i}>
                                  {it.quantite} × {it.nom}
                                  {it.options?.length > 0 && <span className="cmd-kiosk-options"> ({it.options.join(", ")})</span>}
                                </div>
                              ))}
                              {noteCommande(c) && <div className="cmd-kiosk-note"><IconDocument className="gozly-icon" /> {noteCommande(c)}</div>}
                            </td>
                            <td style={{ whiteSpace: "nowrap", fontWeight: 700 }}>{formatMontant(c.total, locale)}</td>
                            <td style={{ color: etatTexte.couleur, fontWeight: 600, whiteSpace: "nowrap" }}>{etatTexte.id === "traitee" && motAcceptee(c, traiterAuto) ? t("kq.c.stade.acceptee") : t(`kq.c.etat.${etatTexte.id}`)}</td>
                            <td>
                              <div className="cmd-kiosk-table-actions">
                                {modeSections && etat.id === "en_attente" && (
                                  <button className="submit-btn" disabled={enCours === c.id} onClick={() => passer(c, "traitee", modeWix ? "Accepted" : null)}>
                                    {libellePremier(c)} <IconFlecheDroite className="gozly-icon-inline" />
                                  </button>
                                )}
                                {modeKiosque === "liste" && estAvenirAConfirmer(c) && boutonSuivantListe(c)}
                                {imprimanteActive && (
                                  <button className="admin-icon-btn" onClick={() => imprimer(c)} aria-label={t("kq.c.imprimerBon")}>
                                    <IconImprimante className="gozly-icon" /> {t("kq.c.imprimer")}
                                  </button>
                                )}
                                {boutonsManuelle(c)}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
  );

  return (
    <div className={`cmd-kiosk${restants ? " avec-restants" : ""}`}>
      <header className="cmd-kiosk-head">
        <div>
          <div className="kiosk-entreprise">{entrepriseNom}</div>
          <h2>{t("kq.c.titre")}</h2>
          {emplacements.length > 1 && emplacementActuel && (
            // Succursale de ce kiosque ; un toucher ramène au choix des succursales.
            <button type="button" className="admin-icon-btn" style={{ marginTop: "6px" }} onClick={() => { setEmplacementId(null); try { window.localStorage.removeItem(`gozly_emplacement_id_${entrepriseId}`); } catch {} }}>
              <IconLocalisation className="gozly-icon" /> {emplacementActuel.nom}
            </button>
          )}
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <span className="cmd-kiosk-recherche-boite">
            {tablette ? (
              // Tablette : toucher la recherche ouvre une fenêtre avec le clavier de Gozly (pas celui du système).
              <input
                type="text"
                className="cmd-kiosk-recherche"
                value={recherche}
                readOnly
                inputMode="none"
                onClick={() => setRechercheOuverte(true)}
                onFocus={() => setRechercheOuverte(true)}
                placeholder={t("kq.c.rechercher")}
              />
            ) : (
              <input
                type="text"
                className="cmd-kiosk-recherche"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder={t("kq.c.rechercher")}
              />
            )}
            {recherche && (
              // Petit X : efface la recherche d'un coup et ramène toute la liste des commandes.
              <button type="button" className="cmd-kiosk-recherche-x" onClick={() => setRecherche("")} aria-label={t("kq.c.effacerRecherche")}>
                <IconX className="gozly-icon" />
              </button>
            )}
          </span>
          <button
            className={`admin-icon-btn${vue === "avenir" ? " active" : ""}`}
            style={vue === "avenir" ? { background: "rgba(122,63,224,0.35)", borderColor: "rgba(122,63,224,0.6)" } : undefined}
            onClick={() => setVue((v) => (v === "avenir" ? "jour" : "avenir"))}
          >
            {vue === "avenir" ? <><IconFlecheGauche className="gozly-icon" /> {t("kq.c.voirJour")}</> : <><IconCalendrier className="gozly-icon" /> {t("kq.c.voirAvenir", { n: avenir.length })}</>}
          </button>
          <button className="submit-btn" onClick={() => setModal(true)}>
            {t("kq.c.nouvelle")}
          </button>
          <MenuAffichage son={son} sonActif={sonActif} onSon={basculerSon} tri={tri} onTri={choisirTri} onRestants={() => setRestants("jour")} t={t} />
        </div>
      </header>
      {message && <p className={`settings-msg ${message.type}`}>{message.text}</p>}

      {sonActif && sonVerrouille && (
        <button type="button" className="cmd-kiosk-son-bloque" onClick={basculerSon}>
          <IconClocheBarree className="gozly-icon" /> {t("kq.c.sonBloque")}
        </button>
      )}

      {nbAConfirmer > 0 && (
        <div className="cmd-kiosk-alerte" role="status">
          <span>
            <IconCloche className="gozly-icon" /> {t("kq.c.nouvelleEnLigne")}
          </span>
          <button type="button" className="admin-icon-btn" onClick={() => setAConfirmer(new Set())}>
            {t("kq.c.arreterSon")}
          </button>
        </div>
      )}

      {vue === "avenir" ? (
        vueAvenir
      ) : modeKiosque === "liste" ? (
        <div className="cmd-kiosk-liste-wrap">
          <div className="cmd-kiosk-liste">
            {aAfficherListe.length === 0 ? (
              <p className="cmd-kiosk-vide">{t(recherche.trim() ? "kq.c.aucunePourRecherche" : "kq.c.aucune")}</p>
            ) : (
              aAfficherListe.map((c) => renderCarte(c, COLONNES.find((col) => col.id === etapeCommande(c)) || COLONNES[1], true))
            )}
          </div>
        </div>
      ) : (
      <div className={`cmd-kiosk-cols${modeWix ? ` cmd-kiosk-cols-${colonnesAffichees.length}` : ""}`}>
        {colonnesAffichees.map((col) => {
          const liste = visibles
            .filter((c) => (col.id === "terminee" ? terminesAffichees(c) : idColonne(c) === col.id))
            .sort(parHeure);
          return (
            <section className="cmd-kiosk-col" key={col.id}>
              <div className="cmd-kiosk-col-head" style={{ borderColor: col.couleur }}>
                <span>{t(`kq.c.col.${!modeWix && col.id === "traitee" && !traiterAuto ? "acceptee" : col.id}`)}</span>
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {col.id === "terminee" && liste.length > 0 && (
                    <button className="admin-icon-btn" onClick={() => viderTerminees(liste)}>
                      {t("kq.c.vider")}
                    </button>
                  )}
                  <span className="cmd-kiosk-count">{liste.length}</span>
                </span>
              </div>

              <div className="cmd-kiosk-col-liste">
              {liste.length === 0 && <p className="cmd-kiosk-vide">{t("kq.c.aucuneCol")}</p>}

              {liste.map((c) => renderCarte(c, col))}
              </div>
            </section>
          );
        })}
      </div>
      )}

      {restants && (
          <aside className="cmd-restants">
            <div className="modal-head">
              <h3>{t("kq.c.restants")}</h3>
              <button type="button" className="admin-icon-btn" onClick={() => setRestants(null)}>
                {t("kq.c.fermer")}
              </button>
            </div>
            <div className="cmd-restants-choix">
              {["jour", "tout"].map((id) => (
                <button type="button" key={id} className={restants === id ? "submit-btn" : "admin-icon-btn"} aria-pressed={restants === id} onClick={() => setRestants(id)}>
                  {t(`kq.c.restants.${id}`)}
                </button>
              ))}
            </div>
            <ul>
              {produitsRestants().map((p) => (
                <li key={p.cle}>
                  <span>
                    {p.nom}
                    {p.options && <span className="cmd-kiosk-options"> ({p.options})</span>}
                  </span>
                  <strong>{p.quantite}</strong>
                </li>
              ))}
            </ul>
            {produitsRestants().length === 0 && <p className="cmd-kiosk-vide">{t("kq.c.restants.aucun")}</p>}
          </aside>
      )}

      {calendrierPlage && (
        <div className="modal-overlay" onClick={() => setCalendrierPlage(false)}>
          <div className="sg-panneau sg-autonome" onClick={(e) => e.stopPropagation()}>
            <div className="sg-interne">
              <CalendrierPlage
                debut={du}
                fin={au}
                onValider={(a, b) => { setDu(a); setAu(b); }}
                onFermer={() => setCalendrierPlage(false)}
                langue={langue}
              />
            </div>
          </div>
        </div>
      )}

      {rechercheOuverte && (
        <div className="modal-overlay" onClick={() => setRechercheOuverte(false)}>
          <SaisieGozly actif>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h3>{t("kq.c.rechercher")}</h3>
                <button type="button" className="admin-icon-btn" onClick={() => setRechercheOuverte(false)}>
                  {t("kq.c.fermer")}
                </button>
              </div>
              <ChampGozly id="cmd-recherche" type="texte" label={t("kq.c.rechercher")} placeholder={t("kq.c.rechercher")} value={recherche} onChange={setRecherche} autoOuvrir style={{ width: "100%", boxSizing: "border-box", margin: 0 }} />
              {recherche && (
                <button type="button" className="admin-icon-btn" style={{ marginTop: "10px" }} onClick={() => setRecherche("")}>
                  {t("kq.c.effacerRecherche")}
                </button>
              )}
            </div>
          </SaisieGozly>
        </div>
      )}

      {aRetirer && (
        <div className="modal-overlay" onClick={() => setARetirer(null)}>
          <div className="modal-card" style={{ maxWidth: "420px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <h3>{t("kq.c.retirerTitre", { n: aRetirer.numero })}</h3>
            <p style={{ color: "var(--text-dim)" }}>{t("kq.c.retirerTexte")}</p>
            <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
              <button type="button" className="admin-icon-btn" style={{ flex: 1, padding: "14px" }} onClick={() => setARetirer(null)}>
                {t("kq.c.annuler")}
              </button>
              <button type="button" className="submit-btn" style={{ flex: 1, padding: "14px" }} disabled={enCours === aRetirer.id} onClick={() => retirer(aRetirer)}>
                {t("kq.c.retirer")}
              </button>
            </div>
          </div>
        </div>
      )}

      {aAnnuler && (
        <div className="modal-overlay" onClick={() => setAAnnuler(null)}>
          <div className="modal-card" style={{ maxWidth: "420px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <h3>{t("kq.c.annulerTitre", { n: aAnnuler.numero })}</h3>
            <p style={{ color: "var(--text-dim)" }}>{t("kq.c.annulerTexte")}</p>
            <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
              <button type="button" className="admin-icon-btn" style={{ flex: 1, padding: "14px" }} onClick={() => setAAnnuler(null)}>
                {t("kq.c.garder")}
              </button>
              <button type="button" className="submit-btn" style={{ flex: 1, padding: "14px" }} disabled={enCours === aAnnuler.id} onClick={() => annuler(aAnnuler)}>
                {t("kq.c.annulerCommande")}
              </button>
            </div>
          </div>
        </div>
      )}

      {aModifier && (
        <LangueProvider>
          <CommandeEmployeModal
            key={aModifier.id}
            commande={aModifier}
            saisieGozly={tablette}
            catalogue
            dateParDefaut={dateAujourdhui()}
            chargerProduits={() => chargerProduitsInventaire(entrepriseId)}
            chargerCategories={() => chargerCategoriesInventaire(entrepriseId)}
            enregistrer={(c) =>
              aModifier.source === "manuel" ? modifierCommandeManuelle(entrepriseId, aModifier.id, c) : modifierCommandeEnLigne(entrepriseId, aModifier.id, c)
            }
            onClose={() => setAModifier(null)}
            onSaved={() => {
              setAModifier(null);
              charger();
              chargerAvenir();
            }}
          />
        </LangueProvider>
      )}

      {modal && (
        <LangueProvider>
          <CommandeEmployeModal
            // Tablette (écran tactile) : le clavier, le calendrier et le choix d'heure de Gozly. ?saisie=gozly pour l'essayer sur un ordinateur.
            catalogue
            saisieGozly={saisieGozlyActive()}
            dateParDefaut={dateAujourdhui()}
            chargerProduits={() => chargerProduitsInventaire(entrepriseId)}
            chargerCategories={() => chargerCategoriesInventaire(entrepriseId)}
            enregistrer={(c) => creerCommandeManuelle(entrepriseId, { ...c, lieu_nom: emplacements.length > 1 ? emplacementActuel?.nom : undefined })}
            onClose={() => setModal(false)}
            onSaved={() => {
              setModal(false);
              charger();
              chargerAvenir();
            }}
          />
        </LangueProvider>
      )}
    </div>
  );
}
