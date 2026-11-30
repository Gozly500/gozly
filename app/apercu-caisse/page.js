"use client";

// Prototype de caisse (local, non commité) : tout reste dans le navigateur de l'appareil (localStorage). Les montants sont en cents.
import { useEffect, useMemo, useState } from "react";
import {
  IconImprimante, IconLoupe, IconPlus, IconX, IconPaniers, IconCrochet, IconMaison, IconEngrenage, IconDocument, IconBoite, IconCategorie,
} from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, calculer, kilos, montantLigne, titreExtras, titreRabais, retirerChiffre } from "./outils";
import { Ligne, MenuPanier } from "./panier";
import { PageProduit } from "./page-produit";
import { publierEcranClient } from "./ecran-client";
import { FenetreRabais } from "./rabais";
import { FenetreNom, FenetrePaniers } from "./paniers";
import { Fenetre } from "./fenetre";
import { ACCUEIL_DEPART, CATEGORIES, COMMANDES, ETABLISSEMENT_DEPART, PRODUITS, RABAIS_DEPART } from "./donnees";
import { Accueil, Tuile, lireCase } from "./accueil";
import { Parametres } from "./parametres";
import { Catalogue } from "./catalogue";
import { Connexion } from "./connexion";
import { FenetreArgent, ImpressionRapport, Rapport, cleJour } from "./rapport";
import { FenetreNip } from "./nip";
import { COMMERCE_DEPART, Recu } from "./recu";
import { FenetreCommandes, lignesDeCommande } from "./commandes";
import "./caisse.css";
import "./boutons.css";
import "./theme.css";

const CLE = "gozly-caisse-ventes";
const CLE_RABAIS = "gozly-caisse-rabais-liste";
const CLE_PANIERS = "gozly-caisse-paniers";
const CLE_ACCUEIL = "gozly-caisse-accueil";
const CLE_APPAREILS = "gozly-caisse-appareils";
const CLE_COMMANDES = "gozly-caisse-commandes-terminees";
const CLE_TIROIRS = "gozly-caisse-tiroirs";
const CLE_FOND = "gozly-caisse-fond";
const CLE_GESTION = "gozly-caisse-gestion";
const CLE_CLOTURES = "gozly-caisse-clotures";
const CLE_COMMERCE = "gozly-caisse-commerce";
const CLE_TAILLE = "gozly-caisse-taille";
const CLE_THEME = "gozly-caisse-theme";
const CLE_OUVERTE = "gozly-caisse-ouverte";
const CLE_ACCENT = "gozly-caisse-couleur";
const CLE_ETABLISSEMENT = "gozly-caisse-etablissement";
const CLE_CONNECTE = "gozly-caisse-connecte";

// Saisie d'un nombre entier au pavé (grammes ou cents).
function useSaisie() {
  const [valeur, setValeur] = useState(0);
  return {
    valeur,
    fixer: setValeur,
    chiffre: (c) => setValeur((n) => ajouterChiffre(n, c)),
    efface: () => setValeur(retirerChiffre),
  };
}

function FenetreLibre({ onAjouter, onFermer }) {
  const s = useSaisie();
  const [taxe, setTaxe] = useState(true);
  return (
    <Fenetre titre="Montant libre" onFermer={onFermer}>
      <div className="cs-ecran"><strong>{argent(s.valeur)}</strong></div>
      <div className="cs-choix">
        <button className={taxe ? "actif" : ""} onClick={() => setTaxe(true)}>Taxable</button>
        <button className={!taxe ? "actif" : ""} onClick={() => setTaxe(false)}>Non taxable</button>
      </div>
      <Pave onChiffre={s.chiffre} onEfface={s.efface} />
      <button className="cs-gros" disabled={!s.valeur} onClick={() => onAjouter(s.valeur, taxe)}>Ajouter</button>
    </Fenetre>
  );
}

