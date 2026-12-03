import Loader from "@/components/Loader";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import VerificationCaisse from "@/components/VerificationCaisse";
import { getT } from "@/lib/i18n/siteServer";

export const metadata = { robots: { index: false } };

export default function VerificationCaissePage() {
  const { t } = getT();
  return (
    <div className="page page-default">
      <Loader />
      <Nav />
      <header className="inst-hero">
        <div className="wrap">
          <img className="inst-icone" src="/logiciels/caisse.png" alt="" width="96" height="96" style={{ borderRadius: "24px" }} />
          <h1>{t("caisseV.titre")}</h1>
        </div>
      </header>
      <section className="inst-corps">
        <div className="wrap">
          <VerificationCaisse />
        </div>
      </section>
      <Footer />
    </div>
  );
}
