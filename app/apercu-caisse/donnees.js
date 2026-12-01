// Données fictives du prototype. Les montants sont en cents.

export const CATEGORIES = [
  { id: "fromages", nom: "Fromages", couleur: "#f2b84b" },
  { id: "charcuteries", nom: "Charcuteries", couleur: "#e8637a" },
  { id: "epicerie", nom: "Épicerie", couleur: "#3ec28f" },
  { id: "boissons", nom: "Boissons", couleur: "#0cc0df" },
  { id: "douceurs", nom: "Douceurs", couleur: "#b07cff" },
];

// Prix fixe par défaut ; variable au poids (kg : prix au kilo) ou au montant (montant : prix tapé à la caisse).
// taxe : TPS + TVQ (la plupart des aliments de base n'en ont pas).
export const PRODUITS = [
  { id: 1, cat: "fromages", nom: "Parmigiano 24 mois", prix: 6490, kg: true },
  { id: 2, cat: "fromages", nom: "Pecorino romano", prix: 5290, kg: true },
  { id: 3, cat: "fromages", nom: "Provolone", prix: 3490, kg: true },
  { id: 4, cat: "fromages", nom: "Mozzarella di bufala", prix: 899 },
  { id: 5, cat: "fromages", nom: "Gorgonzola", prix: 4190, kg: true },
  { id: 6, cat: "charcuteries", nom: "Prosciutto di Parma", prix: 7990, kg: true },
  { id: 7, cat: "charcuteries", nom: "Mortadelle", prix: 2990, kg: true },
  { id: 8, cat: "charcuteries", nom: "Salami Milano", prix: 3890, kg: true },
  { id: 9, cat: "charcuteries", nom: "Capicollo", prix: 4290, kg: true },
  { id: 10, cat: "epicerie", nom: "Huile d'olive 750 ml", prix: 2199 },
  { id: 11, cat: "epicerie", nom: "Spaghetti 500 g", prix: 449 },
  { id: 12, cat: "epicerie", nom: "Tomates San Marzano", prix: 599 },
  { id: 13, cat: "epicerie", nom: "Pesto 190 g", prix: 799 },
  { id: 14, cat: "epicerie", nom: "Vinaigre balsamique", prix: 1499 },
  { id: 15, cat: "epicerie", nom: "Olives marinées", prix: 2490, kg: true },
  { id: 16, cat: "boissons", nom: "Limonade 750 ml", prix: 499, taxe: true },
  { id: 17, cat: "boissons", nom: "Eau pétillante 1 L", prix: 299, taxe: true },
  { id: 18, cat: "boissons", nom: "Café moulu 250 g", prix: 1099 },
  { id: 19, cat: "douceurs", nom: "Chocolat noir", prix: 549, taxe: true },
  { id: 20, cat: "douceurs", nom: "Biscotti 300 g", prix: 899 },
  { id: 21, cat: "douceurs", nom: "Nougat", prix: 699, taxe: true },
  { id: 22, cat: "douceurs", nom: "Panettone", prix: 2499 },
  { id: 23, cat: "fromages", nom: "Fromage préemballé", prix: 0, montant: true },
  { id: 24, cat: "douceurs", nom: "Panier cadeau", prix: 0, montant: true, taxe: true },
  { id: 25, cat: "epicerie", nom: "Pizza fraîche", prix: 999, extras: [["Extra fromage", 200], ["Pepperoni", 175], ["Champignons", 125], ["Olives", 125], ["Prosciutto", 300], ["Poivrons", 100], ["Basilic frais", 75], ["Sauce piquante", 50]].map(([nom, prix]) => ({ nom, prix })), variantes: [{ nom: "Petite", prix: 999 }, { nom: "Moyenne", prix: 1399 }, { nom: "Grande", prix: 1799 }] },
  { id: 27, cat: "douceurs", nom: "Gelato 500 ml", prix: 999, taxe: true, extras: [["Coulis de framboise", 150], ["Pistaches", 200], ["Copeaux de chocolat", 125]].map(([nom, prix]) => ({ nom, prix })), variantes: ["Vanille", "Pistache", "Chocolat", "Stracciatella", "Noisette", "Fraise", "Citron", "Café", "Tiramisu"].map((nom) => ({ nom, prix: 999 })) },
  { id: 26, cat: "boissons", nom: "Café en grains", prix: 1199, variantes: [{ nom: "250 g", prix: 1199 }, { nom: "500 g", prix: 2099 }, { nom: "1 kg", prix: 3799 }] },
];

