import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/adminServer";
import { getBearerToken, verifierSession } from "@/lib/employeSession";
import { aAccesConversation } from "@/lib/chatServer";
import { employesAvecEmoji, profilsNoms } from "@/lib/profilsChat";
import { RAISONS_SIGNALEMENT } from "@/lib/chatSignalements";

// Signaler un message ({ messageId, raison }). Le texte est copié : il reste lisible même si le message disparaît.
export async function POST(request) {
  const employe = await verifierSession(getBearerToken(request));
  if (!employe) return NextResponse.json({ error: "Session invalide." }, { status: 401 });

  const { messageId, raison } = await request.json().catch(() => ({}));
  if (!messageId || !RAISONS_SIGNALEMENT[raison]) return NextResponse.json({ error: "Signalement incomplet." }, { status: 400 });

  const service = getServiceClient();
  const { data: message } = await service.from("messages").select("*").eq("id", messageId).maybeSingle();
  if (!message || !(await aAccesConversation(service, employe, message.conversation_id))) {
    return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  }
  if (message.employe_id === employe.id) return NextResponse.json({ error: "C'est ton propre message." }, { status: 400 });

  let auteurNom = "Compte supprimé";
  if (message.employe_id) {
    const employes = await employesAvecEmoji(service, [message.employe_id]);
    auteurNom = employes?.[0]?.nom || "Employé";
  } else if (message.user_id) {
    const profils = await profilsNoms(service, [message.user_id]);
    auteurNom = profils?.[0]?.full_name || "Administration";
  }

  const { error } = await service.from("chat_signalements").insert({
    entreprise_id: employe.entreprise_id,
    signale_par: employe.id,
    signale_par_nom: employe.nom,
    auteur_id: message.employe_id,
    auteur_nom: auteurNom,
    message_id: message.id,
    contenu: String(message.contenu).slice(0, 4000),
    raison,
  });
  if (error) {
    console.error("Erreur signalement:", error);
    return NextResponse.json({ error: "L'envoi du signalement a échoué." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
