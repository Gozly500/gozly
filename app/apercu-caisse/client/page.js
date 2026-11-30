"use client";

// Le deuxième écran, tourné vers le client : bienvenue, panier en direct, paiement et remerciement.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconCrochet, IconPaniers } from "@/components/icons/Pictogrammes";
import { argent, kilos, montantLigne, netLigne, titreExtras } from "../outils";
import { CLE_ECRAN_CLIENT } from "../ecran-client";
import "../caisse.css";
import "../theme.css";

export default function EcranClient() {
  const [etat, setEtat] = useState(null);
  const bas = useRef(null);
  // La place qu'occupait le montant juste avant le changement : il glisse de là à sa nouvelle place.
  const avant = useRef(null);

  useEffect(() => {
    const lire = () => {
      const montant = document.querySelector("[data-montant]");
      avant.current = montant && { vue: montant.dataset.montant, r: montant.getBoundingClientRect() };
      try { setEtat(JSON.parse(localStorage.getItem(CLE_ECRAN_CLIENT))); } catch {}
    };
    lire();
    window.addEventListener("storage", lire);
    return () => window.removeEventListener("storage", lire);
  }, []);

  // La graisse très forte d'Inter (le site ne charge que les plus légères).
  useEffect(() => {
    const lien = document.createElement("link");
    lien.rel = "stylesheet";
    lien.href = "https://fonts.googleapis.com/css2?family=Inter:wght@700;800&display=swap";
    document.head.appendChild(lien);
    return () => lien.remove();
  }, []);

  useLayoutEffect(() => {
    const montant = document.querySelector("[data-montant]");
    const depart = avant.current;
    avant.current = null;
    if (!montant || !depart) return;
    // Dans le panier, un total qui change n'a pas à se déplacer.
    if (depart.vue === "panier" && montant.dataset.montant === "panier") return;
    montant.getAnimations().forEach((a) => a.cancel());
    const r = montant.getBoundingClientRect();
    const x = depart.r.left + depart.r.width / 2 - (r.left + r.width / 2);
    const y = depart.r.top + depart.r.height / 2 - (r.top + r.height / 2);
    const taille = depart.r.height / r.height;
    if (Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(taille - 1) < 0.01) return;
    montant.animate([{ transform: `translate(${x}px, ${y}px) scale(${taille})` }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.5,0,0,1)" });
  }, [etat]);

  // Le dernier article ajouté reste en vue.
  useEffect(() => { bas.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [etat?.panier?.length]);

  const commerce = etat?.commerce || {};
  // L'écran client suit l'apparence choisie dans la caisse.
  const theme = (etat?.theme === "clair" ? " clair" : "") + (etat?.accent ? ` accent-${etat.accent}` : "");
  const vue = !etat || (etat.vue === "panier" && !etat.panier.length) ? "accueil" : etat.vue;

  if (vue === "accueil") {
    return (
      <main className={"cs-client centre" + theme} key="accueil">
        {commerce.logo
          ? <img className="cs-client-logo" src={commerce.logo} alt={commerce.nom || ""} />
          : <IconPaniers className="gozly-icon cs-client-icone" />}
        <h1>Bienvenue</h1>
        {!commerce.logo && commerce.nom && <p>{commerce.nom}</p>}
      </main>
    );
  }

  if (vue === "paiement") {
    const du = etat.du ?? etat.totaux.comptant;
    const monnaie = etat.recu - du;
    return (
      <main className={"cs-client centre paiement" + theme} key="paiement">
        <span>À payer</span>
        <strong className="cs-client-geant" data-montant="paiement">{argent(du)}</strong>
        {etat.recu > 0 && (
          <div className="cs-client-paiement">
            <div><span>Reçu</span><strong>{argent(etat.recu)}</strong></div>
            {monnaie >= 0 && <div className="vert"><span>Votre monnaie</span><strong>{argent(monnaie)}</strong></div>}
          </div>
        )}
      </main>
    );
  }

  if (vue === "merci") {
    return (
      <main className={"cs-client centre" + theme} key="merci">
        <IconCrochet className="gozly-icon cs-client-icone vert" />
        <h1>Merci !</h1>
        {etat.monnaie > 0 && <p>Votre monnaie : <b>{argent(etat.monnaie)}</b></p>}
        {commerce.message && <p>{commerce.message}</p>}
      </main>
    );
  }

  const { panier, totaux } = etat;
  return (
    <main className={"cs-client panier" + theme} key="panier">
      <section>
        {commerce.nom && <h2>{commerce.nom}</h2>}
        <div className="cs-client-lignes">
          {panier.map((l) => (
            <div key={l.cle} className="cs-client-ligne">
              <b>{l.kg ? "kg" : l.qte}</b>
              <div>
                <span>{l.nom}</span>
                {l.kg && <small>{kilos(l.grammes)} à {argent(l.prix)} / kg</small>}
                {titreExtras(l) && <small>{titreExtras(l)}</small>}
                {l.rabais && <small className="vert">Rabais : -{argent(montantLigne(l) - netLigne(l))}</small>}
              </div>
              <strong key={netLigne(l)}>{argent(netLigne(l))}</strong>
            </div>
          ))}
          <i ref={bas} />
        </div>
      </section>
      <aside>
        {totaux.rabais > 0 && <div className="vert"><span>Vous économisez</span><span>{argent(totaux.rabais)}</span></div>}
        <div><span>Sous-total</span><span>{argent(totaux.sousTotal)}</span></div>
        <div><span>TPS</span><span>{argent(totaux.tps)}</span></div>
        <div><span>TVQ</span><span>{argent(totaux.tvq)}</span></div>
        <div className="total"><span>Total</span><strong key={totaux.total} data-montant="panier">{argent(totaux.total)}</strong></div>
      </aside>
    </main>
  );
}
