"use client";

// Le catalogue : la liste des produits et des rabais enregistrés.
import { useState } from "react";
import { IconCrayon, IconLoupe, IconPlus, IconX } from "@/components/icons/Pictogrammes";
import { argent, correspond, nomRabais } from "./outils";
import { CATEGORIES, PRODUITS } from "./donnees";
import { SelecteurPage } from "./selecteur";
import { PageEditionProduit } from "./produits";

const PAGES = [["produits", "Produits"], ["rabais", "Rabais"]];

function prixListe(p) {
  if (p.montant) return "Au montant";
  if (p.variantes) return `Dès ${argent(Math.min(...p.variantes.map((v) => v.prix)))}`;
  return `${argent(p.prix)}${p.kg ? " / kg" : ""}`;
}

export function Catalogue({ onProduits, favoris, onFavoris, onNouveauRabais }) {
  const [page, setPage] = useState("produits");
  const [recherche, setRecherche] = useState("");
  const [edition, setEdition] = useState(null); // {} : un nouveau produit
  const produits = PRODUITS.filter((p) => correspond(p, recherche)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  return (
    <>
    <section className="cs-parametres">
      <div className="cs-parametres-tete">
        <h1>Catalogue</h1>
        <SelecteurPage options={PAGES} valeur={page} onChoisir={setPage} />
      </div>
      {page === "produits" ? (
        <div key="produits" className="cs-editeur">
          <div className="cs-catalogue-barre">
            <label className="cs-recherche cs-catalogue-recherche">
              <IconLoupe className="gozly-icon" />
              <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher un produit" />
            </label>
            <button className="cs-secondaire" onClick={() => setEdition({})}><IconPlus className="gozly-icon" /> Nouveau produit</button>
          </div>
          <div className="cs-liste-catalogue">
            {produits.map((p) => {
              const categorie = CATEGORIES.find((c) => c.id === p.cat);
              return (
                <button key={p.id} className="cs-article" style={{ "--c": categorie?.couleur || "#9a9aa8" }} onClick={() => setEdition(p)}>
                  <span>{p.nom}<small>{categorie?.nom || "Non catégorisé"}{p.taxe ? " · Taxable" : ""}</small></span>
                  <strong>{prixListe(p)}</strong>
                  <IconCrayon className="gozly-icon" />
                </button>
              );
            })}
            {!produits.length && <div className="cs-aucun">Aucun produit</div>}
          </div>
        </div>
      ) : (
        <div key="rabais" className="cs-editeur">
          <div className="cs-liste-catalogue">
            {favoris.map((f) => (
              <div key={f.id} className="cs-article rabais">
                <span>{f.nom}</span>
                <strong>{nomRabais(f)}</strong>
                <button aria-label={`Retirer ${f.nom}`} onClick={() => onFavoris(favoris.filter((x) => x.id !== f.id))}><IconX className="gozly-icon" /></button>
              </div>
            ))}
            {!favoris.length && <div className="cs-aucun">Aucun rabais</div>}
          </div>
          <button className="cs-rabais-ajouter" onClick={onNouveauRabais}><IconPlus className="gozly-icon" /> Ajouter un rabais</button>
        </div>
      )}
    </section>
    {edition && (
      <PageEditionProduit produit={edition} onFermer={() => setEdition(null)}
        onValider={(p) => { onProduits(edition.id ? PRODUITS.map((x) => (x.id === p.id ? p : x)) : [...PRODUITS, p]); setEdition(null); setRecherche(""); }}
        onSupprimer={edition.id ? () => { onProduits(PRODUITS.filter((x) => x.id !== edition.id)); setEdition(null); } : null} />
    )}
    </>
  );
}
