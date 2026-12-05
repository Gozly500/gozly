// Le bon de commande dessiné comme une image (noir sur blanc), puis envoyé tel quel à l'imprimante : la mise en page,
// les accents et le logo sortent exactement comme à l'écran. Côté navigateur seulement (canvas).

const LARGEUR = 576; // points d'une imprimante 80 mm
const MARGE = 28;
const POLICE = "Fredoka, sans-serif";

// d : { nom, paiement, numero, jour, mois, telephone, adresse: [], libelleHeure, heures: [], articles: [{ nom, quantite, options: [] }], notes: [] }
export async function dessinerBon(d, logo = null) {
  await Promise.all([500, 600, 700].map((g) => document.fonts.load(`${g} 40px Fredoka`)));
  const toile = document.createElement("canvas");
  toile.width = LARGEUR;
  toile.height = 4000;
  const g = toile.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, LARGEUR, toile.height);
  g.textBaseline = "alphabetic";

  const police = (taille, graisse = 500) => (g.font = `${graisse} ${taille}px ${POLICE}`);
  const ecrire = (texte, x, y, { taille = 30, graisse = 500, couleur = "#000", aligne = "left" } = {}) => {
    police(taille, graisse);
    g.fillStyle = couleur;
    g.textAlign = aligne;
    g.fillText(texte, x, y);
  };
  // Coupe aux mots pour tenir dans la largeur.
  const couper = (texte, largeur, taille, graisse = 500) => {
    police(taille, graisse);
    const lignes = [];
    let courante = "";
    for (const mot of String(texte).split(/\s+/).filter(Boolean)) {
      const essai = courante ? `${courante} ${mot}` : mot;
      if (g.measureText(essai).width > largeur && courante) {
        lignes.push(courante);
        courante = mot;
      } else courante = essai;
    }
    if (courante) lignes.push(courante);
    return lignes;
  };

  // Bande noire : nom, paiement, numéro à gauche ; le jour du ramassage en très gros à droite.
  const LARGEUR_NOM = 340;
  const nom = couper(d.nom || "Sans nom", LARGEUR_NOM, 42, 600).slice(0, 2);
  const hautBande = 188 + (nom.length - 1) * 46;
  g.fillStyle = "#000";
  g.fillRect(0, 0, LARGEUR, hautBande);
  let y = 52;
  for (const l of nom) {
    ecrire(l, MARGE, y, { taille: 42, graisse: 600, couleur: "#fff" });
    y += 46;
  }
  for (const l of [d.paiement, d.numero].filter(Boolean)) {
    ecrire(l, MARGE, y + 8, { taille: 38, graisse: 600, couleur: "#fff" });
    y += 54;
  }
  ecrire(d.jour, 466, 116, { taille: 124, graisse: 700, couleur: "#fff", aligne: "center" });
  ecrire(d.mois, 466, 162, { taille: 38, graisse: 600, couleur: "#fff", aligne: "center" });

  const trait = () => {
    y += 22;
    g.fillStyle = "#000";
    g.fillRect(MARGE, y, LARGEUR - 2 * MARGE, 5);
    y += 5;
  };
  const titre = (texte) => {
    y += 52;
    ecrire(texte, MARGE, y, { taille: 42, graisse: 600 });
  };

  // Information : téléphone à gauche, heure à droite.
  y = hautBande;
  titre("Information:");
  const debut = y;
  let gauche = debut;
  if (d.telephone) {
    ecrire("Téléphone", MARGE, (gauche += 46), { taille: 25, graisse: 600 });
    ecrire(d.telephone, MARGE + 6, (gauche += 52), { taille: 40, graisse: 600 });
  }
  for (const a of d.adresse || []) for (const l of couper(a, 320, 26)) ecrire(l, MARGE, (gauche += 34), { taille: 26 });
  let droite = debut;
  if (d.heures?.length) {
    const x = 470;
    ecrire(d.libelleHeure, x, (droite += 46), { taille: 25, graisse: 600, aligne: "center" });
    const seule = d.heures.length === 1;
    for (const h of d.heures) ecrire(h, x, (droite += seule ? 58 : 42), { taille: seule ? 56 : 40, graisse: 700, aligne: "center" });
  }
  y = Math.max(gauche, droite, debut);
  trait();

  titre("Commande:");
  y += 14;
  for (const a of d.articles) {
    const texte = a.quantite > 1 ? `${a.nom}: X${a.quantite}` : a.nom;
    for (const l of couper(texte, LARGEUR - 2 * MARGE, 29, 600)) ecrire(l, MARGE, (y += 36), { taille: 29, graisse: 600 });
    for (const o of a.options || []) for (const l of couper(o, LARGEUR - 2 * MARGE - 30, 25)) ecrire(l, MARGE + 30, (y += 30), { taille: 25 });
  }
  trait();

  titre("Note:");
  y += 8;
  for (const n of d.notes || []) for (const l of couper(n, LARGEUR - 2 * MARGE, 28)) ecrire(l, MARGE, (y += 36), { taille: 28 });
  trait();

  if (logo) {
    const l = 250;
    const h = Math.round((l * logo.height) / logo.width);
    // Le logo en noir uni : on peint sa silhouette.
    const tampon = document.createElement("canvas");
    tampon.width = l;
    tampon.height = h;
    const t = tampon.getContext("2d");
    t.drawImage(logo, 0, 0, l, h);
    t.globalCompositeOperation = "source-in";
    t.fillStyle = "#000";
    t.fillRect(0, 0, l, h);
    y += 34;
    g.drawImage(tampon, (LARGEUR - l) / 2, y);
    y += h;
  }
  y += 24;

  const final = document.createElement("canvas");
  final.width = LARGEUR;
  final.height = y;
  final.getContext("2d").drawImage(toile, 0, 0);
  return final;
}

// L'image en octets ESC/POS (commande GS v 0, par tranches), chaque copie suivie d'une coupe.
export function imageVersEscPos(toile, copies = 1) {
  const { width, height } = toile;
  const pixels = toile.getContext("2d").getImageData(0, 0, width, height).data;
  const parLigne = Math.ceil(width / 8);
  const TRANCHE = 200;
  const copie = [];
  for (let debut = 0; debut < height; debut += TRANCHE) {
    const lignes = Math.min(TRANCHE, height - debut);
    copie.push(0x1d, 0x76, 0x30, 0x00, parLigne & 255, parLigne >> 8, lignes & 255, lignes >> 8);
    for (let y = debut; y < debut + lignes; y++) {
      for (let o = 0; o < parLigne; o++) {
        let octet = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = o * 8 + bit;
          if (x >= width) continue;
          const i = (y * width + x) * 4;
          if (0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2] < 150) octet |= 0x80 >> bit;
        }
        copie.push(octet);
      }
    }
  }
  copie.push(0x1b, 0x64, 3, 0x1d, 0x56, 0x42, 0x00); // avance le papier puis coupe
  const total = new Uint8Array(2 + copie.length * copies);
  total.set([0x1b, 0x40], 0);
  for (let n = 0; n < copies; n++) total.set(copie, 2 + n * copie.length);
  return total;
}

let logo;
export function chargerLogoBon() {
  logo ||= new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => { logo = null; resolve(null); };
    image.src = "/marque/bon-logo.svg";
  });
  return logo;
}
