// Ce que la caisse envoie au deuxième écran (celui du client). Dans l'aperçu, les deux pages se parlent par le navigateur.
export const CLE_ECRAN_CLIENT = "gozly-caisse-ecran-client";

export function publierEcranClient(etat) {
  localStorage.setItem(CLE_ECRAN_CLIENT, JSON.stringify(etat));
}
