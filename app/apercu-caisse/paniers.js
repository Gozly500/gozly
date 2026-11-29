"use client";

// Mettre un panier de côté (avec un nom) et le reprendre plus tard.
import { useState } from "react";
import { Clavier } from "@/components/saisie/PanneauxSaisie";
import { IconCorbeille } from "@/components/icons/Pictogrammes";
import { argent, calculer } from "./outils";
import { Fenetre } from "./fenetre";

// Le clavier Gozly (celui des tablettes), affiché dans une fenêtre.
export function ClavierTexte({ label, value, onChange, onOk, type = "texte", longueur = 40 }) {
  return (
    <div className="sg-panneau sg-autonome cs-clavier-texte">
      <Clavier champ={{ id: label, type, label, placeholder: label, value, onChange, maxLength: longueur }} onFermer={onOk} />
    </div>
  );
}

// Modifier un texte des paramètres (il peut rester vide).
export function FenetreTexte({ titre, depart, onValider, onFermer }) {
  const [texte, setTexte] = useState(depart);
  const valider = () => onValider(texte.trim());
  return (
    <Fenetre titre={titre} onFermer={onFermer} large>
      <ClavierTexte label={titre} value={texte} onChange={setTexte} onOk={valider} longueur={60} />
      <button className="cs-gros" onClick={valider}>Enregistrer</button>
    </Fenetre>
  );
}

export function FenetreNom({ depart, onValider, onFermer }) {
  const [nom, setNom] = useState(depart);
  const valider = () => nom.trim() && onValider(nom.trim());
  return (
    <Fenetre titre="Enregistrer le panier" onFermer={onFermer} large>
      <ClavierTexte label="Nom du panier" value={nom} onChange={setNom} onOk={valider} />
      <button className="cs-gros" disabled={!nom.trim()} onClick={valider}>Enregistrer</button>
    </Fenetre>
  );
}

export function FenetrePaniers({ paniers, occupe, onReprendre, onSupprimer, onFermer }) {
  const [choisi, setChoisi] = useState(null); // à confirmer, quand un panier est déjà en cours
  const [aSupprimer, setASupprimer] = useState(null);

  if (choisi) {
    return (
      <Fenetre titre="Remplacer le panier ?" onFermer={() => setChoisi(null)}>
        <div className="cs-ecran">
          <strong>{choisi.nom}</strong>
        </div>
        <div className="cs-actions">
          <button className="cs-secondaire" onClick={() => setChoisi(null)}>Annuler</button>
          <button className="cs-gros" onClick={() => onReprendre(choisi)}>Remplacer</button>
        </div>
      </Fenetre>
    );
  }

  return (
    <Fenetre titre="Paniers" onFermer={onFermer} large>
      {paniers.length === 0 && <div className="cs-ecran">Aucun panier</div>}
      <div className="cs-liste-paniers">
        {paniers.map((p, i) => {
          const articles = p.lignes.reduce((n, l) => n + l.qte, 0);
          return (
            <div key={p.id} className="cs-garde" style={{ "--n": i }}>
              <button className="cs-garde-choisir" onClick={() => (occupe ? setChoisi(p) : onReprendre(p))}>
                <span>
                  {p.nom}
                  <small>{articles} article{articles > 1 ? "s" : ""} · {new Date(p.date).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}</small>
                </span>
                <strong>{argent(calculer(p.lignes, p.rabais).total)}</strong>
              </button>
              {aSupprimer === p.id ? (
                <button className="cs-danger" onClick={() => onSupprimer(p.id)}>Confirmer</button>
              ) : (
                <button className="cs-rond" aria-label={`Supprimer ${p.nom}`} onClick={() => setASupprimer(p.id)}><IconCorbeille className="gozly-icon" /></button>
              )}
            </div>
          );
        })}
      </div>
    </Fenetre>
  );
}
