"use client";

// Paramètres de la caisse : les cases de l'accueil et les appareils Bluetooth.
import { useState } from "react";
import { IconCrochet, IconImprimante, IconCarte, IconLoupe, IconPlus } from "@/components/icons/Pictogrammes";
import { argent } from "./outils";
import { FenetreArgent } from "./rapport";
import { CATEGORIES, ENTREPRISES, IMPRIMANTES, LECTEURS, PRODUITS, SCANNERS, TAILLES, COULEURS } from "./donnees";
import { Tuile, lireCase, pourAccueil } from "./accueil";
import { Maquette } from "./maquette";
import { SelecteurPage } from "./selecteur";
import { Fenetre } from "./fenetre";
import { CHAMPS_COMMERCE, Recu } from "./recu";
import { FenetreTexte } from "./paniers";
import { ChoixLogo } from "./logo";

// La vente fictive qui sert à montrer le reçu.
const EXEMPLE = {
  numero: 1, date: new Date().toISOString(), lignes: [{ cle: "x", nom: "Huile d'olive 750 ml", prix: 2199, qte: 1 }],
  rabais: 0, sousTotal: 2199, tps: 0, tvq: 0, comptant: 2200, recu: 4000,
};

const SORTES = [["produit", "Produits"], ["categorie", "Catégories"], ["rabais", "Rabais"]];

function ChoixCase({ item, favoris, onChoisir, onNouveauRabais, onFermer }) {
  const [sorte, setSorte] = useState(item?.type || "produit");
  const liste = { produit: PRODUITS, categorie: CATEGORIES, rabais: favoris }[sorte];

  return (
    <Fenetre titre="Case" onFermer={onFermer} large>
      <div className="cs-onglets" style={{ "--i": SORTES.findIndex(([s]) => s === sorte), "--nb": 3 }}>
        {SORTES.map(([s, nom]) => <button key={s} className={sorte === s ? "actif" : ""} onClick={() => setSorte(s)}>{nom}</button>)}
      </div>
      <div key={sorte} className="cs-choix-liste">
        {liste.map((x) => {
          const c = pourAccueil(lireCase({ type: sorte, id: x.id }, favoris));
          return <Tuile key={x.id} rang={0} contenu={c} actif={item?.type === sorte && item.id === x.id} onClick={() => onChoisir({ type: sorte, id: x.id })} />;
        })}
        {sorte === "rabais" && (
          <button className="cs-rabais-ajouter" onClick={onNouveauRabais}><IconPlus className="gozly-icon" /> Ajouter un rabais</button>
        )}
      </div>
      {item && <button className="cs-secondaire pleine retirer" onClick={() => onChoisir(null)}>Vider la case</button>}
    </Fenetre>
  );
}

function ListeAppareils({ titre, Icone, appareils, choisi, onChoisir }) {
  return (
    <div className="cs-appareils">
      <h2>{titre}</h2>
      {appareils.map((a) => (
        <button key={a.id} className={"cs-appareil" + (choisi === a.id ? " choisi" : "")} onClick={() => onChoisir(choisi === a.id ? null : a.id)}>
          <Icone className="gozly-icon" />
          <span>{a.nom}</span>
          {choisi === a.id && <IconCrochet className="gozly-icon cs-coche" />}
        </button>
      ))}
    </div>
  );
}

// Un seul choix possible, toujours un de coché.
function ListeChoisir({ titre, choix, choisi, onChoisir }) {
  return (
    <div className="cs-appareils">
      <h2>{titre}</h2>
      {choix.map((c) => (
        <button key={c.id} className={"cs-appareil" + (choisi === c.id ? " choisi" : "")} aria-pressed={choisi === c.id} onClick={() => onChoisir(c.id)}>
          <span>{c.nom}</span>
          {choisi === c.id && <IconCrochet className="gozly-icon cs-coche" />}
        </button>
      ))}
    </div>
  );
}

const ONGLETS = [["perso", "Personnalisation"], ["caisse", "Caisse"], ["recu", "Reçu"], ["gestion", "Gestion"], ["appareils", "Appareils"], ["entreprise", "Entreprise"]];

const THEMES = [["sombre", "Sombre"], ["clair", "Clair"]];

