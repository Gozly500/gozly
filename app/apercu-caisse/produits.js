"use client";

// Création et modification d'un produit : prix fixe ou variable (au poids ou au montant). Les prix des variantes et des
// extras déjà là se changent aussi. Une fois la caisse branchée, ça passera par l'inventaire Gozly.
import { useState } from "react";
import { IconCorbeille, IconFlecheGauche } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, retirerChiffre } from "./outils";
import { CATEGORIES, PRODUITS } from "./donnees";
import { ClavierTexte } from "./paniers";
import { useLecteur } from "./lecteur";
import { SelecteurPage } from "./selecteur";

// Les champs écrits au clavier : [titre, sorte de clavier, longueur].
const TEXTES = { nom: ["Nom du produit", "texte", 60], sku: ["SKU", "texte", 30], code: ["Code-barres", "entier", 14] };

// La catégorie est facultative ; le sélecteur a besoin d'une clé pour « aucune ».
const CHOIX_CATEGORIES = [["aucune", "Non catégorisé"], ...CATEGORIES.map((c) => [c.id, c.nom])];

export function PageEditionProduit({ produit, onValider, onSupprimer, onFermer }) {
  const [p, setP] = useState(() => ({ cat: "", nom: "", prix: 0, taxe: false, ...produit }));
  // Le champ en cours de saisie : "nom", "sku", "code", "prix", ["variantes", i] ou ["extras", i].
  const [champ, setChamp] = useState(null);
  const [aConfirmer, setAConfirmer] = useState(false);
  const changer = (x) => setP((avant) => ({ ...avant, ...x }));
  // Scanner pendant que la fiche est ouverte remplit son code-barres.
  useLecteur((code) => { changer({ code }); setChamp(null); }, true);

  const variable = !!(p.kg || p.montant);
  const auMontant = !!p.montant;
  const liste = Array.isArray(champ) ? champ : null;
  const prixSaisi = liste ? p[liste[0]][liste[1]].prix : p.prix;
  // Deux produits ne peuvent pas partager un code-barres : le lecteur ne saurait pas lequel ajouter.
  const double = p.code && PRODUITS.find((x) => x.id !== p.id && x.code === p.code);
  const valide = !double && p.nom.trim() && (auMontant || (p.variantes ? p.variantes.every((v) => v.prix > 0) : p.prix > 0));

  function saisir(calcul) {
    if (!liste) return setP((x) => ({ ...x, prix: calcul(x.prix) }));
    const [cle, i] = liste;
    setP((x) => ({ ...x, [cle]: x[cle].map((e, j) => (j === i ? { ...e, prix: calcul(e.prix) } : e)) }));
  }

  const choisirMode = (kg, montant) => {
    changer({ kg, montant, ...(montant ? { prix: 0 } : {}) });
    if (montant) setChamp(null);
  };

  const pave = (
    <div className="cs-apparait-bloc">
      <div className="cs-ecran"><strong>{argent(prixSaisi || 0)}</strong></div>
      <Pave onChiffre={(c) => saisir((n) => ajouterChiffre(n, c))} onEfface={() => saisir(retirerChiffre)} />
      <button className="cs-gros cs-ok-prix" onClick={() => setChamp(null)}>OK</button>
    </div>
  );

  return (
    <div className="cs-plein-produit">
      <div className="cs-plein-tete">
        {/* Pendant une saisie, le retour revient à la fiche. */}
        <button className="cs-rond" onClick={champ ? () => setChamp(null) : onFermer} aria-label="Retour"><IconFlecheGauche className="gozly-icon" /></button>
        <h2>{produit.id ? "Modifier le produit" : "Nouveau produit"}</h2>
      </div>
      {TEXTES[champ] ? (
        <div key={champ} className="cs-produit-saisie large">
          <ClavierTexte label={TEXTES[champ][0]} type={TEXTES[champ][1]} longueur={TEXTES[champ][2]} value={p[champ] || ""}
            onChange={(v) => changer({ [champ]: v })} onOk={() => setChamp(null)} />
          <button className="cs-gros" onClick={() => setChamp(null)}>OK</button>
        </div>
      ) : champ ? (
        <div key="prix" className="cs-produit-saisie">{pave}</div>
      ) : (
        <div key="fiche" className="cs-produit-fiche">
          <div className="cs-produit-colonnes">
            <div className="cs-carte cs-formulaire cs-carte-categorie">
              <button className="cs-champ" onClick={() => setChamp("nom")}>{p.nom || <em>Nom du produit</em>}</button>
              <h3>Catégorie</h3>
              <SelecteurPage options={CHOIX_CATEGORIES} valeur={p.cat || "aucune"} onChoisir={(v) => changer({ cat: v === "aucune" ? "" : v })} />
              <h3>Taxe</h3>
              <div className="cs-choix">
                <button className={p.taxe ? "actif" : ""} onClick={() => changer({ taxe: true })}>Taxable</button>
                <button className={!p.taxe ? "actif" : ""} onClick={() => changer({ taxe: false })}>Non taxable</button>
              </div>
            </div>
            <div className="cs-carte cs-formulaire">
              {!p.variantes && (
                <>
                  <h3>Prix</h3>
                  <div className="cs-choix">
                    <button className={!variable ? "actif" : ""} onClick={() => choisirMode(false, false)}>Prix fixe</button>
                    <button className={p.kg ? "actif" : ""} onClick={() => choisirMode(true, false)}>Au poids</button>
                    <button className={auMontant ? "actif" : ""} onClick={() => choisirMode(false, true)}>Au montant</button>
                  </div>
                  {!auMontant && <button className="cs-champ" onClick={() => setChamp("prix")}>{argent(p.prix)}{p.kg ? " / kg" : ""}</button>}
                </>
              )}
              {["sku", "code"].map((c) => (
                <div key={c} className="cs-produit-code">
                  <h3>{TEXTES[c][0]}</h3>
                  <button className="cs-champ" onClick={() => setChamp(c)}>{p[c] || <em>Aucun</em>}</button>
                </div>
              ))}
              {double && <div className="cs-ecart mauvais"><span>Code-barres déjà utilisé</span><strong>{double.nom}</strong></div>}
              {[["variantes", "Variantes"], ["extras", "Extras"]].map(([cle, titre]) => p[cle] && (
                <div key={cle} className="cs-prix-liste">
                  <h3>{titre}</h3>
                  {p[cle].map((e, i) => (
                    <button key={e.nom} onClick={() => setChamp([cle, i])}><span>{e.nom}</span><strong>{argent(e.prix)}</strong></button>
                  ))}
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
      )}
    </div>
  );
}
