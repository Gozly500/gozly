"use client";

// La petite barre du haut : la date et l'heure. L'année ne s'écrit qu'en janvier.
import { useEffect, useState } from "react";

function dateCourte(d) {
  const mois = d.toLocaleDateString("fr-CA", { month: "long" });
  return `${String(d.getDate()).padStart(2, "0")} ${mois}${d.getMonth() === 0 ? ` ${d.getFullYear()}` : ""}`;
}

export function BarreHaut() {
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(new Date()), 1000);
    return () => clearInterval(minuteur);
  }, []);

  return (
    <header className="cs-haut">
      <span>{dateCourte(maintenant)}</span>
      <strong>{maintenant.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}</strong>
    </header>
  );
}