function FenetrePaiement({ du, onSaisie, onPayer, onFermer }) {
  const s = useSaisie();
  useEffect(() => onSaisie(s.valeur), [s.valeur]);
  const rapides = [...new Set([du, ...[500, 1000, 2000, 5000, 10000].map((b) => Math.ceil(du / b) * b)])].slice(0, 5);
  const monnaie = s.valeur - du;
  return (
    <Fenetre titre="Comptant" onFermer={onFermer} large>
      <div className="cs-paiement">
        <div className="cs-paiement-gauche">
          <div className="cs-somme"><span>À payer</span><strong>{argent(du)}</strong></div>
          <div className="cs-somme"><span>Reçu</span><strong>{argent(s.valeur)}</strong></div>
          <div className={"cs-somme monnaie" + (monnaie >= 0 ? " ok" : "")}>
            <span>{monnaie >= 0 ? "À rendre" : "Manque"}</span><strong>{argent(Math.abs(monnaie))}</strong>
          </div>
          <div className="cs-rapides">
            {rapides.map((m, i) => (
              <button key={m} onClick={() => s.fixer(m)}>{i === 0 ? "Exact" : argent(m)}</button>
            ))}
          </div>
        </div>
        <div>
          <Pave onChiffre={s.chiffre} onEfface={s.efface} />
          <button className="cs-gros" disabled={monnaie < 0} onClick={() => onPayer(s.valeur)}>Terminer</button>
        </div>
      </div>
    </Fenetre>
  );
}

