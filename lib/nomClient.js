// Prénom + nom de famille d'une commande. Sans nom de famille enregistré (commandes Wix, anciennes), le dernier mot en tient lieu.
export function separerNom(c) {
  const complet = String(c?.client_nom || "").trim().split(" ").filter(Boolean).join(" ");
  const famille = String(c?.client_famille || "").trim();
  if (famille && complet.endsWith(famille)) return { prenom: complet.slice(0, -famille.length).trim(), famille };
  const i = complet.lastIndexOf(" ");
  return i < 0 ? { prenom: complet, famille: "" } : { prenom: complet.slice(0, i), famille: complet.slice(i + 1) };
}

export const joindreNom = (prenom, famille) => [prenom, famille].map((x) => String(x || "").trim()).filter(Boolean).join(" ");

// tri : "ramassage" | "prenom" | "famille". Les commandes sans nom vont à la fin.
export function comparateurCommandes(tri, dateDe) {
  const parDate = (a, b) => new Date(dateDe(a)) - new Date(dateDe(b));
  if (tri === "ramassage") return parDate;
  const cle = (c) => {
    const { prenom, famille } = separerNom(c);
    return (tri === "prenom" ? prenom + " " + famille : famille ? famille + " " + prenom : prenom).trim();
  };
  return (a, b) => {
    const x = cle(a);
    const y = cle(b);
    if (!x || !y) return x ? -1 : y ? 1 : parDate(a, b);
    return x.localeCompare(y, "fr", { sensitivity: "base" }) || parDate(a, b);
  };
}
