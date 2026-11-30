"use client";

// L'accueil personnalisé : des pages de 9 cases (produits, catégories, rabais) qu'on fait glisser.
import { useRef, useState } from "react";
import { IconFlecheGauche } from "@/components/icons/Pictogrammes";
import { nomRabais, prixAffiche } from "./outils";
import { CATEGORIES, NB_PAGES, PAR_PAGE, PRODUITS } from "./donnees";
import { rebondir } from "./rebond";

const APPUI_LONG = 450;

const couleurCategorie = (id) => CATEGORIES.find((c) => c.id === id)?.couleur || "#9a9aa8"; // gris : non catégorisé

// Ce qu'une case affiche ; null si elle est vide (ou si son rabais a été retiré).
export function lireCase(item, favoris) {
  if (!item) return null;
  if (item.type === "produit") {
    const p = PRODUITS.find((x) => x.id === item.id);
    return p && { type: "produit", objet: p, nom: p.nom, detail: prixAffiche(p), couleur: couleurCategorie(p.cat) };
  }
  if (item.type === "categorie") {
    const c = CATEGORIES.find((x) => x.id === item.id);
    const n = PRODUITS.filter((p) => p.cat === item.id).length;
    return c && { type: "categorie", objet: c, nom: c.nom, detail: `${n} produits`, couleur: c.couleur };
  }
  const r = favoris.find((x) => x.id === item.id);
  return r && { type: "rabais", objet: r, nom: r.nom, detail: `Rabais ${nomRabais(r)}`, couleur: "#4fd8a0" };
}

// Sur l'accueil, la couleur dit la sorte de case (ailleurs, un produit prend la couleur de sa catégorie).
const COULEURS_ACCUEIL = { produit: "#3f7de8", categorie: "#f29a3f", rabais: "#35c27f" };
export const pourAccueil = (contenu) => contenu && { ...contenu, couleur: COULEURS_ACCUEIL[contenu.type] };

export function Tuile({ contenu, actif, rang, onClick, onLong }) {
  const long = useRef(false);

  // Un doigt qui reste en place ouvre la page du produit.
  function appuyer(e) {
    rebondir(e);
    long.current = false;
    if (!onLong) return;
    const el = e.currentTarget;
    const d = { x: e.clientX, y: e.clientY };
    const finir = () => {
      clearTimeout(minuteur);
      window.removeEventListener("pointerup", finir);
      window.removeEventListener("pointercancel", finir);
      window.removeEventListener("pointermove", bouger);
    };
    const bouger = (m) => { if (Math.hypot(m.clientX - d.x, m.clientY - d.y) > 12) finir(); };
    const minuteur = setTimeout(() => { long.current = true; finir(); onLong(el); }, APPUI_LONG);
    window.addEventListener("pointerup", finir);
    window.addEventListener("pointercancel", finir);
    window.addEventListener("pointermove", bouger);
  }

  return (
    <button className={`cs-produit ${contenu.type}${actif ? " actif" : ""}`} style={{ "--c": contenu.couleur, "--n": rang }}
      data-produit={contenu.type === "produit" ? contenu.objet.id : undefined} onPointerDown={appuyer} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (!long.current) onClick(e); long.current = false; }}>
      <span>{contenu.nom}</span>
      <strong>{contenu.detail}</strong>
    </button>
  );
}

export function PointsPages({ page, onPage }) {
  return (
    <div className="cs-pagination">
      {Array.from({ length: NB_PAGES }, (_, i) => (
        <button key={i} data-p={i} className={page === i ? "actif" : ""} aria-label={`Page ${i + 1}`} onClick={() => onPage(i)}>{i + 1}</button>
      ))}
    </div>
  );
}

export function Accueil({ cases, favoris, rabais, page, onPage, onProduit, onLong, onRabais }) {
  const [ouverte, setOuverte] = useState(null); // la catégorie affichée
  const [dx, setDx] = useState(0);
  const depart = useRef(null);
  const aGlisse = useRef(false);

  function appuyer(e) {
    aGlisse.current = false;
    depart.current = { x: e.clientX, y: e.clientY, horizontal: false };
  }
  function bouger(e) {
    const d = depart.current;
    if (!d) return;
    const x = e.clientX - d.x;
    if (!d.horizontal) {
      if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(e.clientY - d.y)) return;
      d.horizontal = true;
      aGlisse.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.dx = x;
    // Au bout des pages, ça résiste.
    const bord = (page === 0 && x > 0) || (page === NB_PAGES - 1 && x < 0);
    setDx(bord ? x * 0.25 : x);
  }
  function lacher() {
    const x = depart.current?.dx || 0;
    depart.current = null;
    setDx(0);
    if (x < -70 && page < NB_PAGES - 1) onPage(page + 1);
    if (x > 70 && page > 0) onPage(page - 1);
  }

  if (ouverte) {
    const c = CATEGORIES.find((x) => x.id === ouverte);
    return (
      <div className="cs-categorie-ouverte">
        <button className="cs-retour" onClick={() => setOuverte(null)}><IconFlecheGauche className="gozly-icon" /> {c.nom}</button>
        <div className="cs-grille">
          {PRODUITS.filter((p) => p.cat === ouverte).map((p, i) => (
            <Tuile key={p.id} rang={i} contenu={pourAccueil(lireCase({ type: "produit", id: p.id }, favoris))} onClick={(e) => onProduit(p, e.currentTarget)} onLong={(el) => onLong(p, el)} />
          ))}
        </div>
      </div>
    );
  }

  function choisir(contenu, bouton) {
    if (contenu.type === "categorie") return setOuverte(contenu.objet.id);
    if (contenu.type === "produit") return onProduit(contenu.objet, bouton);
    onRabais(contenu.objet, bouton);
  }

  return (
    <>
      <div className="cs-pages" onPointerDown={appuyer} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}
        onClickCapture={(e) => { if (aGlisse.current) { aGlisse.current = false; e.stopPropagation(); } }}>
        <div className={"cs-pages-rail" + (dx ? " glisse" : "")} style={{ transform: `translateX(calc(${-page * 100}% + ${dx}px))` }}>
          {Array.from({ length: NB_PAGES }, (_, p) => (
            <div key={p} className="cs-neuf" inert={p === page ? undefined : ""}>
              {cases.slice(p * PAR_PAGE, (p + 1) * PAR_PAGE).map((item, i) => {
                const contenu = pourAccueil(lireCase(item, favoris));
                return contenu ? (
                  <Tuile key={i} rang={i} contenu={contenu} actif={contenu.type === "rabais" && rabais?.id === item.id} onClick={(e) => choisir(contenu, e.currentTarget)}
                    onLong={contenu.type === "produit" ? (el) => onLong(contenu.objet, el) : undefined} />
                ) : <div key={i} className="cs-case-vide" />;
              })}
            </div>
          ))}
        </div>
      </div>
      <PointsPages page={page} onPage={onPage} />
    </>
  );
}