export const RABAIS_DEPART = [{ id: "fidele", nom: "Client fidèle", type: "%", val: 10 }, { id: "employe", nom: "Employé", type: "%", val: 15 }];

// Les couleurs de surbrillance proposées : [clé, nom, pastille].
export const COULEURS = [["gozly", "Gozly", "#7a65f6"], ["bleu", "Bleu", "#3f7de8"], ["vert", "Vert", "#1fa971"], ["orange", "Orange", "#ee8442"], ["rouge", "Rouge", "#dc404b"], ["rose", "Rose", "#e65595"]];

// Les trois grosseurs des cases de produits.
export const TAILLES = [["petite", "Petite"], ["moyenne", "Moyenne"], ["grande", "Grande"]];

// L'accueil : 3 pages de 9 cases.
export const NB_PAGES = 3;
export const PAR_PAGE = 9;
const categorie = (id) => ({ type: "categorie", id });
const produit = (id) => ({ type: "produit", id });
export const ACCUEIL_DEPART = Array.from({ length: NB_PAGES * PAR_PAGE }, (_, i) =>
  [
    categorie("fromages"), categorie("charcuteries"), categorie("epicerie"),
    categorie("boissons"), categorie("douceurs"), produit(10),
    produit(4), produit(18), { type: "rabais", id: "fidele" },
    produit(1), produit(6), produit(16), produit(19),
  ][i] || null,
);

// Réservations prises au téléphone : [produit, quantité] ou [produit, grammes] pour un produit au poids.
export const COMMANDES = [
  { id: "c1", nom: "Marie Gagnon", tel: "418-555-0134", pour: "16 h 00", articles: [[1, 350], [4, 2], [10, 1]] },
  { id: "c2", nom: "Julien Côté", tel: "418-555-0188", pour: "17 h 30", articles: [[6, 200], [20, 1], [16, 4]] },
  { id: "c3", nom: "Sophie Bouchard", tel: "581-555-0102", pour: "18 h 00", articles: [[5, 250], [13, 2], [11, 3], [22, 1]] },
];

// Employés et NIP d'exemple (prototype seulement).
export const EMPLOYES = [
  { id: "e1", nom: "Camille Roy", nip: "1111" },
  { id: "e2", nom: "Sam Pelletier", nip: "2222" },
  { id: "e3", nom: "Alex Fortier", nip: "3333" },
];

// Appareils d'exemple : sur l'écran de caisse, ce seront ceux jumelés en Bluetooth.
export const IMPRIMANTES = [
  { id: "imp1", nom: "Imprimante comptoir (exemple)" },
  { id: "imp2", nom: "Imprimante arrière-boutique (exemple)" },
];
export const SCANNERS = [{ id: "scan1", nom: "Lecteur de code-barres (exemple)" }];
export const LECTEURS = [{ id: "lec1", nom: "Lecteur de carte (exemple)" }];

// Prototype : la liste est partagée par toute la caisse, on la remplace sur place quand le catalogue change.
export function remplacerProduits(liste) {
  PRODUITS.splice(0, PRODUITS.length, ...liste);
}

export function remplacerCategories(liste) {
  CATEGORIES.splice(0, CATEGORIES.length, ...liste);
}

// Cartes-cadeaux fictives : numéro -> solde.
export const CARTES_CADEAUX = { "1001": 10000, "1002": 1000 };

// Entreprises et succursales fictives (viendront du compte Gozly).
export const ENTREPRISES = [
  { id: "epicerie", nom: "Épicerie Démo", succursales: [{ id: "centre", nom: "Centre-ville" }, { id: "nord", nom: "Secteur nord" }] },
  { id: "cafe", nom: "Café Exemple", succursales: [{ id: "gare", nom: "La gare" }] },
];
export const ETABLISSEMENT_DEPART = { entreprise: "epicerie", succursale: "centre" };
