"use client";

// Création et modification d'un produit : prix fixe ou variable (au poids ou au montant), variantes et extras.
// Une fois la caisse branchée, ça passera par l'inventaire Gozly.
import { useState } from "react";
import { IconCorbeille, IconFlecheGauche, IconPlus } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, retirerChiffre } from "./outils";
import { CATEGORIES, PRODUITS } from "./donnees";
import { ClavierTexte } from "./paniers";
import { useLecteur } from "./lecteur";
import { SelecteurPage } from "./selecteur";

// Les champs écrits au clavier : [titre, sorte de clavier, longueur].
const TEXTES = { nom: ["Nom du produit", "texte", 60], sku: ["SKU", "texte", 30], code: ["Code-barres", "entier", 14] };

// [clé, titre de la section, titre d'un élément, bouton d'ajout]
const LISTES = [
  ["variantes", "Variantes", "Variante", "Ajouter une variante"],
  ["extras", "Extras", "Extra", "Ajouter un extra"],
];

export function PageEditionProduit({ produit, onValider, onSupprimer, onFermer }) {
  const [p, setP] = useState(() => ({ cat: "", nom: "", prix: 0, taxe: false, ...produit }));
  // L'écran affiché : null (la fiche), "nom", "sku", "code", "prix", "element", "element-nom" ou "element-prix".
  const [champ, setChamp] = useState(null);
  const [element, setElement] = useState(null); // la variante ou l'extra ouvert : { cle, i (-1 : nouveau), nom, prix }
  const [aConfirmer, setAConfirmer] = useState(false);
  const changer = (x) => setP((avant) => ({ ...avant, ...x }));
  // Scanner pendant que la fiche est ouverte remplit son code-barres.
  useLecteur((code) => { changer({ code }); setChamp(null); }, true);

  const variable = !!(p.kg || p.montant);
  const auMontant = !!p.montant;
  // Deux produits ne peuvent pas partager un code-barres : le lecteur ne saurait pas lequel ajouter.
  const double = p.code && PRODUITS.find((x) => x.id !== p.id && x.code === p.code);
  // La catégorie est facultative ; le sélecteur a besoin d'une clé pour « aucune ».
  const categories = [["aucune", "Non catégorisé"], ...CATEGORIES.map((c) => [c.id, c.nom])];
  const valide = !double && p.nom.trim() && (auMontant || (p.variantes ? p.variantes.every((v) => v.prix > 0) : p.prix > 0));

  const choisirMode = (kg, montant) => changer({ kg, montant, ...(montant ? { prix: 0 } : {}) });

  function ouvrir(cle, i) {
    setElement({ cle, i, ...(i === -1 ? { nom: "", prix: 0 } : p[cle][i]) });
    setChamp("element");
  }

  // Le panier reconnaît un extra ou une variante à son nom : deux ne peuvent pas porter le même.
  const nomPris = element && (p[element.cle] || []).some((e, i) => i !== element.i && e.nom.toLowerCase() === element.nom.trim().toLowerCase());
  // Un extra peut être gratuit, pas une variante.
  const elementValide = element && element.nom.trim() && !nomPris && (element.cle === "extras" || element.prix > 0);

  function garderListe(cle, liste) {
    // Une liste vide disparaît : le produit retrouve son prix ordinaire. Des variantes remplacent le prix variable.
    changer({ [cle]: liste.length ? liste : undefined, ...(cle === "variantes" && liste.length ? { kg: false, montant: false } : {}) });
    setChamp(null);
  }

  function enregistrerElement() {
    const { cle, i, ...valeurs } = element;
    const neuf = { ...valeurs, nom: valeurs.nom.trim() };
    const liste = p[cle] || [];
    garderListe(cle, i === -1 ? [...liste, neuf] : liste.map((e, j) => (j === i ? neuf : e)));
  }

  const pave = (valeur, saisir, retour) => (
    <div className="cs-apparait-bloc">
      <div className="cs-ecran"><strong>{argent(valeur || 0)}</strong></div>
      <Pave onChiffre={(c) => saisir((n) => ajouterChiffre(n, c))} onEfface={() => saisir(retirerChiffre)} />
      <button className="cs-gros cs-ok-prix" onClick={() => setChamp(retour)}>OK</button>
    </div>
  );

  const clavier = (titre, sorte, longueur, valeur, onChange, retour) => (
    <div key={champ} className="cs-produit-saisie large">
      <ClavierTexte label={titre} type={sorte} longueur={longueur} value={valeur} onChange={onChange} onOk={() => setChamp(retour)} />
      <button className="cs-gros" onClick={() => setChamp(retour)}>OK</button>
    </div>
  );

  const nomElement = element && LISTES.find(([c]) => c === element.cle)[2];
  const titre = champ?.startsWith("element") ? nomElement : produit.id ? "Modifier le produit" : "Nouveau produit";
  // Le retour remonte d'un écran à la fois.
  const retour = () => (champ === null ? onFermer() : setChamp(champ.startsWith("element-") ? "element" : null));

  function ecran() {
    if (TEXTES[champ]) return clavier(...TEXTES[champ], p[champ] || "", (v) => changer({ [champ]: v }), null);
    if (champ === "prix") return <div key="prix" className="cs-produit-saisie">{pave(p.prix, (calcul) => setP((x) => ({ ...x, prix: calcul(x.prix) })), null)}</div>;
    if (champ === "element-nom") return clavier(`Nom : ${nomElement.toLowerCase()}`, "texte", 40, element.nom, (nom) => setElement((e) => ({ ...e, nom })), "element");
    if (champ === "element-prix") {
      return <div key="element-prix" className="cs-produit-saisie">{pave(element.prix, (calcul) => setElement((e) => ({ ...e, prix: calcul(e.prix) })), "element")}</div>;
    }
    if (champ === "element") {
      return (
        <div key="element" className="cs-produit-saisie cs-formulaire">
          <h3>Nom</h3>
          <button className="cs-champ" onClick={() => setChamp("element-nom")}>{element.nom || <em>Nom</em>}</button>
          <h3>{element.cle === "extras" ? "Supplément" : "Prix"}</h3>
          <button className="cs-champ" onClick={() => setChamp("element-prix")}>{argent(element.prix)}</button>
          {nomPris && <div className="cs-ecart mauvais"><span>Nom déjà utilisé</span></div>}
          <div className="cs-actions">
            {element.i !== -1 && (
              <button className="cs-supprimer" aria-label="Supprimer" onClick={() => garderListe(element.cle, p[element.cle].filter((_, j) => j !== element.i))}>
                <IconCorbeille className="gozly-icon" />
              </button>
            )}
            <button className="cs-gros" disabled={!elementValide} onClick={enregistrerElement}>OK</button>
          </div>
        </div>
      );
    }
    return (
      <div key="fiche" className="cs-produit-fiche">
        <div className="cs-produit-colonnes">
          <div className="cs-produit-colonne">
            <div className="cs-carte cs-formulaire cs-carte-categorie">
              <button className="cs-champ" onClick={() => setChamp("nom")}>{p.nom || <em>Nom du produit</em>}</button>
              <h3>Catégorie</h3>
              <SelecteurPage options={categories} valeur={p.cat || "aucune"} onChoisir={(v) => changer({ cat: v === "aucune" ? "" : v })} />
              <h3>Taxe</h3>
              <div className="cs-choix">
                <button className={p.taxe ? "actif" : ""} onClick={() => changer({ taxe: true })}>Taxable</button>
                <button className={!p.taxe ? "actif" : ""} onClick={() => changer({ taxe: false })}>Non taxable</button>
              </div>
            </div>
            <div className="cs-carte cs-formulaire">
              {["sku", "code"].map((c) => (
                <div key={c} className="cs-produit-code">
                  <h3>{TEXTES[c][0]}</h3>
                  <button className="cs-champ" onClick={() => setChamp(c)}>{p[c] || <em>Aucun</em>}</button>
                </div>
              ))}
              {double && <div className="cs-ecart mauvais"><span>Code-barres déjà utilisé</span><strong>{double.nom}</strong></div>}
            </div>
          </div>
          <div className="cs-produit-colonne">
            {!p.variantes && (
              <div className="cs-carte cs-formulaire">
                <h3>Prix</h3>
                <div className="cs-choix">
                  <button className={!variable ? "actif" : ""} onClick={() => choisirMode(false, false)}>Prix fixe</button>
                  <button className={p.kg ? "actif" : ""} onClick={() => choisirMode(true, false)}>Au poids</button>
                  <button className={auMontant ? "actif" : ""} onClick={() => choisirMode(false, true)}>Au montant</button>
                </div>
                {!auMontant && <button className="cs-champ" onClick={() => setChamp("prix")}>{argent(p.prix)}{p.kg ? " / kg" : ""}</button>}
              </div>
            )}
            {/* Les variantes fixent chacune leur prix : elles ne vont pas avec un prix au poids ou au montant. */}
            {LISTES.filter(([cle]) => cle === "extras" || !variable).map(([cle, section, , ajout]) => (
              <div key={cle} className="cs-carte cs-prix-liste">
                <h3>{section}</h3>
                {(p[cle] || []).map((e, i) => (
                  <button key={e.nom} onClick={() => ouvrir(cle, i)}><span>{e.nom}</span><strong>{cle === "extras" ? "+ " : ""}{argent(e.prix)}</strong></button>
                ))}
                <button className="cs-rabais-ajouter" onClick={() => ouvrir(cle, -1)}><IconPlus className="gozly-icon" /> {ajout}</button>
              </div>
            ))}
          </div>
        </div>
        <div className="cs-actions">
          {onSupprimer && (aConfirmer ? (
            <button className="cs-danger" onClick={onSupprimer}>Confirmer</button>
          ) : (
            <button className="cs-supprimer" onClick={() => setAConfirmer(true)} aria-label="Supprimer"><IconCorbeille className="gozly-icon" /></button>
          ))}
          <button className="cs-gros" disabled={!valide} onClick={() => onValider({ ...p, id: p.id || Date.now(), nom: p.nom.trim() })}>Enregistrer</button>
        </div>
      </div>
    );
  }

  return (
    <div className="cs-plein-produit">
      <div className="cs-plein-tete">
        <button className="cs-rond" onClick={retour} aria-label="Retour"><IconFlecheGauche className="gozly-icon" /></button>
        <h2>{titre}</h2>
      </div>
      {ecran()}
    </div>
  );
}
