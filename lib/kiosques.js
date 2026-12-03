// Registre des écrans « kiosque » (tablette ou écran fixe dans le commerce). La page
// /dashboard/kiosques les liste tous au même endroit, pour les modules actifs de l'entreprise.
// Pour en ajouter un : une entrée ici (module = id du module dans lib/modules.js).
export const KIOSQUES = [
  {
    id: "pointage",
    module: "horaire",
    nom: "Pointage",
    description: "L'écran où les employés pointent leur arrivée et leur départ.",
    href: "/dashboard/pointage",
  },
  {
    id: "taches",
    module: "planning",
    nom: "Tâches du jour",
    description: "La liste des tâches du jour à cocher, par catégorie.",
    href: "/dashboard/planning-kiosk",
  },
  {
    id: "inventaire",
    module: "inventaire",
    nom: "Inventaire",
    description: "La liste de ce qu'il faut aller chercher ou réapprovisionner.",
    href: "/dashboard/inventaire-kiosk",
  },
  {
    id: "commandes",
    module: "commandes",
    nom: "Commandes",
    description: "Les commandes du jour, à venir, avec le son d'alerte et l'impression des bons.",
    href: "/dashboard/commandes-kiosk",
  },
  {
    id: "cartes",
    integration: "cartes-cadeaux", // apparaît quand l’intégration est installée
    nom: "Cartes-cadeaux",
    description: "Scanne une carte pour l’activer, voir son solde ou retirer un achat.",
    href: "/dashboard/cartes-kiosk",
  },
  {
    id: "musique",
    module: "musique",
    nom: "Musique",
    description: "Le lecteur de ta musique : lecture, volume général et groupes de haut-parleurs.",
    href: "/kiosque/musique",
  },
];

// Un kiosque dépend d'un module actif, ou d'une intégration installée (notée « integration:<id> » dans la liste).
export const kiosqueDisponible = (k, actifs) => actifs.includes(k.integration ? `integration:${k.integration}` : k.module);

export async function integrationsPourKiosques(supabase, entrepriseId) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/integrations/installees", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ action: "lister", entrepriseId }),
    });
    const json = await res.json();
    return (json.installees || []).map((i) => `integration:${i}`);
  } catch {
    return [];
  }
}
