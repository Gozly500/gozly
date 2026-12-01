"use client";

// Retrouver une commande réservée (par nom ou téléphone) et la mettre dans le panier.
import { useState } from "react";
import { argent, calculer } from "./outils";
import { PRODUITS } from "./donnees";
import { Fenetre } from "./fenetre";
import { ClavierTexte } from "./paniers";

export function lignesDeCommande(commande) {
  return commande.articles.flatMap(([id, n], i) => {
    const p = PRODUITS.find((x) => x.id === id);
    if (!p) return []; // retiré du catalogue depuis la commande
    return { ...p, extras: undefined, cle: `${commande.id}-${i}-${Date.now()}`, qte: p.kg ? 1 : n, grammes: p.kg ? n : undefined };
  });
}

const sansAccents = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const chiffres = (s) => s.replace(/\D/g, "");

export function FenetreCommandes({ commandes, occupe, onImporter, onFermer }) {
  const [mode, setMode] = useState("nom"); // nom | tel
  const [texte, setTexte] = useState("");
  const [choisie, setChoisie] = useState(null); // à confirmer, quand un panier est déjà en cours

  if (choisie) {
    return (
      <Fenetre titre="Remplacer le panier ?" onFermer={() => setChoisie(null)}>
        <div className="cs-ecran"><strong>{choisie.nom}</strong></div>
        <div className="cs-actions">
          <button className="cs-secondaire" onClick={() => setChoisie(null)}>Annuler</button>
          <button className="cs-gros" onClick={() => onImporter(choisie)}>Remplacer</button>
        </div>
      </Fenetre>
    );
  }

  const trouvees = commandes.filter((c) => {
    if (!texte.trim()) return true;
    if (mode === "tel") return chiffres(c.tel).includes(chiffres(texte));
    return sansAccents(c.nom).includes(sansAccents(texte.trim()));
  });

  return (
    <Fenetre titre="Commandes" onFermer={onFermer} large="xl">
      <div className="cs-recherche-commandes">
        <div className="cs-liste-paniers">
          {trouvees.length === 0 && <div className="cs-ecran">Aucune commande</div>}
          {trouvees.map((c, i) => (
            <div key={c.id} className="cs-garde" style={{ "--n": i }}>
              <button className="cs-garde-choisir" onClick={() => (occupe ? setChoisie(c) : onImporter(c))}>
                <span>
                  {c.nom}
                  <small>{c.tel} · {c.pour}</small>
                </span>
                <strong>{argent(calculer(lignesDeCommande(c), null).total)}</strong>
              </button>
            </div>
          ))}
        </div>
        <div>
          <div className="cs-choix">
            <button className={mode === "nom" ? "actif" : ""} onClick={() => { setMode("nom"); setTexte(""); }}>Nom</button>
            <button className={mode === "tel" ? "actif" : ""} onClick={() => { setMode("tel"); setTexte(""); }}>Téléphone</button>
          </div>
          <ClavierTexte key={mode} type={mode === "tel" ? "entier" : "texte"} label={mode === "tel" ? "Téléphone" : "Nom"} value={texte} onChange={setTexte} onOk={() => {}} />
        </div>
      </div>
    </Fenetre>
  );
}
