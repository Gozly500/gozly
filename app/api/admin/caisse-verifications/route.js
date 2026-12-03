import { NextResponse } from "next/server";
import { requireAdmin, getServiceClient } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

// Vérifications de commerce pour la caisse : liste (avec un lien de 10 min vers le document) et décision.
async function admin(request) {
  const { errorStatus, errorMessage } = await requireAdmin(request);
  if (errorStatus) return { reponse: NextResponse.json({ error: errorMessage }, { status: errorStatus }) };
  const service = getServiceClient();
  if (!service) return { reponse: NextResponse.json({ error: "Configuration serveur incomplète." }, { status: 500 }) };
  return { service };
}

export async function GET(request) {
  const { reponse, service } = await admin(request);
  if (reponse) return reponse;
  const { data, error } = await service.from("caisse_verifications").select("*, entreprises(nom)").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Table introuvable : exécute caisse_verifications.sql dans Supabase." }, { status: 500 });
  const demandes = await Promise.all(
    (data || []).map(async (d) => {
      const { data: lien } = await service.storage.from("caisse-verifications").createSignedUrl(d.document_chemin, 600);
      return {
        id: d.id,
        entreprise: d.entreprises?.nom || "",
        type_commerce: d.type_commerce,
        vingt_places: d.vingt_places,
        statut: d.statut,
        created_at: d.created_at,
        document: lien?.signedUrl || null,
      };
    })
  );
  return NextResponse.json({ demandes });
}

export async function POST(request) {
  const { reponse, service } = await admin(request);
  if (reponse) return reponse;
  const { id, statut } = await request.json().catch(() => ({}));
  if (!id || !["approuvee", "refusee"].includes(statut)) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  const { error } = await service.from("caisse_verifications").update({ statut, traitee_le: new Date().toISOString() }).eq("id", id);
  if (error) return NextResponse.json({ error: "La mise à jour a échoué." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
