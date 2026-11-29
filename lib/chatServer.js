// Logique de conversations partagée entre les routes employé
// (service_role) et admin (client authentifié RLS) - les deux passent
// un client Supabase déjà configuré, cette fonction ne sait pas lequel.

// Un employé voit le fil de l'équipe de son entreprise et les conversations dont il fait partie.
export async function aAccesConversation(service, employe, conversationId) {
  const { data: conversation } = await service
    .from("conversations")
    .select("id, type, entreprise_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation || conversation.entreprise_id !== employe.entreprise_id) return false;
  if (conversation.type === "equipe") return true;

  const { data: participation } = await service
    .from("conversation_participants")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("employe_id", employe.id)
    .maybeSingle();

  return !!participation;
}

export async function getOrCreateEquipeConversation(supabase, entrepriseId) {
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("entreprise_id", entrepriseId)
    .eq("type", "equipe")
    .maybeSingle();
  if (existing) return existing.id;

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ entreprise_id: entrepriseId, type: "equipe" })
    .select("id")
    .single();

  if (error) {
    // Deux requêtes concurrentes ont pu tenter de créer le fil équipe en
    // même temps (index unique) - on relit plutôt que d'échouer.
    const { data: retry } = await supabase
      .from("conversations")
      .select("id")
      .eq("entreprise_id", entrepriseId)
      .eq("type", "equipe")
      .maybeSingle();
    if (retry) return retry.id;
    throw error;
  }

  return created.id;
}

// participant: { employeId } ou { userId }
export async function getOrCreateDirecteConversation(supabase, entrepriseId, participantA, participantB) {
  const colA = participantA.employeId ? "employe_id" : "user_id";
  const valA = participantA.employeId || participantA.userId;
  const colB = participantB.employeId ? "employe_id" : "user_id";
  const valB = participantB.employeId || participantB.userId;

  const { data: rowsA } = await supabase.from("conversation_participants").select("conversation_id").eq(colA, valA);
  const idsA = (rowsA || []).map((r) => r.conversation_id);

  if (idsA.length > 0) {
    const { data: rowsB } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq(colB, valB)
      .in("conversation_id", idsA);
    const communes = (rowsB || []).map((r) => r.conversation_id);
    if (communes.length > 0) {
      // Seulement une conversation DIRECTE : avant, un groupe commun aux deux personnes était retourné à la place,
      // ce qui ouvrait le groupe (sous le nom du collègue) au lieu de créer la discussion privée.
      const { data: directes } = await supabase.from("conversations").select("id").in("id", communes).eq("type", "directe");
      if (directes && directes.length > 0) return directes[0].id;
    }
  }

  // Génère l'id nous-mêmes plutôt que de le relire après l'insertion
  // (comme SignupForm.jsx pour les entreprises) : juste après la création,
  // la conversation n'a encore aucun participant, donc la policy de
  // lecture ("est-ce que je participe à cette conversation ?") échouerait
  // et un .select().single() ne renverrait rien.
  const conversationId = crypto.randomUUID();

  const { error } = await supabase.from("conversations").insert({ id: conversationId, entreprise_id: entrepriseId, type: "directe" });
  if (error) throw error;

  const { error: participantsError } = await supabase.from("conversation_participants").insert([
    { conversation_id: conversationId, [colA]: valA },
    { conversation_id: conversationId, [colB]: valB },
  ]);
  if (participantsError) throw participantsError;

  return conversationId;
}
