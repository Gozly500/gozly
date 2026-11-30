"use client";

// L'accueil en miniature : toucher une case pour la remplir, appui long pour la déplacer (sur une autre case ou une autre page).
import { useRef, useState } from "react";
import { IconPlus } from "@/components/icons/Pictogrammes";
import { PAR_PAGE } from "./donnees";
import { PointsPages, lireCase, pourAccueil } from "./accueil";

const APPUI_LONG = 380;

export function Maquette({ cases, favoris, onCases, onRemplir }) {
  const [page, setPage] = useState(0);
  const [glisse, setGlisse] = useState(null); // la case qu'on déplace : { depuis, x, y, sur }
  const aGlisse = useRef(false);

  function appuyer(e, n) {
    aGlisse.current = false;
    if (!lireCase(cases[n], favoris)) return;
    const depart = { x: e.clientX, y: e.clientY };
    let actif = false, sur = null, pageSurvolee = null, minuteurPage = null;

    const minuteur = setTimeout(() => {
      actif = true;
      aGlisse.current = true;
      setGlisse({ depuis: n, ...depart, sur: n });
    }, APPUI_LONG);

    function bouger(m) {
      if (!actif) {
        // Le doigt a bougé avant la fin de l'appui : ce n'est pas un déplacement.
        if (Math.hypot(m.clientX - depart.x, m.clientY - depart.y) > 10) finir();
        return;
      }
      const el = document.elementFromPoint(m.clientX, m.clientY);
      const caseSous = el?.closest("[data-case]");
      sur = caseSous ? Number(caseSous.dataset.case) : null;
      // Rester sur un numéro de page change de page.
      const p = el?.closest("[data-p]")?.dataset.p ?? null;
      if (p !== pageSurvolee) {
        clearTimeout(minuteurPage);
        pageSurvolee = p;
        if (p !== null) minuteurPage = setTimeout(() => setPage(Number(p)), 450);
      }
      setGlisse({ depuis: n, x: m.clientX, y: m.clientY, sur });
    }
    function finir() {
      clearTimeout(minuteur);
      clearTimeout(minuteurPage);
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("pointerup", lacher);
      window.removeEventListener("pointercancel", finir);
      setGlisse(null);
    }
    function lacher() {
      if (actif && sur !== null && sur !== n) {
        // Les deux cases échangent leur place.
        const suite = [...cases];
        [suite[n], suite[sur]] = [suite[sur], suite[n]];
        onCases(suite);
      }
      finir();
    }
    window.addEventListener("pointermove", bouger);
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", finir);
  }

  const porte = glisse && pourAccueil(lireCase(cases[glisse.depuis], favoris));

  return (
    <div className="cs-maquette">
      <div className="cs-maquette-nav"><i /><i /><i /><i /></div>
      <div className="cs-maquette-centre">
        <div className="cs-maquette-recherche" />
        <div key={page} className="cs-maquette-grille">
          {cases.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE).map((item, i) => {
            const n = page * PAR_PAGE + i;
            const contenu = pourAccueil(lireCase(item, favoris));
            const classes = "cs-mini" + (contenu ? ` pleine ${contenu.type}` : "") + (glisse?.depuis === n ? " prise" : "") + (glisse && glisse.sur === n && glisse.depuis !== n ? " cible" : "");
            return (
              <button key={i} data-case={n} className={classes} style={{ "--c": contenu?.couleur }} aria-label={contenu ? contenu.nom : "Remplir la case"}
                onPointerDown={(e) => appuyer(e, n)} onContextMenu={(e) => e.preventDefault()}
                onClick={() => { if (!aGlisse.current) onRemplir(n); aGlisse.current = false; }}>
                {contenu ? <span>{contenu.nom}</span> : <IconPlus className="gozly-icon" />}
              </button>
            );
          })}
        </div>
        <PointsPages page={page} onPage={setPage} />
      </div>
      <div className="cs-maquette-panier"><i /><i /><i /><b /></div>
      {porte && (
        <div className="cs-mini pleine portee" style={{ "--c": porte.couleur, left: glisse.x, top: glisse.y }}><span>{porte.nom}</span></div>
      )}
    </div>
  );
}
