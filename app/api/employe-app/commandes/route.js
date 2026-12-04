import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/adminServer";
import { getBearerToken, verifierSession } from "@/lib/employeSession";
import { aujourdhuiLocal } from "@/lib/dates";
import { bornesJour } from "@/lib/commandes";
import { synchroniserTachesCommandes } from "@/lib/tachesCommandes";
import { imprimerAutomatiquement } from "@/lib/impressionCommandes";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Réservations / commandes en ligne d'une journée, en lecture seule, pour que
// les employés planifient leur journée (et les suivantes, en changeant de jour).
// Seulement si le module Commandes en ligne est actif ; les ventes du point de
// vente (POS) et les commandes annulées n'y figurent pas.
export async function GET(request) {
  const employe = await verifierSession(getBearerToken(request));
  if (!employe) {
    return NextResponse.json({ error: "Session invalide." }, { status: 401 });
  }

  const service = getServiceClient();

  const { data: module } = await service
    .from("modules_actifs")
    .select("module")
    .eq("entreprise_id", employe.entreprise_id)
    .eq("module", "commandes")
    .maybeSingle();
  if (!module) {
    return NextResponse.json({ commandes: [] });
  }

  const dateParam = new URL(request.url).searchParams.get("date");
  const date = dateParam && DATE_REGEX.test(dateParam) ? dateParam : aujourdhuiLocal();
  const { debut, fin } = bornesJour(date);

  const lireCommandes = (colonnes) =>
    service
      .from("commandes_en_ligne")
      .select(colonnes)
      .eq("entreprise_id", employe.entreprise_id)
      .neq("canal", "POS")
      .neq("statut", "CANCELED")
      .or(
        `and(date_ramassage.gte.${debut},date_ramassage.lt.${fin}),and(date_ramassage.is.null,date_commande.gte.${debut},date_commande.lt.${fin})`
      );

  const colonnes = "id, numero, client_nom, mode, lieu_nom, items, total, statut, statut_paiement, statut_preparation, etape, date_commande, date_ramassage, date_ramassage_fin";
  let { data: commandes, error: erreurLecture } = await lireCommandes(`${colonnes}, client_telephone, note`);
  // Colonnes pas encore créées (commandes_telephone.sql / commandes_note.sql pas exécutés) : on relit sans elles.
  if (erreurLecture) ({ data: commandes, error: erreurLecture } = await lireCommandes(`${colonnes}, client_telephone`));
  if (erreurLecture) ({ data: commandes } = await lireCommandes(colonnes));

  // Ordre chronologique du ramassage (ou de la commande s'il n'y a pas de ramassage).
  const triees = (commandes || []).sort(
    (a, b) => new Date(a.date_ramassage || a.date_commande) - new Date(b.date_ramassage || b.date_commande)
  );

  return NextResponse.json({ commandes: triees });
}

