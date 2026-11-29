"use client";

// Pas affiché dans la caisse : gardé pour le tableau de bord.
// Création et modification des produits : prix fixe, ou variable (au poids ou au montant).
import { useState } from "react";
import { IconCorbeille, IconCrayon, IconPlus } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, prixAffiche, retirerChiffre } from "./outils";
import { Fenetre } from "./fenetre";

function Formulaire({ produit, categories, onValider, onSupprimer }) {
  const [nom, setNom] = useState(produit.nom || "");
  const [cat, setCat] = useState(produit.cat || categories[0].id);
  const [variable, setVariable] = useState(!!(produit.kg || produit.montant));
  const [unite, setUnite] = useState(produit.montant ? "montant" : "poids");
  const [prix, setPrix] = useState(produit.prix || 0);
  const [taxe, setTaxe] = useState(!!produit.taxe);
  const [clavier, setClavier] = useState(false);
  const [aConfirmer, setAConfirmer] = useState(false);

  const auMontant = variable && unite === "montant";
  const auPoids = variable && unite === "poids";
  const valide = nom.trim() && (auMontant || prix > 0);

  function valider() {
    onValider({ id: produit.id || Date.now(), nom: nom.trim(), cat, taxe, prix: auMontant ? 0 : prix, kg: auPoids, montant: auMontant });
  }

  return (
    <div className="cs-formulaire">
      <input className="cs-saisie" value={nom} onChange={(e) => setNom(e.target.value)} onFocus={() => setClavier(false)} placeholder="Nom du produit" />
      <div className="cs-puces">
        {categories.map((c) => (
          <button key={c.id} className={cat === c.id ? "actif" : ""} onClick={() => setCat(c.id)}>{c.nom}</button>
        ))}
      </div>
      <div className="cs-choix">
        <button className={!variable ? "actif" : ""} onClick={() => setVariable(false)}>Prix fixe</button>
        <button className={variable ? "actif" : ""} onClick={() => setVariable(true)}>Prix variable</button>
      </div>
      {variable && (
        <div className="cs-apparait-bloc">
          <div className="cs-choix">
            <button className={unite === "poids" ? "actif" : ""} onClick={() => setUnite("poids")}>Au poids</button>
            <button className={unite === "montant" ? "actif" : ""} onClick={() => { setUnite("montant"); setClavier(false); }}>Au montant</button>
          </div>
        </div>
      )}
      {!auMontant && (
        <button className={"cs-champ" + (clavier ? " actif" : "")} onClick={() => setClavier(!clavier)}>
          {argent(prix)}{auPoids ? " / kg" : ""}
        </button>
      )}
      <div className={"cs-depli" + (clavier ? " ouvert" : "")}>
        <div>
          <Pave onChiffre={(c) => setPrix((n) => ajouterChiffre(n, c))} onEfface={() => setPrix(retirerChiffre)} />
        </div>
      </div>
      <div className="cs-choix">
        <button className={taxe ? "actif" : ""} onClick={() => setTaxe(true)}>Taxable</button>
        <button className={!taxe ? "actif" : ""} onClick={() => setTaxe(false)}>Non taxable</button>
      </div>
      <div className="cs-actions">
        {onSupprimer && (aConfirmer ? (
          <button className="cs-danger" onClick={onSupprimer}>Confirmer</button>
        ) : (
          <button className="cs-supprimer" onClick={() => setAConfirmer(true)} aria-label="Supprimer"><IconCorbeille className="gozly-icon" /></button>
        ))}
        <button className="cs-gros" disabled={!valide} onClick={valider}>Enregistrer</button>
      </div>
    </div>
  );
}

export function FenetreProduits({ produits, categories, onEnregistrer, onFermer }) {
  const [edition, setEdition] = useState(null); // null : la liste ; {} : un nouveau produit

  return (
    <Fenetre titre={!edition ? "Produits" : edition.id ? "Modifier" : "Nouveau produit"} onFermer={edition ? () => setEdition(null) : onFermer}>
      {edition ? (
        <Formulaire produit={edition} categories={categories}
          onValider={(p) => {
            onEnregistrer(edition.id ? produits.map((x) => (x.id === p.id ? p : x)) : [...produits, p]);
            setEdition(null);
          }}
          onSupprimer={edition.id ? () => { onEnregistrer(produits.filter((x) => x.id !== edition.id)); setEdition(null); } : null} />
      ) : (
        <>
          <div className="cs-liste-produits">
            {produits.map((p) => (
              <button key={p.id} className="cs-rangee" style={{ "--c": categories.find((c) => c.id === p.cat)?.couleur }} onClick={() => setEdition(p)}>
                <i />
                <span>{p.nom}</span>
                <em>{prixAffiche(p)}</em>
                <IconCrayon className="gozly-icon" />
              </button>
            ))}
          </div>
          <button className="cs-gros" onClick={() => setEdition({})}><IconPlus className="gozly-icon" /> Nouveau produit</button>
        </>
      )}
    </Fenetre>
  );
}
