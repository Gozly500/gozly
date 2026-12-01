"use client";

// Montants (en cents), pavé numérique et choix de rabais : partagés par toute la caisse.
import { IconRetour } from "@/components/icons/Pictogrammes";

const TPS = 0.05;
const TVQ = 0.09975;

export const argent = (c) => (c / 100).toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
export const kilos = (g) => (g / 1000).toLocaleString("fr-CA", { minimumFractionDigits: 3 }) + " kg";
// Les extras s'ajoutent au prix de chaque unité (une seule fois pour un produit au poids).
const prixExtras = (l) => (l.extras || []).reduce((t, e) => t + e.prix, 0);
export const montantLigne = (l) => (l.kg ? Math.round((l.prix * l.grammes) / 1000) + prixExtras(l) : (l.prix + prixExtras(l)) * l.qte);
export const titreExtras = (l) => (l.extras?.length ? "+ " + l.extras.map((e) => e.nom).join(", ") : "");
export const nomLigne = (l) => (l.extras?.length ? `${l.nom} (${titreExtras(l)})` : l.nom);
// Un rabais : { type: "%" | "$", val } (val en % ou en cents).
export const valeurRabais = (r, base) => (!r ? 0 : Math.min(base, r.type === "%" ? Math.round((base * r.val) / 100) : r.val));
export const netLigne = (l) => montantLigne(l) - valeurRabais(l.rabais, montantLigne(l));
export const nomRabais = (r) => (r.type === "%" ? `${r.val} %` : argent(r.val));
export const titreRabais = (r) => r.nom || nomRabais(r);
export const prixAffiche = (p) => {
  if (p.montant) return "Prix variable";
  if (p.variantes) return `À partir de ${argent(Math.min(...p.variantes.map((v) => v.prix)))}`;
  return argent(p.prix) + (p.kg ? " / kg" : "");
};
export const MODES = [["comptant", "Comptant"], ["carte", "Carte"], ["cadeau", "Carte-cadeau"]];
// Les ventes d'avant le choix du mode étaient toutes au comptant.
export const modeDe = (vente) => vente.mode || "comptant";
export const nomMode = (mode) => MODES.find(([m]) => m === mode)?.[1];

// Les paiements d'une vente : plusieurs quand elle est divisée. « encaisse » est ce qui est payé, « recu » ce qui a été donné.
export const partsDe = (v) => v.paiements || [{ mode: modeDe(v), encaisse: v.comptant, recu: v.recu, carte: v.carte, solde: v.solde }];
export const monnaieDe = (v) => {
  const dernier = partsDe(v).at(-1);
  return dernier.mode === "comptant" ? dernier.recu - dernier.encaisse : 0;
};

// Plus de sous noirs au Canada : le comptant s'arrondit aux 5 cents.
export const arrondiComptant = (c) => Math.round(c / 5) * 5;

export function calculer(panier, rabaisPanier) {
  let brut = 0, net = 0, netTaxable = 0;
  for (const l of panier) {
    brut += montantLigne(l);
    net += netLigne(l);
    if (l.taxe) netTaxable += netLigne(l);
  }
  // Le rabais sur le panier se répartit entre les produits, pour taxer le bon montant.
  const global = valeurRabais(rabaisPanier, net);
  const sousTotal = net - global;
  const taxable = net ? netTaxable - Math.round((global * netTaxable) / net) : 0;
  const tps = Math.round(taxable * TPS);
  const tvq = Math.round(taxable * TVQ);
  const total = sousTotal + tps + tvq;
  return { brut, rabais: brut - sousTotal, sousTotal, tps, tvq, total, comptant: arrondiComptant(total) };
}

// La recherche d'un produit : par son nom, son SKU ou son code-barres.
export const correspond = (p, texte) => [p.nom, p.sku, p.code].some((v) => v?.toLowerCase().includes(texte.toLowerCase()));

export const ajouterChiffre = (n, c) => Math.min(9999999, Number(`${n}${c}`));
export const retirerChiffre = (n) => Math.floor(n / 10);

export function Pave({ onChiffre, onEfface }) {
  return (
    <div className="cs-pave">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0"].map((c) => (
        <button key={c} onClick={() => onChiffre(c)}>{c}</button>
      ))}
      <button onClick={onEfface} aria-label="Effacer"><IconRetour className="gozly-icon" /></button>
    </div>
  );
}

// Un chiffre de plus dans un champ (un pourcentage plafonne à 100).
export const borner = (n, type) => (type === "%" ? Math.min(100, n) : n);

