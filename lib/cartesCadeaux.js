// Cartes-cadeaux : lecture directe (droits par entreprise) et opérations par la fonction carte_cadeau_operation (voir supabase/cartes_cadeaux.sql).
import { supabase } from "@/lib/supabaseClient";

export const PETIT_SOLDE = 500; // cents
const UN_AN = 365 * 24 * 3600 * 1000;
export const argent = (c) => (c / 100).toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
export const jour = (d) => new Date(d).toLocaleDateString("fr-CA", { day: "numeric", month: "short", year: "numeric" });
export const TYPES_OPERATION = { activation: "Activation", achat: "Achat", recharge: "Recharge", suppression: "Suppression" };
export const estPetite = (c) => c.solde_cents < PETIT_SOLDE || Date.now() - new Date(c.derniere_le).getTime() > UN_AN;
export const nettoyerCode = (texte) => String(texte || "").trim().slice(0, 64);

export async function listerCartes(entrepriseId) {
  const { data, error } = await supabase.from("cartes_cadeaux").select("code, solde_cents, derniere_le").eq("entreprise_id", entrepriseId).order("derniere_le", { ascending: false }).limit(1000);
  return { cartes: data || [], error };
}

export async function lireCarte(entrepriseId, code) {
  const [carte, journal] = await Promise.all([
    supabase.from("cartes_cadeaux").select("code, solde_cents, derniere_le").eq("entreprise_id", entrepriseId).eq("code", code).maybeSingle(),
    supabase.from("cartes_cadeaux_journal").select("id, type, montant_cents, le").eq("entreprise_id", entrepriseId).eq("code", code).order("le", { ascending: false }).limit(20),
  ]);
  return { carte: carte.data, journal: journal.data || [], error: carte.error };
}

export async function operationCarte(entrepriseId, code, type, montant = 0) {
  const { data, error } = await supabase.rpc("carte_cadeau_operation", { p_entreprise: entrepriseId, p_code: code, p_type: type, p_montant: montant });
  return { solde: data, error };
}