// Crée une commande / réservation à la main (téléphone, comptoir...) depuis
// l'app employé. Mêmes règles que le formulaire du dashboard : source "manuel",
// numéro M1, M2..., total recalculé ICI à partir des articles (on ne fait pas
// confiance au total envoyé par le téléphone).
export async function POST(request) {
  const employe = await verifierSession(getBearerToken(request));
  if (!employe) {
    return NextResponse.json({ error: "Session invalide." }, { status: 401 });
  }

  const corps = await request.json().catch(() => ({}));

  const articles = (Array.isArray(corps.items) ? corps.items : [])
    .slice(0, 60)
    .map((it) => {
      const prix = parseFloat(String(it?.prix ?? "").replace(",", "."));
      return {
        nom: String(it?.nom || "").trim().slice(0, 200),
        quantite: parseInt(it?.quantite, 10) || 0,
        prix: Number.isFinite(prix) && prix >= 0 ? prix : null,
        produit_id: it?.produit_id ? String(it.produit_id).slice(0, 100) : null,
        sku: it?.sku ? String(it.sku).slice(0, 100) : null,
        options: (Array.isArray(it?.options) ? it.options : []).map((o) => String(o).slice(0, 120)).slice(0, 10),
      };
    })
    .filter((it) => it.nom && it.quantite > 0 && it.quantite <= 999);

  if (articles.length === 0) {
    return NextResponse.json({ error: "Ajoute au moins un article." }, { status: 400 });
  }

  const mode = corps.mode === "livraison" ? "livraison" : "ramassage";
  const telephone = String(corps.client_telephone || "").trim().slice(0, 40);
  const note = String(corps.note || "").trim().slice(0, 500);
  let dateRamassage = null;
  if (corps.date_ramassage) {
    const ms = Date.parse(corps.date_ramassage);
    if (Number.isNaN(ms)) {
      return NextResponse.json({ error: "Date invalide." }, { status: 400 });
    }
    dateRamassage = new Date(ms).toISOString();
  }
  // Plage horaire (« je passe entre telle heure et telle heure ») : fin du créneau, après le début.
  let dateRamassageFin = null;
  if (dateRamassage && corps.date_ramassage_fin) {
    const msFin = Date.parse(corps.date_ramassage_fin);
    if (!Number.isNaN(msFin) && msFin > Date.parse(dateRamassage)) dateRamassageFin = new Date(msFin).toISOString();
  }

  const service = getServiceClient();

  const { data: module } = await service
    .from("modules_actifs")
    .select("module")
    .eq("entreprise_id", employe.entreprise_id)
    .eq("module", "commandes")
    .maybeSingle();
  if (!module) {
    return NextResponse.json({ error: "Module non actif." }, { status: 403 });
  }

  const total = Math.round(articles.reduce((somme, it) => somme + it.quantite * (it.prix || 0), 0) * 100) / 100;

  const { count } = await service
    .from("commandes_en_ligne")
    .select("id", { count: "exact", head: true })
    .eq("entreprise_id", employe.entreprise_id)
    .eq("source", "manuel");

  const id = crypto.randomUUID();
  const { error } = await service.from("commandes_en_ligne").insert({
    id,
    entreprise_id: employe.entreprise_id,
    source: "manuel",
    canal: "MANUEL",
    source_id: crypto.randomUUID(),
    numero: `M${(count || 0) + 1}`,
    statut: "APPROVED",
    statut_paiement: corps.paye ? "PAID" : "NOT_PAID",
    statut_preparation: "NOT_FULFILLED",
    // Saisie par un employé : déjà prise en charge (Traitée).
    etape: "traitee",
    mode,
    client_nom: String(corps.client_nom || "").trim().slice(0, 120) || null,
    // Seulement s'il est saisi : la colonne vient de commandes_telephone.sql.
    ...(telephone ? { client_telephone: telephone } : {}),
    total,
    items: articles,
    date_commande: new Date().toISOString(),
    date_ramassage: dateRamassage,
    date_ramassage_fin: dateRamassageFin,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("Erreur création commande (employé):", error.message);
    return NextResponse.json({ error: "Impossible d'enregistrer la commande." }, { status: 500 });
  }

  // Nom de famille : écrit à part (la commande s'enregistre même si commandes_nom_famille.sql n'est pas exécuté).
  const famille = String(corps.client_famille || "").trim().slice(0, 60) || null;
  if (famille) await service.from("commandes_en_ligne").update({ client_famille: famille }).eq("id", id);

  // Info supplémentaire : écrite à part, pour que la commande s'enregistre même si commandes_note.sql n'est pas encore exécuté.
  if (note) await service.from("commandes_en_ligne").update({ note }).eq("id", id);

  // Mode de paiement (si payée) : écrit à part, comme la note.
  const methode = ["Comptant", "Carte", "Autre"].includes(corps.methode_paiement) ? corps.methode_paiement : null;
  if (corps.paye && methode) await service.from("commandes_en_ligne").update({ methode_paiement: methode }).eq("id", id);

  // Comme au dashboard : tâches "Réservations" mises à jour, et bon imprimé
  // si le réglage des commandes manuelles est sur "automatique".
  await synchroniserTachesCommandes(service, employe.entreprise_id).catch((err) => console.error("Erreur tâches:", err.message));
  await imprimerAutomatiquement(service, employe.entreprise_id, id, { aLaCreation: true }).catch((err) =>
    console.error("Erreur impression automatique:", err.message)
  );

  return NextResponse.json({ ok: true, id });
}
