// Statuts de préparation de Wix Restaurants (fulfillments[].status). Partagé serveur / client, sans import de Node.
// `etape` (en_attente / traitee / terminee) reste la vérité dans Gozly.

export const STATUTS_WIX_ORDRE = ["Pending", "Accepted", "Ready", "In_Delivery", "Fulfilled"];

export function etapeDuStatutWix(statut) {
  if (statut === "Pending") return "en_attente";
  if (statut === "Fulfilled") return "terminee";
  return "traitee"; // Accepted, Ready, In_Delivery
}

// « Traitée » dans Gozly = Accepted chez Wix ; « Terminer » = Fulfilled (traitée chez Wix).
export function statutWixPourEtape(etape, traiterAuto = false) {
  if (etape === "en_attente") return "Pending";
  if (etape === "terminee" || traiterAuto) return "Fulfilled";
  return "Accepted";
}

// Identifiant de l'app Wix Stores (Wix Boutique) dans les articles d'une commande.
const APP_WIX_STORES = "215238eb-22a5-4c36-9e7b-e7c08025e04e";

export function articlesBoutique(brut) {
  const articles = brut?.lineItems || [];
  return articles.length > 0 && articles.every((a) => a?.catalogReference?.appId === APP_WIX_STORES);
}

// Type d'une commande Wix : « restaurant » (Wix Restaurants) ou « boutique » (Wix Boutique : préparée ou non).
// Tant que le type n'est pas détecté, on le déduit des articles. null = commande saisie à la main.
export function typeCommande(c) {
  if (c?.type_wix === "restaurant" || c?.type_wix === "boutique") return c.type_wix;
  if (c?.statut_wix) return "restaurant";
  if (c?.source === "wix") return articlesBoutique(c.brut) ? "boutique" : "restaurant";
  return null;
}

// La commande affiche-t-elle « Accepter / Acceptée » (Wix Restaurants, réglage automatique désactivé) plutôt que « Traitée » ?
export function motAcceptee(c, traiterAuto = false) {
  return !traiterAuto && typeCommande(c) === "restaurant";
}
