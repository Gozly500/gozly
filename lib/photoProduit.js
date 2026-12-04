// Photo d'un produit : rapetissée dans le navigateur (400 px, environ 30 Ko) avant l'envoi ; l'original ne part jamais.
// Une nouvelle photo a toujours une nouvelle adresse : la caisse sait qu'elle doit la retélécharger.
import { supabase } from "@/lib/supabaseClient";

const SEAU = "produits";
const COTE = 400;

export async function reduirePhoto(fichier) {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, COTE / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
  return new Promise((ok, non) => toile.toBlob((b) => (b ? ok(b) : non(new Error("image"))), "image/webp", 0.82));
}

export async function envoyerPhoto(entrepriseId, photo) {
  const extension = photo.type === "image/webp" ? "webp" : "png"; // un vieux navigateur peut produire du PNG
  const chemin = `${entrepriseId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(SEAU).upload(chemin, photo, { contentType: photo.type, cacheControl: "31536000" });
  if (error) throw error;
  return supabase.storage.from(SEAU).getPublicUrl(chemin).data.publicUrl;
}

export async function retirerPhoto(adresse) {
  const chemin = String(adresse || "").split(`/object/public/${SEAU}/`)[1];
  if (chemin) await supabase.storage.from(SEAU).remove([chemin]);
}
