import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/adminServer";
import { getSupabaseForToken } from "@/lib/stripeServer";

export const dynamic = "force-dynamic";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
const TAILLE_MAX = 4 * 1024 * 1024;
const erreur = (message, status) => NextResponse.json({ error: message }, { status });

// La session du compte, puis les entreprises dont il est propriétaire.
async function contexte(request) {
  const token = (request.headers.get("authorization") || "").replace("Bearer ", "");
  if (!token) return { reponse: erreur("Non authentifié.", 401) };
  const { data: { user } } = await getSupabaseForToken(token).auth.getUser(token);
  if (!user) return { reponse: erreur("Non authentifié.", 401) };
  const service = getServiceClient();
  if (!service) return { reponse: erreur("Configuration serveur incomplète.", 500) };
  const { data: membres, error } = await service.from("membres").select("entreprises(id, nom)").eq("user_id", user.id).eq("role", "proprietaire");
  if (error) return { reponse: erreur("Lecture impossible.", 500) };
  return { user, service, entreprises: (membres || []).map((m) => m.entreprises).filter(Boolean) };
}

export async function GET(request) {
  const c = await contexte(request);
  if (c.reponse) return c.reponse;
  const ids = c.entreprises.map((e) => e.id);
  const { data, error } = await c.service.from("caisse_verifications").select("entreprise_id, statut").in("entreprise_id", ids);
  if (error) return erreur("Table introuvable : exécute caisse_verifications.sql dans Supabase.", 500);
  const statuts = new Map((data || []).map((d) => [d.entreprise_id, d.statut]));
  return NextResponse.json({ entreprises: c.entreprises.map((e) => ({ ...e, statut: statuts.get(e.id) || null })) });
}

export async function POST(request) {
  const c = await contexte(request);
  if (c.reponse) return c.reponse;
  const form = await request.formData().catch(() => null);
  const entrepriseId = form?.get("entreprise_id");
  const type = form?.get("type_commerce");
  const fichier = form?.get("document");
  if (!c.entreprises.some((e) => e.id === entrepriseId)) return erreur("Entreprise invalide.", 403);
  if (!["detaillant", "restaurant"].includes(type) || form.get("declaration") !== "oui") return erreur("Demande incomplète.", 400);
  if (!fichier || typeof fichier === "string" || !TYPES[fichier.type]) return erreur("Document : JPG, PNG ou PDF.", 400);
  if (fichier.size > TAILLE_MAX) return erreur("Document trop lourd (4 Mo maximum).", 400);

  const { data: avant } = await c.service.from("caisse_verifications").select("statut, document_chemin").eq("entreprise_id", entrepriseId).maybeSingle();
  if (avant?.statut === "approuvee") return erreur("Ce commerce est déjà approuvé.", 409);

  const chemin = `${entrepriseId}/${Date.now()}.${TYPES[fichier.type]}`;
  const seau = c.service.storage.from("caisse-verifications");
  const envoi = await seau.upload(chemin, Buffer.from(await fichier.arrayBuffer()), { contentType: fichier.type });
  if (envoi.error) return erreur("L'envoi du document a échoué.", 500);

  const { error } = await c.service.from("caisse_verifications").upsert(
    {
      entreprise_id: entrepriseId,
      profil_id: c.user.id,
      type_commerce: type,
      vingt_places: form.get("vingt_places") === "oui",
      document_chemin: chemin,
      statut: "en_attente",
      created_at: new Date().toISOString(),
      traitee_le: null,
    },
    { onConflict: "entreprise_id" }
  );
  if (error) {
    await seau.remove([chemin]);
    return erreur("L'enregistrement a échoué.", 500);
  }
  if (avant?.document_chemin) await seau.remove([avant.document_chemin]);
  return NextResponse.json({ ok: true });
}
