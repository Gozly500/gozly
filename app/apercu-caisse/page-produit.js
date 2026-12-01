"use client";

// La page d'un produit, qui grandit à partir de sa case jusqu'à remplir la zone des produits (animation Jitter reprise telle quelle).
// Elle sert à ajouter un produit (variante, poids, montant ou appui long) et à modifier une ligne du panier.
import { useLayoutEffect, useRef, useState } from "react";
import { IconBoite, IconCorbeille, IconFlecheBas, IconMoins, IconPlus, IconX } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, borner, kilos, montantLigne, netLigne, retirerChiffre, titreRabais } from "./outils";
import { CATEGORIES } from "./donnees";
import { ListeRabais } from "./rabais";
import { ListeChoix } from "./variantes";

const DUREE = 800;
const COURBE = "cubic-bezier(.5,0,0,1)";
const DUREE_SORTIE = 420;
const COURBE_SORTIE = "cubic-bezier(.3,0,.2,1)";

export function PageProduit({ produit, ligne, origine, favoris, onFavoris, onValider, onRetirer, onFermer }) {
  const [brouillon, setBrouillon] = useState(() => ligne || {
    ...produit, qte: 1, prix: produit.variantes ? 0 : produit.prix, grammes: produit.kg ? 0 : undefined,
    extras: undefined, // ceux du produit sont les choix offerts : aucun n’est coché d’avance
  });
  // Un produit au poids ou au montant ouvre tout de suite son pavé.
  const [champ, setChamp] = useState(() => (ligne ? null : produit.kg ? "grammes" : produit.montant ? "prix" : null));
  const [menuRabais, setMenuRabais] = useState(false);
  const [type, setType] = useState(ligne?.rabais?.type || "%");
  const [perso, setPerso] = useState(!!ligne?.rabais && !ligne.rabais.id);
  const neuf = useRef(true);
  const page = useRef(null);
  const enFermeture = useRef(false);

  // La forme de départ : la case du produit, ou un tout petit carré au milieu si elle n'est pas à l'écran.
  function depart() {
    const z = page.current.getBoundingClientRect();
    const r = origine || { left: z.left + z.width / 2 - 4, top: z.top + z.height / 2 - 4, right: z.left + z.width / 2 + 4, bottom: z.top + z.height / 2 + 4 };
    const bords = [r.top - z.top, z.right - r.right, z.bottom - r.bottom, r.left - z.left].map((n) => `${Math.max(0, n)}px`);
    return `inset(${bords.join(" ")} round 16px)`;
  }
  const PLEIN = "inset(0px 0px 0px 0px round 0px)";

  function animer(forme, voile, options) {
    for (const enfant of page.current.children) enfant.animate(voile, options);
    return page.current.animate(forme, options);
  }

  useLayoutEffect(() => {
    animer([{ clipPath: depart() }, { clipPath: PLEIN }], [{ opacity: 0 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }],
      { duration: DUREE, easing: COURBE, fill: "both" });
    return () => page.current?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  }, []);

  // La fermeture a sa propre animation (l'ouverture jouée à l'envers démarre trop lentement) et finit en fondu sur la case.
  function sortir(ensuite) {
    if (enFermeture.current) return;
    enFermeture.current = true;
    animer([{ clipPath: PLEIN, opacity: 1 }, { opacity: 1, offset: 0.6 }, { clipPath: depart(), opacity: 0 }],
      [{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }],
      { duration: DUREE_SORTIE, easing: COURBE_SORTIE, fill: "forwards" }).onfinish = ensuite;
  }

  const couleur = CATEGORIES.find((c) => c.id === produit.cat)?.couleur || "#9a9aa8";

  function activer(c) {
    neuf.current = true;
    setMenuRabais(false);
    setChamp(champ === c ? null : c);
  }

  function saisir(calcul) {
    const remplace = neuf.current;
    neuf.current = false;
    setBrouillon((b) => {
      if (champ === "rabais") {
        const actuel = !remplace && b.rabais && !b.rabais.id && b.rabais.type === type ? b.rabais.val : 0;
        const v = borner(calcul(actuel), type);
        return { ...b, rabais: v ? { type, val: v } : null };
      }
      return { ...b, [champ]: calcul(remplace ? 0 : b[champ]) };
    });
  }

  const aExtra = (e) => !!brouillon.extras?.some((x) => x.nom === e.nom);
  const basculerExtra = (e) => setBrouillon((b) => {
    const avant = b.extras || [];
    return { ...b, extras: avant.some((x) => x.nom === e.nom) ? avant.filter((x) => x.nom !== e.nom) : [...avant, e] };
  });
  const choisirVariante = (v) => setBrouillon((b) => ({ ...b, variante: v.nom, nom: `${produit.nom} · ${v.nom}`, prix: v.prix }));
  const valide = brouillon.prix > 0 && (produit.kg ? brouillon.grammes > 0 : brouillon.qte > 0) && (!produit.variantes || brouillon.variante);
  const brut = montantLigne(brouillon);
  const net = netLigne(brouillon);
  const unite = produit.kg ? "/ kg" : "/ unité";
  const titres = { grammes: "Poids (g)", prix: `Prix ${unite}` };
  const pave = <Pave onChiffre={(c) => saisir((n) => ajouterChiffre(n, c))} onEfface={() => { neuf.current = false; saisir(retirerChiffre); }} />;
  // Le champ affiché au-dessus du pavé : celui qu'on a touché, sinon le poids ou le montant d'un produit à prix variable.
  const saisie = champ && champ !== "rabais" ? champ : produit.kg ? "grammes" : produit.montant ? "prix" : null;
  const fermerRabais = () => { setMenuRabais(false); setChamp((c) => (c === "rabais" ? null : c)); };

  return (
    <section ref={page} className={"cs-fiche-produit" + (produit.variantes || produit.extras ? "" : " simple")} style={{ "--c": couleur }}>
      <div className="cs-fp-haut">
        <div className="cs-fp-photo"><IconBoite className="gozly-icon" /></div>
        <div className="cs-fp-infos">
          <h2>{produit.nom}</h2>
          <p>SKU : {produit.sku || "—"}</p>
          <button className={"cs-fp-prix" + (champ === "prix" ? " actif" : "")} onClick={() => activer("prix")}>
            {produit.variantes && !brouillon.variante ? "Choisir une variante" : `${argent(brouillon.prix)} ${unite}`}
          </button>
          <h3>Réduction / Rabais</h3>
          <div className="cs-fp-rabais">
            <button className={"cs-fp-case" + (menuRabais ? " actif" : "")} onClick={() => { if (menuRabais) return fermerRabais(); setMenuRabais(true); setChamp(null); }}>
              <span>{brouillon.rabais ? titreRabais(brouillon.rabais) : "Aucun"}</span>
              <IconFlecheBas className={"gozly-icon cs-chevron" + (menuRabais ? " ouvert" : "")} />
            </button>
            {menuRabais && (
              <div className="cs-fp-deroulant">
                <div className="cs-fp-menu">
                  <ListeRabais valeur={brouillon.rabais} favoris={favoris} onFavoris={onFavoris}
                    ouvert={perso} onOuvrir={() => { setPerso(!perso); if (champ === "rabais") setChamp(null); }}
                    type={type} actif={champ === "rabais"} onActiver={() => { neuf.current = true; setChamp(champ === "rabais" ? null : "rabais"); }}
                    onType={(t) => { setType(t); neuf.current = true; setBrouillon((b) => (b.rabais && !b.rabais.id ? { ...b, rabais: null } : b)); }}
                    onChoisir={(r) => { setPerso(false); fermerRabais(); setBrouillon((b) => ({ ...b, rabais: r })); }} />
                </div>
                {champ === "rabais" && (
                  <div className="cs-fp-menu cs-fp-pave-cote">
                    {pave}
                    <button className="cs-ok" onClick={() => setChamp(null)}>OK</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <button className="cs-rond cs-fp-fermer" aria-label="Fermer" onClick={() => sortir(onFermer)}><IconX className="gozly-icon" /></button>
      </div>

      <div className={"cs-fp-bas" + (produit.extras ? " avec-extras" : "")}>
        <div className="cs-fp-gauche">
          {saisie ? (
            <div key={saisie} className="cs-fp-pave">
              <h3>{titres[saisie]}</h3>
              <button className={"cs-fp-valeur" + (champ === saisie ? " actif" : "")} onClick={() => activer(saisie)}>
                {saisie === "grammes" ? kilos(brouillon.grammes) : argent(brouillon.prix)}
              </button>
              {champ === saisie && (
                <>
                  {pave}
                  <button className="cs-ok" onClick={() => setChamp(null)}>OK</button>
                </>
              )}
            </div>
          ) : produit.variantes ? (
            <ListeChoix titre="Variante" options={produit.variantes} estChoisie={(v) => brouillon.variante === v.nom} onChoisir={choisirVariante} />
          ) : null}
        </div>
        {produit.extras && (
          <div className="cs-fp-gauche">
            <ListeChoix plusieurs titre="Extra" options={produit.extras} estChoisie={aExtra} onChoisir={basculerExtra} />
          </div>
        )}

        <div className="cs-fp-droite">
          <div className="cs-fp-total">
            {net !== brut && <s>{argent(brut)}</s>}
            <strong key={net}>{argent(net)}</strong>
          </div>
          <div className="cs-fp-actions">
            {!produit.kg && (
              <div className="cs-fp-quantite">
                <button disabled={brouillon.qte <= 1} aria-label="Moins" onClick={() => setBrouillon((b) => ({ ...b, qte: b.qte - 1 }))}><IconMoins className="gozly-icon" /></button>
                <b key={brouillon.qte}>{brouillon.qte}</b>
                <button aria-label="Plus" onClick={() => setBrouillon((b) => ({ ...b, qte: b.qte + 1 }))}><IconPlus className="gozly-icon" /></button>
              </div>
            )}
            {ligne && <button className="cs-supprimer" aria-label="Supprimer" onClick={() => sortir(onRetirer)}><IconCorbeille className="gozly-icon" /></button>}
            <button className="cs-gros" disabled={!valide} onClick={() => sortir(() => onValider(brouillon))}>{ligne ? "Enregistrer" : "Ajouter"}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
