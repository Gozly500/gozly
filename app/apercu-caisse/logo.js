"use client";

// Le logo de l'entreprise. Une fois la caisse branchée à Gozly, il viendra du compte (entreprises.logo_url) ;
// dans le prototype, on le choisit sur l'appareil.
import { useRef } from "react";
import { IconX } from "@/components/icons/Pictogrammes";

const MAX = 600; // côté le plus long, en pixels : assez net pour l'écran et léger à garder

// Un SVG reste tel quel (net à toutes les tailles, et sans script dans une balise image).
function lireTel(fichier) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(lecteur.result);
    lecteur.onerror = reject;
    lecteur.readAsDataURL(fichier);
  });
}

// Réduit l'image et la garde en PNG (la transparence est conservée).
function reduire(fichier) {
  return new Promise((resolve, reject) => {
    const adresse = URL.createObjectURL(fichier);
    const image = new Image();
    image.onload = () => {
      const largeur = image.naturalWidth || MAX, hauteur = image.naturalHeight || MAX;
      const echelle = Math.min(1, MAX / Math.max(largeur, hauteur));
      const toile = document.createElement("canvas");
      toile.width = Math.round(largeur * echelle);
      toile.height = Math.round(hauteur * echelle);
      toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
      URL.revokeObjectURL(adresse);
      resolve(toile.toDataURL("image/png"));
    };
    image.onerror = reject;
    image.src = adresse;
  });
}

export function ChoixLogo({ logo, onLogo }) {
  const champ = useRef(null);

  async function choisir(e) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    try { onLogo(await (fichier.type === "image/svg+xml" ? lireTel(fichier) : reduire(fichier))); } catch {}
  }

  return (
    <div className="cs-logo">
      <button className="cs-appareil texte" onClick={() => champ.current.click()}>
        <span><small>Logo de l'entreprise</small>{logo ? "Changer" : "Choisir une image"}</span>
        {logo && <img src={logo} alt="" />}
      </button>
      {logo && <button className="cs-rond" aria-label="Retirer le logo" onClick={() => onLogo("")}><IconX className="gozly-icon" /></button>}
      <input ref={champ} type="file" accept="image/*" hidden onChange={choisir} />
    </div>
  );
}
