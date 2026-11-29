// Le rebond d'une case, repris de son animation Jitter (60 images/s) : elle enfle quand on appuie, rebondit quand on relâche.
// Chaque étape : [moment (0 à 1), taille par rapport à 1, courbe jusqu'à l'étape suivante].
const APPUI = [
  [0, 0, "cubic-bezier(.325,.033,.616,.576)"],
  [0.167, 0.1539, "cubic-bezier(.33,.678,.604,.986)"],
  [0.334, 0.2367, "cubic-bezier(.283,.001,.462,.987)"],
  [0.672, 0.1933, "cubic-bezier(.287,.002,.468,.953)"],
  [1, 0.2012],
];
const RELACHE = [
  [0, 0.2012, "cubic-bezier(.321,.033,.613,.589)"],
  [0.125, 0.0459, "cubic-bezier(.319,.678,.591,.993)"],
  [0.249, -0.0319, "cubic-bezier(.279,.02,.447,.987)"],
  [0.498, 0.0051, "cubic-bezier(.279,0,.442,.994)"],
  [0.75, -0.0008, "cubic-bezier(.281,.02,.446,.987)"],
  [1, 0],
];
const DUREE_APPUI = 520;
const DUREE_RELACHE = 595;
// L'animation d'origine grossit de 20 % ; réduite pour que les cases au bord ne soient pas coupées.
const FORCE = 0.6;
// Même un toucher très bref laisse voir la case enfler.
const APPUI_MINIMUM = 110;

const etapes = (liste) => liste.map(([offset, taille, easing]) => ({ offset, transform: `scale(${1 + taille * FORCE})`, easing }));

export function rebondir(e) {
  const el = e.currentTarget;
  const debut = performance.now();
  const depart = { x: e.clientX, y: e.clientY };
  el.getAnimations().forEach((a) => a.id === "rebond" && a.cancel());
  el.style.zIndex = 2;
  const appui = el.animate(etapes(APPUI), { duration: DUREE_APPUI, fill: "forwards", id: "rebond" });

  let fini = false;
  function relacher() {
    if (fini) return;
    fini = true;
    window.removeEventListener("pointerup", relacher);
    window.removeEventListener("pointercancel", relacher);
    window.removeEventListener("pointermove", bouger);
    setTimeout(() => {
      // On repart de la taille atteinte au moment où le doigt se lève.
      const matrice = getComputedStyle(el).transform;
      const taille = matrice.startsWith("matrix(") ? parseFloat(matrice.slice(7)) : 1;
      const suite = etapes(RELACHE);
      suite[0].transform = `scale(${taille})`;
      appui.cancel();
      const retour = el.animate(suite, { duration: DUREE_RELACHE, id: "rebond" });
      retour.onfinish = () => { el.style.zIndex = ""; };
    }, Math.max(0, APPUI_MINIMUM - (performance.now() - debut)));
  }
  // Un doigt qui glisse (pour changer de page) relâche la case.
  function bouger(m) {
    if (Math.hypot(m.clientX - depart.x, m.clientY - depart.y) > 14) relacher();
  }
  window.addEventListener("pointerup", relacher);
  window.addEventListener("pointercancel", relacher);
  window.addEventListener("pointermove", bouger);
}
