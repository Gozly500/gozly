"use client";

// Le panier : lignes qu'on glisse (droite = modifier, gauche = supprimer) et menu « ⋯ ».
import { useEffect, useRef, useState } from "react";
import { IconCorbeille, IconCrayon, IconFlecheDroite, IconFlecheGauche, IconPaniers, IconPlus, IconTroisPoints } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, argent, borner, kilos, montantLigne, netLigne, titreExtras, titreRabais, retirerChiffre } from "./outils";
import { ListeRabais } from "./rabais";

// Distances (px) à glisser pour déclencher l'action.
const SEUIL_OUVRIR = 70;
const SEUIL_SUPPRIMER = 100;

export function Ligne({ ligne, onOuvrir, onRetirer }) {
  const [dx, setDx] = useState(0);
  const [glisse, setGlisse] = useState(false);
  const [sort, setSort] = useState(false);
  const depart = useRef(null);
  const boite = useRef(null);

  function appuyer(e) {
    depart.current = { x: e.clientX, y: e.clientY, horizontal: false };
  }

  function bouger(e) {
    const d = depart.current;
    if (!d) return;
    const x = e.clientX - d.x;
    if (!d.horizontal) {
      const y = e.clientY - d.y;
      if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) { depart.current = null; return; }
      if (Math.abs(x) < 8) return;
      d.horizontal = true;
      setGlisse(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.dx = x;
    // Vers la droite, la ligne résiste un peu plus loin que le seuil.
    setDx(x > 120 ? 120 + (x - 120) * 0.25 : x);
  }

  function lacher() {
    const x = depart.current?.dx || 0;
    depart.current = null;
    setGlisse(false);
    if (x < -SEUIL_SUPPRIMER) {
      setDx(-boite.current.offsetWidth);
      setSort(true);
      setTimeout(onRetirer, 320);
      return;
    }
    setDx(0);
    if (x > SEUIL_OUVRIR) onOuvrir();
  }

  function annuler() {
    depart.current = null;
    setGlisse(false);
    setDx(0);
  }

  const brut = montantLigne(ligne);
  const net = netLigne(ligne);
  const force = Math.min(1, Math.abs(dx) / (dx > 0 ? SEUIL_OUVRIR : SEUIL_SUPPRIMER));

  return (
    <div className={"cs-glissiere" + (sort ? " sort" : "")}>
      <div>
        <div ref={boite} className="cs-rail">
          {dx !== 0 && (
            <div className={"cs-fond " + (dx > 0 ? "modifier" : "supprimer") + (force === 1 ? " pret" : "")} style={{ "--f": force }}>
              {dx > 0 ? <IconCrayon className="gozly-icon" /> : <IconCorbeille className="gozly-icon" />}
            </div>
          )}
          <div className={"cs-ligne" + (glisse ? " glisse" : "")} style={{ transform: `translateX(${dx}px)` }}
            onPointerDown={appuyer} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={annuler}>
            <b key={ligne.qte} className="cs-compte">{ligne.kg ? "kg" : ligne.qte}</b>
            <div>
              <span>{ligne.nom}</span>
              <small>{ligne.kg ? `${kilos(ligne.grammes)} à ${argent(ligne.prix)} / kg` : argent(ligne.prix)}</small>
              {titreExtras(ligne) && <small className="cs-extras">{titreExtras(ligne)}</small>}
              {ligne.rabais && <i className="cs-etiquette">{titreRabais(ligne.rabais)}</i>}
            </div>
            <strong>
              {net !== brut && <s>{argent(brut)}</s>}
              <span key={net}>{argent(net)}</span>
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

// Menu « ⋯ » : une liste d'options ; choisir « Rabais » ouvre son contenu.
export function MenuPanier({ rabais, onRabais, favoris, onFavoris, onNouveauRabais, vide, nbPaniers, onEnregistrer, onPaniers, nbCommandes, onCommandes, onVider }) {
  const [etat, setEtat] = useState("ferme"); // ferme | ouvert | sortie
  const [vue, setVue] = useState("liste"); // liste | rabais
  const [type, setType] = useState("%");
  const [perso, setPerso] = useState(false);
  const [clavier, setClavier] = useState(false);
  const neuf = useRef(true);

  const fermer = () => setEtat((e) => (e === "ouvert" ? "sortie" : e));

  function ouvrir() {
    setVue("liste");
    setClavier(false);
    setPerso(!!rabais && !rabais.id);
    setType(rabais?.type || "%");
    setEtat("ouvert");
  }

  function saisir(calcul) {
    const actuel = !neuf.current && rabais && !rabais.id && rabais.type === type ? rabais.val : 0;
    neuf.current = false;
    const v = borner(calcul(actuel), type);
    onRabais(v ? { type, val: v } : null);
  }

  useEffect(() => {
    if (etat !== "sortie") return;
    const t = setTimeout(() => setEtat("ferme"), 200);
    return () => clearTimeout(t);
  }, [etat]);

  return (
    <div className="cs-menu-boite">
      <button className={"cs-rond cs-points" + (etat === "ouvert" ? " actif" : "")} aria-label="Options"
        onClick={() => (etat === "ouvert" ? fermer() : ouvrir())}>
        <IconTroisPoints className="gozly-icon" />
      </button>
      {etat !== "ferme" && (
        <>
          <div className="cs-dehors" onClick={fermer} />
          <div className={"cs-menu " + etat}>
            {vue === "liste" ? (
              <div key="liste" className="cs-menu-vue liste">
                <button className="cs-option" onClick={() => setVue("rabais")}>
                  <span>Rabais</span>
                  {rabais && <em>{titreRabais(rabais)}</em>}
                  <IconFlecheDroite className="gozly-icon" />
                </button>
                <button className="cs-option" onClick={() => { fermer(); onCommandes(); }}>
                  <span>Commandes</span>
                  {nbCommandes > 0 && <b className="cs-pastille">{nbCommandes}</b>}
                  <IconFlecheDroite className="gozly-icon" />
                </button>
                <div className="cs-option-duo">
                  <button className="cs-option" disabled={vide} onClick={() => { fermer(); onEnregistrer(); }}>
                    <IconPlus className="gozly-icon" /> Enregistrer
                  </button>
                  <button className="cs-option" onClick={() => { fermer(); onPaniers(); }}>
                    <IconPaniers className="gozly-icon" /> Paniers
                    {nbPaniers > 0 && <b className="cs-pastille">{nbPaniers}</b>}
                  </button>
                </div>
                <button className="cs-option danger" disabled={vide} onClick={() => { onVider(); fermer(); }}>
                  <span>Vider le panier</span>
                  <IconCorbeille className="gozly-icon" />
                </button>
              </div>
            ) : (
              <div key="rabais" className="cs-menu-vue">
                <button className="cs-retour" onClick={() => { setVue("liste"); setClavier(false); }}>
                  <IconFlecheGauche className="gozly-icon" /> Rabais
                </button>
                <ListeRabais valeur={rabais} favoris={favoris} onFavoris={onFavoris} onNouveau={onNouveauRabais}
                  ouvert={perso} onOuvrir={() => { setPerso(!perso); setClavier(false); }}
                  type={type} actif={clavier} onActiver={() => { neuf.current = true; setClavier(!clavier); }}
                  onType={(t) => { setType(t); neuf.current = true; if (rabais && !rabais.id) onRabais(null); }}
                  onChoisir={(r) => { setPerso(false); setClavier(false); onRabais(r); }}>
                  <div className={"cs-depli" + (clavier ? " ouvert" : "")}>
                    <div>
                      <Pave onChiffre={(c) => saisir((n) => ajouterChiffre(n, c))} onEfface={() => { neuf.current = false; saisir(retirerChiffre); }} />
                    </div>
                  </div>
                </ListeRabais>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
