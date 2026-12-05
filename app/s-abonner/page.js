import Link from "next/link";
import Loader from "@/components/Loader";
import Nav from "@/components/Nav";
import BoutonForfait from "@/components/BoutonForfait";
import Footer from "@/components/Footer";
import TiltCard from "@/components/TiltCard";
import { IconCrochet } from "@/components/icons/Pictogrammes";
import { getT } from "@/lib/i18n/siteServer";

export function generateMetadata() {
  return { title: getT().t("abonner.meta") };
}

export default function SubscribePage() {
  const { t } = getT();
  const sansMois = (cle) => t(cle).replace(/^(ou|or) /, "");
  // [ligne, valeurs Opale / Onyx / Crystal] : true = inclus, false = non inclus.
  const lignes = [
    ["mensuel", [t("plan.opale.prix"), t("plan.onyx.prix"), t("plan.crystal.prix")]],
    ["annuel", [sansMois("plan.annuel.opale"), sansMois("plan.annuel.onyx"), sansMois("plan.annuel.crystal")]],
    ["modules", ["3", "5", t("abonner.compare.illimite")]],
    ["entreprises", ["1", "3", "5"]],
    ["employes", ["15", "30", t("abonner.compare.illimite")]],
    ["support", [t("abonner.compare.standard"), t("abonner.compare.prioritaire"), t("abonner.compare.prioritaire")]],
    ["maj", [t("abonner.compare.essentielles"), t("abonner.compare.avancees"), t("abonner.compare.avancees")]],
    ["developpeur", [false, true, true]],
    ["pdv", [false, false, true]],
    ["surmesure", [false, false, true]],
  ];
  return (
    <div className="page page-default">
      <Loader />
      <Nav />

      <header className="page-hero">
        <div className="wrap">
          <h1>{t("abonner.titre")}</h1>
          <p>{t("abonner.sous")}</p>
        </div>
      </header>

      <section id="pricing">
        <div className="wrap">
          <div className="pricing">
            <TiltCard reveal className="price-card tilt-card">
              <div className="price-head">
                <div className="price-icon pi-1"></div>
                <h3>Opale</h3>
              </div>
              <div className="price">
                {t("plan.opale.prix")}<span>{t("plan.mois")}</span>
              </div>
              <p className="price-annuel">{t("plan.annuel.opale")}</p>
              <ul>
                <li>{t("plan.opale.l1")}</li>
                <li>{t("plan.opale.l2")}</li>
                <li>{t("plan.opale.emp")}</li>
                <li>{t("plan.opale.l3")}</li>
                <li>{t("plan.opale.l4")}</li>
              </ul>
              <BoutonForfait forfait="opale" nom="Opale" className="price-btn">
                {t("plan.choisir")}
              </BoutonForfait>
            </TiltCard>
            <TiltCard reveal delay={120} className="price-card featured tilt-card">
              <div className="price-head">
                <div className="price-icon pi-2"></div>
                <h3>Onyx</h3>
              </div>
              <div className="price">
                {t("plan.onyx.prix")}<span>{t("plan.mois")}</span>
              </div>
              <p className="price-annuel">{t("plan.annuel.onyx")}</p>
              <ul>
                <li>{t("plan.onyx.l1")}</li>
                <li>{t("plan.onyx.l2")}</li>
                <li>{t("plan.onyx.emp")}</li>
                <li>{t("plan.onyx.l3")}</li>
                <li>{t("plan.onyx.l4")}</li>
              </ul>
              <BoutonForfait forfait="onyx" nom="Onyx" className="price-btn">
                {t("plan.choisir")}
              </BoutonForfait>
            </TiltCard>
            <TiltCard reveal delay={240} className="price-card tilt-card">
              <div className="price-head">
                <div className="price-icon pi-3"></div>
                <h3>Crystal</h3>
              </div>
              <div className="price">
                {t("plan.crystal.prix")}<span>{t("plan.mois")}</span>
              </div>
              <p className="price-annuel">{t("plan.annuel.crystal")}</p>
              <ul>
                <li>{t("plan.crystal.l1")}</li>
                <li>{t("plan.crystal.l2")}</li>
                <li>{t("plan.crystal.emp")}</li>
                <li>{t("plan.crystal.l3")}</li>
                <li>{t("plan.crystal.l4")}</li>
                <li>{t("plan.crystal.l5")}</li>
              </ul>
              <BoutonForfait forfait="crystal" nom="Crystal" className="price-btn">
                {t("plan.choisir")}
              </BoutonForfait>
            </TiltCard>
          </div>
        </div>
      </section>

      <section id="comparatif">
        <div className="wrap">
          <div className="sec-head rv">
            <h2>{t("abonner.compare.titre")}</h2>
          </div>
          <div className="compare-boite rv">
            <table className="compare">
              <thead>
                <tr>
                  <th aria-hidden="true"></th>
                  <th scope="col">Opale</th>
                  <th scope="col" className="vedette">Onyx</th>
                  <th scope="col">Crystal</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map(([cle, valeurs]) => (
                  <tr key={cle}>
                    <th scope="row">{t(`abonner.compare.${cle}`)}</th>
                    {valeurs.map((v, i) => (
                      <td key={i} className={i === 1 ? "vedette" : undefined}>
                        {v === true ? <IconCrochet className="gozly-icon compare-oui" aria-label={t("abonner.compare.oui")} /> : v === false ? <span className="compare-non" aria-label={t("abonner.compare.non")}>—</span> : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td></td>
                  {[["opale", "Opale"], ["onyx", "Onyx"], ["crystal", "Crystal"]].map(([id, nom]) => (
                    <td key={id} className={id === "onyx" ? "vedette" : undefined}>
                      <BoutonForfait forfait={id} nom={nom} className="price-btn">
                        {t("plan.choisir")}
                      </BoutonForfait>
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
