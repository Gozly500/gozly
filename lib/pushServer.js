import webpush from "web-push";
import { sansHeuresCalmes } from "@/lib/heuresCalmes";
import { envoyerPushNatifs, pushNatifConfigure } from "@/lib/pushNatif";

// Envoi de notifications push web aux employés (app /moi). Voir
// employe_push_subscriptions.sql pour la table, et public/sw-push.js pour
// le service worker qui affiche la notification côté navigateur.

let configure = true;

function ensureConfigured() {
  if (!configure) return;
  configure = false;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return;

  webpush.setVapidDetails(subject, publicKey, privateKey);
}

// Envoie une notification à un ou plusieurs employés (par id) - échoue en
// silence par employé (un appareil hors ligne ne doit jamais faire planter
// l'envoi du message lui-même). Les abonnements qui répondent 404/410
// (navigateur désinstallé, permission retirée) sont supprimés au passage.
// `typeNotif`, si fourni, est le nom d'une colonne booléenne sur `employes`
// (ex: "notif_messages") - seuls les employés qui l'ont encore à true
// reçoivent la notification (voir ParametresEmploye.jsx > Notifications).
export async function envoyerPushEmployes(service, employeIds, { titre, corps, url }, typeNotif) {
  ensureConfigured();
  if ((!process.env.VAPID_PRIVATE_KEY && !pushNatifConfigure()) || employeIds.length === 0) return;

  let idsAutorises = employeIds;
  if (typeNotif) {
    const { data: employesAutorises } = await service
      .from("employes")
      .select("id")
      .in("id", employeIds)
      .eq(typeNotif, true);
    idsAutorises = (employesAutorises || []).map((e) => e.id);
  }
  if (idsAutorises.length === 0) return;

  // Heures calmes : pas de notification pendant la plage que l'employé a choisie (Paramètres > Notifications).
  idsAutorises = await sansHeuresCalmes(service, idsAutorises);
  if (idsAutorises.length === 0) return;

  // App native (Android et iPhone) : en parallèle du web-push. L'url du web (/moi/...) devient une route de l'app.
  const envoiNatif = envoyerPushNatifs(service, idsAutorises, { titre, corps, url: url ? url.replace(/^\/moi/, "") : url });
  if (!process.env.VAPID_PRIVATE_KEY) return void (await envoiNatif);

  const { data: abonnements } = await service
    .from("employe_push_subscriptions")
    .select("id, employe_id, endpoint, p256dh, auth")
    .in("employe_id", idsAutorises);

  if (!abonnements || abonnements.length === 0) return void (await envoiNatif);

  const payload = JSON.stringify({ titre, corps, url });

  await Promise.all(
    abonnements.map(async (abo) => {
      try {
        await webpush.sendNotification(
          { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
          payload
        );
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await service.from("employe_push_subscriptions").delete().eq("id", abo.id);
        } else {
          console.error("Erreur envoi push employé:", err?.message || err);
        }
      }
    })
  );
  await envoiNatif;
}

// Détermine qui doit recevoir une notif pour un nouveau message (les
// employés de la conversation, sauf l'expéditeur si lui-même employé) et
// l'envoie. Appelé depuis les deux points d'entrée de la messagerie :
// POST /api/employe-app/chat/messages (employé) et POST /api/notifications/chat
// (dashboard, où l'envoi se fait client-side via RLS donc web-push, qui a
// besoin de Node, ne peut pas tourner directement dans ce composant).
export async function notifierNouveauMessage(service, { conversationId, expediteurNom, contenu, exclureEmployeId }) {
  const { data: conversation } = await service
    .from("conversations")
    .select("id, type, entreprise_id")
    .eq("id", conversationId)
    .maybeSingle();
  if (!conversation) return;

  let employeIds = [];
  if (conversation.type === "equipe") {
    const { data: employes } = await service.from("employes").select("id").eq("entreprise_id", conversation.entreprise_id);
    employeIds = (employes || []).map((e) => e.id);
  } else {
    const { data: participants } = await service
      .from("conversation_participants")
      .select("employe_id")
      .eq("conversation_id", conversationId)
      .not("employe_id", "is", null);
    employeIds = (participants || []).map((p) => p.employe_id);
  }

  employeIds = employeIds.filter((id) => id && id !== exclureEmployeId);
  if (employeIds.length === 0) return;

  // Blocage : ceux qui ont bloqué l'expéditeur ne reçoivent rien de sa part (table absente = personne).
  if (exclureEmployeId) {
    const { data: blocages, error: erreurBlocages } = await service
      .from("chat_blocages_perso")
      .select("employe_id")
      .eq("bloque_id", exclureEmployeId)
      .in("employe_id", employeIds);
    if (!erreurBlocages && blocages?.length) {
      const bloqueurs = new Set(blocages.map((b) => b.employe_id));
      employeIds = employeIds.filter((id) => !bloqueurs.has(id));
      if (employeIds.length === 0) return;
    }
  }

  // Sourdine : ceux qui ont mis cette conversation en sourdine ne reçoivent rien (table absente = personne).
  const { data: sourdines, error: erreurSourdine } = await service
    .from("conversations_sourdine")
    .select("employe_id")
    .eq("conversation_id", conversationId)
    .in("employe_id", employeIds);
  if (!erreurSourdine && sourdines?.length) {
    const muets = new Set(sourdines.map((s) => s.employe_id));
    employeIds = employeIds.filter((id) => !muets.has(id));
    if (employeIds.length === 0) return;
  }

  await envoyerPushEmployes(
    service,
    employeIds,
    {
      titre: expediteurNom,
      corps: contenu.length > 120 ? contenu.slice(0, 117) + "..." : contenu,
      url: `/moi/discussion?c=${conversationId}`,
    },
    "notif_messages"
  );
}

// Test de notification d'un employé (Paramètres > Notifications > Diagnostic) : envoie un vrai push à son appareil
// (ou à tous ses appareils) et dit ce que le service de notification a répondu, pour trouver où ça casse.
// Retourne { configure, nbAbonnements, trouve, resultats: [{ ok, statut, expire }] }.
export async function envoyerTestPush(service, employeId, endpointCible) {
  ensureConfigured();
  if (!process.env.VAPID_PRIVATE_KEY || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return { configure: false };

  const { data: abonnements } = await service.from("employe_push_subscriptions").select("id, endpoint, p256dh, auth").eq("employe_id", employeId);
  const liste = abonnements || [];
  const cibles = endpointCible ? liste.filter((a) => a.endpoint === endpointCible) : liste;
  const payload = JSON.stringify({ titre: "Gozly", corps: "Test : si tu vois ceci, les notifications fonctionnent.", url: "/moi/parametres/notifications" });

  const resultats = [];
  for (const abo of cibles) {
    try {
      await webpush.sendNotification({ endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } }, payload);
      resultats.push({ ok: true });
    } catch (err) {
      const statut = err?.statusCode || 0;
      const expire = statut === 404 || statut === 410;
      if (expire) await service.from("employe_push_subscriptions").delete().eq("id", abo.id);
      resultats.push({ ok: false, statut, expire });
    }
  }
  return { configure: true, nbAbonnements: liste.length, trouve: cibles.length > 0, resultats };
}