export function Parametres({ onDeconnecter, etablissement, onEtablissement, accent, onAccent, theme, onTheme, taille, onTaille, commerce, onCommerce, fond, onFond, gestion, onGestion, cases, onCases, favoris, onNouveauRabais, appareils, onAppareils }) {
  const [onglet, setOnglet] = useState("perso");
  const [edition, setEdition] = useState(null); // le numéro de la case à remplir
  const [saisieFond, setSaisieFond] = useState(false);
  const [champ, setChamp] = useState(null); // le texte du reçu en cours de saisie
  const [aDeconnecter, setADeconnecter] = useState(false);
  const entreprise = ENTREPRISES.find((e) => e.id === etablissement.entreprise) || ENTREPRISES[0];

  return (
    <section className="cs-parametres">
      <div className="cs-parametres-tete">
        <h1>Paramètres</h1>
        <SelecteurPage options={ONGLETS} valeur={onglet} onChoisir={(o) => { setOnglet(o); setADeconnecter(false); }} />
      </div>
      {onglet === "perso" ? (
        <div key="perso" className="cs-editeur">
          <h2>Apparence</h2>
          <div className="cs-onglets cs-tailles" style={{ "--i": theme === "clair" ? 1 : 0, "--nb": THEMES.length }}>
            {THEMES.map(([t, nom]) => <button key={t} className={theme === t ? "actif" : ""} onClick={() => onTheme(t)}>{nom}</button>)}
          </div>
          <h2>Couleur</h2>
          <div className="cs-couleurs">
            {COULEURS.map(([cle, nom, pastille]) => (
              <button key={cle} className={accent === cle ? "actif" : ""} aria-pressed={accent === cle} style={{ "--p": pastille }} onClick={() => onAccent(cle)}>
                <i>{accent === cle && <IconCrochet className="gozly-icon" />}</i>
                {nom}
              </button>
            ))}
          </div>
          <h2>Grosseur des cases</h2>
          <div className="cs-onglets cs-tailles" style={{ "--i": TAILLES.findIndex(([t]) => t === taille), "--nb": TAILLES.length }}>
            {TAILLES.map(([t, nom]) => <button key={t} className={taille === t ? "actif" : ""} onClick={() => onTaille(t)}>{nom}</button>)}
          </div>
          <h2>Accueil</h2>
          <Maquette cases={cases} favoris={favoris} onCases={onCases} onRemplir={setEdition} />
        </div>
      ) : onglet === "caisse" ? (
        <div key="caisse" className="cs-editeur">
          <button className="cs-appareil" onClick={() => setSaisieFond(true)}>
            <span>Fond de caisse par défaut</span>
            <strong>{argent(fond)}</strong>
          </button>
          <button className="cs-appareil" role="switch" aria-checked={!!gestion.cadeaux} onClick={() => onGestion({ ...gestion, cadeaux: !gestion.cadeaux })}>
            <span>Cartes-cadeaux</span>
            <i className={"cs-interrupteur" + (gestion.cadeaux ? " actif" : "")} />
          </button>
        </div>
      ) : onglet === "recu" ? (
        <div key="recu" className="cs-editeur cs-reglage-recu">
          <div className="cs-appareils">
            <ChoixLogo logo={commerce.logo} onLogo={(logo) => onCommerce({ ...commerce, logo })} />
            {CHAMPS_COMMERCE.map(([cle, nom]) => (
              <button key={cle} className="cs-appareil texte" onClick={() => setChamp([cle, nom])}>
                <span><small>{nom}</small>{commerce[cle] || "—"}</span>
              </button>
            ))}
          </div>
          <Recu apercu vente={EXEMPLE} commerce={commerce} />
        </div>
      ) : onglet === "gestion" ? (
        <div key="gestion" className="cs-editeur">
          <button className="cs-appareil" role="switch" aria-checked={!!gestion.auth} onClick={() => onGestion({ ...gestion, auth: !gestion.auth })}>
            <span>Authentification des employés</span>
            <i className={"cs-interrupteur" + (gestion.auth ? " actif" : "")} />
          </button>
        </div>
      ) : onglet === "entreprise" ? (
        <div key="entreprise" className="cs-editeur">
          <ListeChoisir titre="Entreprise" choix={ENTREPRISES} choisi={entreprise.id}
            onChoisir={(id) => { if (id !== entreprise.id) onEtablissement({ entreprise: id, succursale: ENTREPRISES.find((e) => e.id === id).succursales[0].id }); }} />
          <ListeChoisir key={entreprise.id} titre="Département" choix={entreprise.succursales} choisi={etablissement.succursale}
            onChoisir={(succursale) => onEtablissement({ entreprise: entreprise.id, succursale })} />
          <button className="cs-deconnexion" onClick={() => (aDeconnecter ? onDeconnecter() : setADeconnecter(true))}>
            {aDeconnecter ? "Confirmer la déconnexion" : "Se déconnecter"}
          </button>
        </div>
      ) : (
        <div key="appareils" className="cs-editeur">
          <ListeAppareils titre="Imprimante" Icone={IconImprimante} appareils={IMPRIMANTES} choisi={appareils.imprimante}
            onChoisir={(id) => onAppareils({ ...appareils, imprimante: id })} />
          <ListeAppareils titre="Lecteur de code-barres" Icone={IconLoupe} appareils={SCANNERS} choisi={appareils.scanner}
            onChoisir={(id) => onAppareils({ ...appareils, scanner: id })} />
          <ListeAppareils titre="Lecteur de carte" Icone={IconCarte} appareils={LECTEURS} choisi={appareils.lecteur}
            onChoisir={(id) => onAppareils({ ...appareils, lecteur: id })} />
        </div>
      )}
      {champ && (
        <FenetreTexte titre={champ[1]} depart={commerce[champ[0]]} onFermer={() => setChamp(null)}
          onValider={(texte) => { onCommerce({ ...commerce, [champ[0]]: texte }); setChamp(null); }} />
      )}
      {saisieFond && (
        <FenetreArgent titre="Fond de caisse par défaut" depart={fond} onFermer={() => setSaisieFond(false)}
          onValider={(v) => { onFond(v); setSaisieFond(false); }} />
      )}
      {edition !== null && (
        <ChoixCase item={lireCase(cases[edition], favoris) ? cases[edition] : null} favoris={favoris} onNouveauRabais={onNouveauRabais} onFermer={() => setEdition(null)}
          onChoisir={(item) => { onCases(cases.map((c, i) => (i === edition ? item : c))); setEdition(null); }} />
      )}
    </section>
  );
}
