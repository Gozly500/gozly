"use client";

// Les rabais en liste : « Personnalisé », les rabais enregistrés (avec un nom), puis la case pour en ajouter un.
import { useState } from "react";
import { IconFlecheBas, IconPlus, IconX } from "@/components/icons/Pictogrammes";
import { Pave, ajouterChiffre, borner, nomRabais, retirerChiffre } from "./outils";
import { Fenetre } from "./fenetre";
import { ClavierTexte } from "./paniers";

export function Bascule({ type, onType }) {
  return (
    <div className="cs-bascule" data-droite={type === "$"}>
      {["%", "$"].map((t) => (
        <button key={t} className={type === t ? "actif" : ""} onClick={() => { if (t !== type) onType(t); }}>{t}</button>
      ))}
    </div>
  );
}

// valeur : le rabais appliqué (sans id = personnalisé). children : le pavé, quand il s'affiche sous le champ.
export function ListeRabais({ valeur, onChoisir, favoris, onFavoris, onNouveau, ouvert, onOuvrir, type, onType, actif, onActiver, children }) {
  const perso = valeur && !valeur.id ? valeur : null;
  const nombre = perso && perso.type === type ? perso.val : 0;

  return (
    <div className="cs-rabais-liste">
      <div className={"cs-rabais-perso" + (perso ? " choisi" : "")}>
        <button className="cs-rabais-rangee" onClick={onOuvrir}>
          <span>Personnalisé</span>
          {perso && <em>{nomRabais(perso)}</em>}
          <IconFlecheBas className={"gozly-icon cs-chevron" + (ouvert ? " ouvert" : "")} />
        </button>
        <div className={"cs-depli" + (ouvert ? " ouvert" : "")}>
          <div>
            <div className="cs-perso">
              <Bascule type={type} onType={onType} />
              <button className={"cs-champ" + (actif ? " actif" : "")} onClick={onActiver}>{nomRabais({ type, val: nombre })}</button>
            </div>
            {children}
          </div>
        </div>
      </div>
      {favoris.map((f) => (
        <div key={f.id} className={"cs-rabais-favori" + (valeur?.id === f.id ? " choisi" : "")}>
          <button className="cs-rabais-rangee" onClick={() => onChoisir(valeur?.id === f.id ? null : f)}>
            <span>{f.nom}</span>
            <em>{nomRabais(f)}</em>
          </button>
          <button className="cs-rabais-retirer" aria-label={`Retirer ${f.nom}`}
            onClick={() => { onFavoris(favoris.filter((x) => x.id !== f.id)); if (valeur?.id === f.id) onChoisir(null); }}>
            <IconX className="gozly-icon" />
          </button>
        </div>
      ))}
      {onNouveau && <button className="cs-rabais-ajouter" onClick={onNouveau}><IconPlus className="gozly-icon" /> Ajouter un rabais</button>}
    </div>
  );
}

export function FenetreRabais({ onAjouter, onFermer }) {
  const [nom, setNom] = useState("");
  const [type, setType] = useState("%");
  const [val, setVal] = useState(0);
  const [champ, setChamp] = useState("val"); // val | nom
  const valide = nom.trim() && val > 0;

  return (
    <Fenetre titre="Nouveau rabais" onFermer={onFermer} large={champ === "nom"}>
      <div className="cs-formulaire">
        <button className={"cs-champ" + (champ === "nom" ? " actif" : "")} onClick={() => setChamp("nom")}>
          {nom || <em>Nom du rabais</em>}
        </button>
        <div className="cs-perso">
          <Bascule type={type} onType={(t) => { setType(t); setVal(0); setChamp("val"); }} />
          <button className={"cs-champ" + (champ === "val" ? " actif" : "")} onClick={() => setChamp("val")}>{nomRabais({ type, val })}</button>
        </div>
        {champ === "nom" ? (
          <ClavierTexte key="nom" label="Nom du rabais" value={nom} onChange={setNom} onOk={() => setChamp("val")} />
        ) : (
          <div key="val" className="cs-apparait-bloc">
            <Pave onChiffre={(c) => setVal((n) => borner(ajouterChiffre(n, c), type))} onEfface={() => setVal(retirerChiffre)} />
          </div>
        )}
        <button className="cs-gros" disabled={!valide} onClick={() => onAjouter({ id: `r${Date.now()}`, nom: nom.trim(), type, val })}>Ajouter</button>
      </div>
    </Fenetre>
  );
}
