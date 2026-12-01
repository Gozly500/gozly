"use client";

// Création et modification d'une catégorie : son nom et sa couleur, avec l'aperçu de sa case.
import { useState } from "react";
import { IconCorbeille, IconFlecheGauche } from "@/components/icons/Pictogrammes";
import { CATEGORIES } from "./donnees";
import { ClavierTexte } from "./paniers";
import { PRETES, SelecteurCouleur } from "./couleur";

export function PageEditionCategorie({ categorie, nbProduits, onValider, onSupprimer, onFermer }) {
  const [c, setC] = useState(() => ({ nom: "", couleur: PRETES[0], ...categorie }));
  const [clavier, setClavier] = useState(false);
  const [aConfirmer, setAConfirmer] = useState(false);
  const changer = (x) => setC((avant) => ({ ...avant, ...x }));
  const nom = c.nom.trim();
  const nomPris = CATEGORIES.some((x) => x.id !== c.id && x.nom.toLowerCase() === nom.toLowerCase());

  return (
    <div className="cs-plein-produit">
      <div className="cs-plein-tete">
        <button className="cs-rond" onClick={clavier ? () => setClavier(false) : onFermer} aria-label="Retour"><IconFlecheGauche className="gozly-icon" /></button>
        <h2>{categorie.id ? "Modifier la catégorie" : "Nouvelle catégorie"}</h2>
      </div>
      {clavier ? (
        <div key="nom" className="cs-produit-saisie large">
          <ClavierTexte label="Nom de la catégorie" value={c.nom} onChange={(v) => changer({ nom: v })} onOk={() => setClavier(false)} longueur={30} />
          <button className="cs-gros" onClick={() => setClavier(false)}>OK</button>
        </div>
      ) : (
        <div key="fiche" className="cs-produit-fiche">
          <div className="cs-produit-colonnes">
            <div className="cs-carte cs-formulaire">
              <button className="cs-champ" onClick={() => setClavier(true)}>{c.nom || <em>Nom de la catégorie</em>}</button>
              {nomPris && <div className="cs-ecart mauvais"><span>Nom déjà utilisé</span></div>}
              <div className="cs-produit cs-apercu-case" style={{ "--c": c.couleur }}>
                <span>{c.nom || "Catégorie"}</span>
                <strong>{nbProduits} produit{nbProduits > 1 ? "s" : ""}</strong>
              </div>
            </div>
            <div className="cs-carte cs-formulaire">
              <h3>Couleur</h3>
              <SelecteurCouleur couleur={c.couleur} onCouleur={(couleur) => changer({ couleur })} />
            </div>
          </div>
          <div className="cs-actions">
            {onSupprimer && (aConfirmer ? (
              <button className="cs-danger" onClick={onSupprimer}>Confirmer</button>
            ) : (
              <button className="cs-supprimer" onClick={() => setAConfirmer(true)} aria-label="Supprimer"><IconCorbeille className="gozly-icon" /></button>
            ))}
            <button className="cs-gros" disabled={!nom || nomPris} onClick={() => onValider({ ...c, id: c.id || `c${Date.now()}`, nom })}>Enregistrer</button>
          </div>
        </div>
      )}
    </div>
  );
}