export default function ApercuCaisse() {
  const [cases, setCases] = useState(ACCUEIL_DEPART);
  const [pageAccueil, setPageAccueil] = useState(0);
  const [categorie, setCategorie] = useState("tout"); // le filtre de la page Produits
  const [appareils, setAppareils] = useState({});
  const [terminees, setTerminees] = useState([]); // commandes payées
  const [commandeId, setCommandeId] = useState(null); // la commande dans le panier
  const [tiroirs, setTiroirs] = useState({}); // fond et compte du tiroir, par journée
  const [fond, setFond] = useState(0); // fond de caisse par défaut
  const [gestion, setGestion] = useState({}); // auth : NIP demandé pour encaisser
  const [clotures, setClotures] = useState({}); // journées fermées
  const [commerce, setCommerce] = useState(COMMERCE_DEPART); // les informations imprimées sur le reçu
  const [taille, setTaille] = useState("moyenne"); // grosseur des cases de produits
  const [theme, setTheme] = useState("sombre"); // sombre | clair
  const [accent, setAccent] = useState("gozly"); // la couleur de surbrillance
  const [ouverte, setOuverte] = useState(null); // la caisse, après une première fermeture ou ouverture
  const [connecte, setConnecte] = useState(null); // au compte Gozly ; null le temps de le lire
  const [etablissement, setEtablissement] = useState(ETABLISSEMENT_DEPART); // l’entreprise et la succursale de la caisse
  const [recherche, setRecherche] = useState("");
  const [panier, setPanier] = useState([]);
  const [rabais, setRabais] = useState(null);
  const [favoris, setFavoris] = useState(RABAIS_DEPART);
  const [fiche, setFiche] = useState(null);
  const [fenetre, setFenetre] = useState(null);
  const [ventes, setVentes] = useState([]);
  const [aImprimer, setAImprimer] = useState(null);
  const [page, setPage] = useState("accueil");
  const [paniers, setPaniers] = useState([]);
  const [nomPanier, setNomPanier] = useState("");
  const [nouveauRabais, setNouveauRabais] = useState(false);

  function enregistrerPaniers(liste) {
    setPaniers(liste);
    localStorage.setItem(CLE_PANIERS, JSON.stringify(liste));
  }

  // Garde un réglage ou une liste sur l'appareil.
  const garder = (cle, changer) => (valeur) => {
    changer(valeur);
    localStorage.setItem(cle, JSON.stringify(valeur));
  };

  // Un panier vidé ligne par ligne n'est plus celui de personne.
  useEffect(() => {
    if (panier.length) return;
    setNomPanier("");
    setCommandeId(null);
  }, [panier.length]);

  useEffect(() => {
    try { setConnecte(JSON.parse(localStorage.getItem(CLE_CONNECTE)) === true); } catch { setConnecte(false); }
    try { setFond(JSON.parse(localStorage.getItem(CLE_FOND)) || 0); } catch {}
    try { setEtablissement(JSON.parse(localStorage.getItem(CLE_ETABLISSEMENT)) || ETABLISSEMENT_DEPART); } catch {}
    try { setOuverte(JSON.parse(localStorage.getItem(CLE_OUVERTE))); } catch {}
    try { setAccent(JSON.parse(localStorage.getItem(CLE_ACCENT)) || "gozly"); } catch {}
    try { setTheme(JSON.parse(localStorage.getItem(CLE_THEME)) || "sombre"); } catch {}
    try { setTaille(JSON.parse(localStorage.getItem(CLE_TAILLE)) || "moyenne"); } catch {}
    try { setCommerce(JSON.parse(localStorage.getItem(CLE_COMMERCE)) || COMMERCE_DEPART); } catch {}
    try { setGestion(JSON.parse(localStorage.getItem(CLE_GESTION)) || {}); } catch {}
    try { setClotures(JSON.parse(localStorage.getItem(CLE_CLOTURES)) || {}); } catch {}
    try { setTiroirs(JSON.parse(localStorage.getItem(CLE_TIROIRS)) || {}); } catch {}
    try { setCases(JSON.parse(localStorage.getItem(CLE_ACCUEIL)) || ACCUEIL_DEPART); } catch {}
    try { setAppareils(JSON.parse(localStorage.getItem(CLE_APPAREILS)) || {}); } catch {}
    try { setTerminees(JSON.parse(localStorage.getItem(CLE_COMMANDES)) || []); } catch {}
    try { setVentes(JSON.parse(localStorage.getItem(CLE)) || []); } catch {}
    try { setPaniers(JSON.parse(localStorage.getItem(CLE_PANIERS)) || []); } catch {}
    try { setFavoris(JSON.parse(localStorage.getItem(CLE_RABAIS)) || RABAIS_DEPART); } catch {}
  }, []);

  function enregistrerFavoris(liste) {
    setFavoris(liste);
    localStorage.setItem(CLE_RABAIS, JSON.stringify(liste));
  }

  function enregistrer(liste) {
    setVentes(liste);
    localStorage.setItem(CLE, JSON.stringify(liste));
  }

  // Le reçu doit être dans la page avant d'ouvrir l'impression.
  useEffect(() => {
    if (!aImprimer) return;
    window.print();
    setAImprimer(null);
  }, [aImprimer]);

  const totaux = useMemo(() => calculer(panier, rabais), [panier, rabais]);
  const [recu, setRecu] = useState(0); // l'argent tapé pendant le paiement

  // Le deuxième écran suit la caisse : panier, paiement, puis remerciement.
  useEffect(() => {
    if (fenetre?.type === "fin") publierEcranClient({ vue: "merci", theme, accent, commerce, monnaie: fenetre.vente.recu - fenetre.vente.comptant });
    else publierEcranClient({ vue: fenetre?.type === "paiement" ? "paiement" : "panier", theme, accent, commerce, panier, totaux, recu });
  }, [panier, totaux, fenetre, recu, commerce, theme, accent]);
  const trouves = recherche ? PRODUITS.filter((p) => p.nom.toLowerCase().includes(recherche.toLowerCase())) : [];
  // La page Produits : tout le catalogue, filtré par catégorie (la recherche passe par-dessus).
  const catalogue = recherche ? trouves : PRODUITS.filter((p) => categorie === "tout" || p.cat === categorie);
  // Une commande déjà dans un panier (en cours ou de côté) ne se propose pas une deuxième fois.
  const commandes = COMMANDES.filter((c) => !terminees.includes(c.id) && c.id !== commandeId && !paniers.some((p) => p.commandeId === c.id));

  const fermer = () => setFenetre(null);

  function appliquerRabais(r) {
    setRabais((actuel) => (actuel?.id === r.id ? null : r));
  }

  function importer(commande) {
    setPanier(lignesDeCommande(commande));
    setRabais(null);
    setNomPanier(commande.nom);
    setCommandeId(commande.id);
    fermer();
  }

  function annulerVente(numero) {
    const vente = ventes.find((v) => v.numero === numero);
    enregistrer(ventes.map((v) => (v.numero === numero ? { ...v, annulee: true } : v)));
    // La commande d'une vente annulée redevient à faire.
    if (vente?.commandeId) garder(CLE_COMMANDES, setTerminees)(terminees.filter((id) => id !== vente.commandeId));
  }

  // Ajoute au panier ; le même article au même prix s'additionne (sauf au poids, au montant ou avec un rabais).
  function ajouter(article) {
    setPanier((liste) => {
      const i = article.kg || article.montant || article.rabais ? -1
        : liste.findIndex((l) => l.id === article.id && l.nom === article.nom && l.prix === article.prix && titreExtras(l) === titreExtras(article) && !l.rabais);
      if (i === -1) return [...liste, { ...article, cle: `${article.id}-${Date.now()}` }];
      return liste.map((l, j) => (j === i ? { ...l, qte: l.qte + article.qte } : l));
    });
  }

  const ouvrirFiche = (produit, ligne, el) => setFiche({ produit, cle: ligne?.cle, origine: el?.getBoundingClientRect(), k: Date.now() });

  function toucher(p, el) {
    if (p.kg || p.montant || p.variantes || p.extras) return ouvrirFiche(p, null, el);
    ajouter({ ...p, qte: 1 });
  }

  // Modifier une ligne : la page grandit depuis la case du produit si elle est à l'écran, sinon depuis le milieu.
  function modifier(ligne) {
    const el = [...document.querySelectorAll(`.cs-catalogue [data-produit="${ligne.id}"]`)].find((x) => !x.closest("[inert]"));
    ouvrirFiche(PRODUITS.find((p) => p.id === ligne.id) || { id: 0, nom: ligne.nom }, ligne, el);
  }

  useEffect(() => setFiche(null), [page]);

  const retirer = (cle) => setPanier((liste) => liste.filter((l) => l.cle !== cle));

  function vider() {
    setPanier([]);
    setRabais(null);
    setNomPanier("");
    setCommandeId(null);
  }

  function mettreDeCote(nom) {
    enregistrerPaniers([...paniers, { id: Date.now(), nom, date: new Date().toISOString(), lignes: panier, rabais, commandeId }]);
    vider();
    fermer();
  }

  // Le panier repris remplace celui en cours et quitte la liste.
  function reprendre(garde) {
    setPanier(garde.lignes);
    setRabais(garde.rabais);
    setNomPanier(garde.nom);
    setCommandeId(garde.commandeId || null);
    enregistrerPaniers(paniers.filter((p) => p.id !== garde.id));
    fermer();
  }

  // Fermée, elle le reste (même le lendemain) jusqu'à ce qu'un employé l'ouvre.
  const caisseFermee = ouverte === null ? !!clotures[cleJour(new Date())] : !ouverte;

  function ouvrirCaisse(montant, employe) {
    const jour = cleJour(new Date());
    const maintenant = new Date().toISOString();
    const dejaServi = ventes.some((v) => cleJour(v.date) === jour);
    garder(CLE_TIROIRS, setTiroirs)({ ...tiroirs, [jour]: { fond: montant, depuis: dejaServi ? maintenant : undefined, ouverture: { par: employe, date: maintenant } } });
    const reste = { ...clotures };
    delete reste[jour];
    garder(CLE_CLOTURES, setClotures)(reste);
    garder(CLE_OUVERTE, setOuverte)(true);
    fermer();
  }

  function encaisser() {
    if (caisseFermee) return setFenetre({ type: "ouvrir" });
    setRecu(0);
    setFenetre({ type: gestion.auth ? "nip" : "paiement" });
  }

  function payer(recu) {
    const vente = { numero: (ventes.at(-1)?.numero || 0) + 1, date: new Date().toISOString(), lignes: panier, recu, ...totaux, commandeId, client: commandeId ? nomPanier : null, employe: fenetre.employe || null };
    enregistrer([...ventes, vente]);
    if (commandeId) garder(CLE_COMMANDES, setTerminees)([...terminees, commandeId]);
    vider();
    setFenetre({ type: "fin", vente });
  }

  if (!connecte) {
    return (
      <div className={`cs-page taille-${taille} ${theme} accent-${accent}`}>
        {connecte === false && <Connexion onConnecte={() => { setPage("accueil"); garder(CLE_CONNECTE, setConnecte)(true); }} />}
      </div>
    );
  }

  return (
    <div className={`cs-page taille-${taille} ${theme} accent-${accent}`}>
      <nav className="cs-nav">
        <button className={page === "accueil" ? "actif" : ""} onClick={() => setPage("accueil")}><IconMaison className="gozly-icon" /> Accueil</button>
        <button className={page === "produits" ? "actif" : ""} onClick={() => setPage("produits")}><IconBoite className="gozly-icon" /> Produits</button>
        <button className={page === "catalogue" ? "actif" : ""} onClick={() => setPage("catalogue")}><IconCategorie className="gozly-icon" /> Catalogue</button>
        <button className={page === "rapport" ? "actif" : ""} onClick={() => setPage("rapport")}><IconDocument className="gozly-icon" /> Rapport</button>
        <button className={"bas" + (page === "parametres" ? " actif" : "")} onClick={() => setPage("parametres")}><IconEngrenage className="gozly-icon" /> Paramètres</button>
      </nav>
      {page === "rapport" ? (
        <Rapport ventes={ventes} ouverte={!caisseFermee} onFermee={() => garder(CLE_OUVERTE, setOuverte)(false)} onOuvrir={() => setFenetre({ type: "ouvrir" })} clotures={clotures} onClotures={garder(CLE_CLOTURES, setClotures)} fondDefaut={fond} tiroirs={tiroirs} onTiroirs={garder(CLE_TIROIRS, setTiroirs)} onAnnuler={annulerVente}
          onImprimerVente={(v) => setAImprimer({ ...v })} onImprimerRapport={(rapport) => setAImprimer({ rapport })} />
      ) : page === "catalogue" ? (
        <Catalogue favoris={favoris} onFavoris={enregistrerFavoris} onNouveauRabais={() => setNouveauRabais(true)} />
      ) : page === "parametres" ? (
        <Parametres onDeconnecter={() => { setFenetre(null); garder(CLE_CONNECTE, setConnecte)(false); }} etablissement={etablissement} onEtablissement={garder(CLE_ETABLISSEMENT, setEtablissement)} accent={accent} onAccent={garder(CLE_ACCENT, setAccent)} theme={theme} onTheme={garder(CLE_THEME, setTheme)} taille={taille} onTaille={garder(CLE_TAILLE, setTaille)} commerce={commerce} onCommerce={garder(CLE_COMMERCE, setCommerce)} gestion={gestion} onGestion={garder(CLE_GESTION, setGestion)} fond={fond} onFond={garder(CLE_FOND, setFond)} cases={cases} onCases={garder(CLE_ACCUEIL, setCases)} favoris={favoris} onNouveauRabais={() => setNouveauRabais(true)}
          appareils={appareils} onAppareils={garder(CLE_APPAREILS, setAppareils)} />
      ) : (
      <>
      <main className="cs-catalogue">
        <div className="cs-barre">
          <label className="cs-recherche">
            <IconLoupe className="gozly-icon" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher un produit" />
          </label>
          <button className="cs-secondaire" onClick={() => setFenetre({ type: "libre" })}><IconPlus className="gozly-icon" /> Montant libre</button>
        </div>
        {page === "produits" && (
          <div className="cs-categories">
            {[{ id: "tout", nom: "Tout" }, ...CATEGORIES].map((c) => (
              <button key={c.id} className={categorie === c.id && !recherche ? "actif" : ""} onClick={() => { setCategorie(c.id); setRecherche(""); }}>{c.nom}</button>
            ))}
          </div>
        )}
        {recherche || page === "produits" ? (
          <div className="cs-grille" key={recherche ? "recherche" : categorie}>
            {catalogue.map((p, i) => <Tuile key={p.id} rang={i} contenu={lireCase({ type: "produit", id: p.id }, favoris)} onClick={(e) => toucher(p, e.currentTarget)} onLong={(el) => ouvrirFiche(p, null, el)} />)}
          </div>
        ) : (
          <Accueil cases={cases} favoris={favoris} rabais={rabais} page={pageAccueil} onPage={setPageAccueil} onProduit={toucher} onLong={(p, el) => ouvrirFiche(p, null, el)} onRabais={appliquerRabais} />
        )}
      </main>

      <aside className="cs-panier">
        <div className="cs-panier-tete">
          <h2>{nomPanier || "Panier"}</h2>
          <MenuPanier rabais={rabais} onRabais={setRabais} favoris={favoris} onFavoris={enregistrerFavoris} onNouveauRabais={() => setNouveauRabais(true)}
            vide={!panier.length} onVider={vider} nbPaniers={paniers.length}
            nbCommandes={commandes.length} onCommandes={() => setFenetre({ type: "commandes" })}
            onEnregistrer={() => setFenetre({ type: "garder" })} onPaniers={() => setFenetre({ type: "paniers" })} />
        </div>
        <div className="cs-lignes">
          {panier.length === 0 && <div className="cs-vide"><IconPaniers className="gozly-icon" /></div>}
          {panier.map((l) => (
            <Ligne key={l.cle} ligne={l} onRetirer={() => retirer(l.cle)} onOuvrir={() => modifier(l)} />
          ))}
        </div>
        <div className="cs-pied">
          {rabais && (
            <div className="cs-total rabais">
              <span>Rabais · {titreRabais(rabais)}</span>
              <button onClick={() => setRabais(null)} aria-label="Retirer le rabais"><IconX className="gozly-icon" /></button>
            </div>
          )}
          {totaux.rabais > 0 && <div className="cs-total rabais"><span>Économie</span><span>-{argent(totaux.rabais)}</span></div>}
          <div className="cs-total"><span>Sous-total</span><span>{argent(totaux.sousTotal)}</span></div>
          <div className="cs-total"><span>TPS</span><span>{argent(totaux.tps)}</span></div>
          <div className="cs-total"><span>TVQ</span><span>{argent(totaux.tvq)}</span></div>
          <div className="cs-total grand"><span>Total</span><span key={totaux.total}>{argent(totaux.total)}</span></div>
          <button className={"cs-gros" + (caisseFermee ? " ouvrir" : "")} disabled={!panier.length && !caisseFermee} onClick={encaisser}>
            {caisseFermee ? "Ouvrir la caisse" : `Encaisser ${panier.length ? argent(totaux.comptant) : ""}`}
          </button>
        </div>
      </aside>
      </>
      )}

      {fiche && (!fiche.cle || panier.some((l) => l.cle === fiche.cle)) && (
        <PageProduit key={fiche.k} produit={fiche.produit} ligne={panier.find((l) => l.cle === fiche.cle)} origine={fiche.origine}
          favoris={favoris} onFavoris={enregistrerFavoris} onNouveauRabais={() => setNouveauRabais(true)}
          onFermer={() => setFiche(null)}
          onRetirer={() => { retirer(fiche.cle); setFiche(null); }}
          onValider={(article) => {
            if (fiche.cle) setPanier((x) => x.map((l) => (l.cle === article.cle ? article : l)));
            else ajouter(article);
            setFiche(null);
          }} />
      )}
      {fenetre?.type === "garder" && <FenetreNom depart={nomPanier} onValider={mettreDeCote} onFermer={fermer} />}
      {fenetre?.type === "paniers" && (
        <FenetrePaniers paniers={paniers} occupe={panier.length > 0} onReprendre={reprendre} onFermer={fermer}
          onSupprimer={(id) => enregistrerPaniers(paniers.filter((p) => p.id !== id))} />
      )}
      {fenetre?.type === "commandes" && <FenetreCommandes commandes={commandes} occupe={panier.length > 0} onImporter={importer} onFermer={fermer} />}
      {fenetre?.type === "libre" && (
        <FenetreLibre onFermer={fermer} onAjouter={(prix, taxe) => {
          setPanier((x) => [...x, { id: 0, cle: `libre-${Date.now()}`, nom: "Montant libre", prix, taxe, qte: 1 }]);
          fermer();
        }} />
      )}
      {fenetre?.type === "ouvrir" && <FenetreNip titre="Ouvrir la caisse" onFermer={fermer} onValide={(e) => setFenetre({ type: "depart", employe: e.nom })} />}
      {fenetre?.type === "depart" && (
        <FenetreArgent titre="Montant de départ" depart={fond} bouton="Ouvrir la caisse" classe="ouvrir" onFermer={fermer} onValider={(montant) => ouvrirCaisse(montant, fenetre.employe)} />
      )}
      {fenetre?.type === "nip" && <FenetreNip titre="NIP" onFermer={fermer} onValide={(e) => setFenetre({ type: "paiement", employe: e.nom })} />}
      {fenetre?.type === "paiement" && <FenetrePaiement du={totaux.comptant} onSaisie={setRecu} onPayer={payer} onFermer={fermer} />}
      {fenetre?.type === "fin" && (
        <Fenetre titre={`Vente n° ${fenetre.vente.numero}`} onFermer={fermer}>
          <div className="cs-fin">
            <IconCrochet className="gozly-icon" />
            <span>À rendre</span>
            <strong>{argent(fenetre.vente.recu - fenetre.vente.comptant)}</strong>
            {fenetre.vente.client && <em>Commande de {fenetre.vente.client} terminée</em>}
          </div>
          <button className="cs-secondaire pleine" onClick={() => setAImprimer({ ...fenetre.vente })}><IconImprimante className="gozly-icon" /> Imprimer le reçu</button>
          <button className="cs-gros" onClick={fermer}>Nouvelle vente</button>
        </Fenetre>
      )}
      {nouveauRabais && (
        <FenetreRabais onFermer={() => setNouveauRabais(false)} onAjouter={(r) => { enregistrerFavoris([...favoris, r]); setNouveauRabais(false); }} />
      )}
      {aImprimer && (aImprimer.rapport ? <ImpressionRapport {...aImprimer.rapport} /> : <Recu vente={aImprimer} commerce={commerce} />)}
    </div>
  );
}
