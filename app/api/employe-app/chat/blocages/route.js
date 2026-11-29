import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/adminServer";
import { getBearerToken, verifierSession } from "@/lib/employeSession";

// Bloquer ({ employeId }, POST) ou débloquer (DELETE) un collègue. Voir supabase/chat_signalements.sql.
async function changer(request, bloquer) {
  const employe = await verifierSession(getBearerToken(request));
  if (!employe) return NextResponse.json({ error: "Session invalide." }, { status: 401 });

  const { employeId } = await request.json().catch(() => ({}));
  if (!employeId || employeId === employe.id) return NextResponse.json({ error: "employeId manquant." }, { status: 400 });

  const service = getServiceClient();
  if (bloquer) {
    const { data: autre } = await service.from("employes").select("id, entreprise_id").eq("id", employeId).maybeSingle();
    if (!autre || autre.entreprise_id !== employe.entreprise_id) return NextResponse.json({ error: "Employé introuvable." }, { status: 404 });
  }

  const { error } = bloquer
    ? await service
        .from("chat_blocages_perso")
        .upsert({ entreprise_id: employe.entreprise_id, employe_id: employe.id, bloque_id: employeId }, { onConflict: "employe_id,bloque_id" })
    : await service.from("chat_blocages_perso").delete().eq("employe_id", employe.id).eq("bloque_id", employeId);

  if (error) {
    console.error("Erreur blocage:", error);
    return NextResponse.json({ error: "L'action a échoué." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export const POST = (request) => changer(request, true);
export const DELETE = (request) => changer(request, false);
