// Accès à la caisse : au moins une entreprise du compte doit avoir une vérification approuvée.
import { getServiceClient } from "@/lib/adminServer";

export async function caisseApprouvee(userId) {
  const service = getServiceClient();
  if (!service) return false;
  const { data: membres } = await service.from("membres").select("entreprise_id").eq("user_id", userId);
  const ids = (membres || []).map((m) => m.entreprise_id);
  if (!ids.length) return false;
  const { data } = await service.from("caisse_verifications").select("id").in("entreprise_id", ids).eq("statut", "approuvee").limit(1);
  return Boolean(data?.length);
}
