// Restrictions de communication des employés, posées par le propriétaire (Employés > Discussion) :
// voir supabase/chat_restrictions.sql. Côté serveur (service_role). Tant que le SQL n'est pas
// exécuté, tout est permis et rien n'est bloqué (les erreurs « colonne / table absente » sont ignorées).

// { groupes, multi, bloques, bloquesPatron, mesBlocages } :
//  - `bloques` = ids des employés avec qui celui-ci ne peut pas discuter (propriétaire ET blocages personnels, dans les deux sens) ;
//  - `bloquesPatron` = seulement ceux du propriétaire. Un blocage personnel reste dans la discussion : il ne change rien au
//    travail (remplacements, groupes gérés par d'autres) ;
//  - `mesBlocages` = ceux qu'il a bloqués lui-même (supabase/chat_signalements.sql) : leurs messages lui sont cachés et lui
//    seul peut les débloquer.
export async function chargerRestrictions(service, employeId) {
  let groupes = true;
  let multi = true;

  const { data: perms, error } = await service
    .from("employes")
    .select("chat_groupes_autorise, chat_multi_autorise")
    .eq("id", employeId)
    .maybeSingle();
  if (!error && perms) {
    groupes = perms.chat_groupes_autorise !== false;
    multi = perms.chat_multi_autorise !== false;
  }

  const bloques = new Set();
  const { data: lignes, error: erreurBlocages } = await service
    .from("chat_blocages")
    .select("employe_id, bloque_id")
    .or(`employe_id.eq.${employeId},bloque_id.eq.${employeId}`);
  if (!erreurBlocages) {
    for (const l of lignes || []) bloques.add(l.employe_id === employeId ? l.bloque_id : l.employe_id);
  }

  const bloquesPatron = new Set(bloques);

  const mesBlocages = new Set();
  const { data: perso, error: erreurPerso } = await service
    .from("chat_blocages_perso")
    .select("employe_id, bloque_id")
    .or(`employe_id.eq.${employeId},bloque_id.eq.${employeId}`);
  if (!erreurPerso) {
    for (const l of perso || []) {
      if (l.employe_id === employeId) mesBlocages.add(l.bloque_id);
      bloques.add(l.employe_id === employeId ? l.bloque_id : l.employe_id);
    }
  }

  return { groupes, multi, bloques, bloquesPatron, mesBlocages };
}

// L'employé a-t-il le droit de créer des rappels ? (colonne de supabase/rappels.sql : lue à part, pour ne pas
// perdre les autres permissions si elle n'existe pas encore - par défaut, c'est permis.)
export async function peutCreerRappels(service, employeId) {
  const { data, error } = await service.from("employes").select("chat_rappels_autorise").eq("id", employeId).maybeSingle();
  if (error || !data) return true;
  return data.chat_rappels_autorise !== false;
}

// Une paire d'employés parmi `ids` est-elle bloquée par le propriétaire ? (pour la création d'un groupe)
export async function auMoinsUnePaireBloquee(service, ids) {
  if (ids.length < 2) return false;
  const { data, error } = await service.from("chat_blocages").select("employe_id").in("employe_id", ids).in("bloque_id", ids);
  return !error && !!data?.length;
}

// La conversation est-elle directe avec quelqu'un qui est bloqué pour cet employé ?
export async function conversationDirecteBloquee(service, employeId, conversationId, bloques) {
  if (!bloques || bloques.size === 0) return false;
  const { data: conversation } = await service.from("conversations").select("type").eq("id", conversationId).maybeSingle();
  if (conversation?.type !== "directe") return false;

  const { data: participants } = await service.from("conversation_participants").select("employe_id").eq("conversation_id", conversationId);
  const autre = (participants || []).find((p) => p.employe_id && p.employe_id !== employeId);
  return !!autre && bloques.has(autre.employe_id);
}
