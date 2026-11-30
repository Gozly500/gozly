"use client";

import { createContext, useContext } from "react";
import { IconFlecheGauche, IconX } from "@/components/icons/Pictogrammes";
import { argent, kilos, montantLigne, nomLigne } from "./outils";

// Pendant le paiement, les mêmes fenêtres prennent toute la page, à côté du résumé de la vente.
// valeur : { vente: { lignes, rabais, sousTotal, tps, tvq, total }, retour, sansRetour }
export const EnPage = createContext(null);

function Page({ titre, onFermer, page, children }) {
  const { vente } = page;
  return (
    <div className="cs-plein">
      <aside>
        <div className="cs-plein-lignes">
          {vente.lignes.map((l) => (
            <div key={l.cle} className="cs-total"><span>{l.kg ? `${nomLigne(l)} (${kilos(l.grammes)})` : `${l.qte} × ${nomLigne(l)}`}</span><span>{argent(montantLigne(l))}</span></div>
          ))}
        </div>
        <div>
          {vente.rabais > 0 && <div className="cs-total rabais"><span>Économie</span><span>-{argent(vente.rabais)}</span></div>}
          <div className="cs-total"><span>Sous-total</span><span>{argent(vente.sousTotal)}</span></div>
          <div className="cs-total"><span>TPS</span><span>{argent(vente.tps)}</span></div>
          <div className="cs-total"><span>TVQ</span><span>{argent(vente.tvq)}</span></div>
          <div className="cs-total grand"><span>Total</span><span>{argent(vente.total)}</span></div>
        </div>
      </aside>
      <section>
        <div className="cs-plein-tete">
          {!page.sansRetour && <button className="cs-rond" onClick={page.retour || onFermer} aria-label="Retour"><IconFlecheGauche className="gozly-icon" /></button>}
          <h2>{titre}</h2>
        </div>
        <div key={titre} className="cs-plein-corps">{children}</div>
      </section>
    </div>
  );
}

export function Fenetre({ titre, onFermer, large, children }) {
  const page = useContext(EnPage);
  if (page) return <Page titre={titre} onFermer={onFermer} page={page}>{children}</Page>;
  return (
    <div className="cs-voile" onClick={onFermer}>
      <div className={"cs-fenetre" + (large ? (large === "xl" ? " large xl" : " large") : "")} onClick={(e) => e.stopPropagation()}>
        <div className="cs-fenetre-tete">
          <h2>{titre}</h2>
          <button className="cs-rond" onClick={onFermer} aria-label="Fermer"><IconX className="gozly-icon" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
