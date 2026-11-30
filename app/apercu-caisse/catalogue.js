"use client";

// Le catalogue : la liste des produits et des rabais enregistrés.
import { useState } from "react";
import { IconLoupe, IconPlus, IconX } from "@/components/icons/Pictogrammes";
import { argent, nomRabais } from "./outils";
import { CATEGORIES, PRODUITS } from "./donnees";
import { SelecteurPage } from "./selecteur";

const PAGES = [["produits", "Produits"], ["rabais", "Rabais"]];

function prixListe(p) {
  if (p.montant) return "Au montant";
  if (p.variantes) return `Dès ${argent(Math.min(...p.variantes.map((v) => v.prix)))}`;
  return `${argent(p.prix)}${p.kg ? " / kg" : ""}`;
}

export function Catalogue({ favoris, onFavoris, onNouveauRabais }) {
  const [page, setPage] = useState("produits");
  const [recherche, setRecherche] = useState("");
  const cherche = recherche.toLowerCase();
  const produits = PRODUITS.filter((p) => p.nom.toLowerCase().includes(cherche)).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  return (
    <section className="cs-parametres">
      <div className="cs-parametres-tete">
        <h1>Catalogue</h1>
        <SelecteurPage options={PAGES} valeur={page} onChoisir={setPage} />
      </div>
      {page === "produits" ? (
        <div key="produits" className="cs-editeur">
          <label className="cs-recherche cs-catalogue-recherche">
            <IconLoupe className="gozly-icon" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher un produit" />
          </label>
          <div className="cs-liste-catalogue">
            {produits.map((p) => {
              const categorie = CATEGORIES.find((c) => c.id === p.cat);
              return (
                <div key={p.id} className="cs-article" style={{ "--c": categorie?.couleur }}>
                  <span>{p.nom}<small>{categorie?.nom}{p.taxe ? " · Taxable" : ""}</small></span>
                  <strong>{prixListe(p)}</strong>
                </div>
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
  );
}
