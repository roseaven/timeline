import type { Evenement, Precision, TypeTimeline } from "./types";

export const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

type DateEvenement = Pick<Evenement, "year" | "month" | "day" | "date_precision" | "circa" | "date_label">;

// Chiffres romains, pour les siècles (XVe siècle).
export function romain(n: number) {
  const table: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let reste = n;
  let texte = "";
  for (const [valeur, lettres] of table) {
    while (reste >= valeur) {
      texte += lettres;
      reste -= valeur;
    }
  }
  return texte;
}

// Un siècle est enregistré par sa première année :
// XVe siècle → 1401 ; Ve siècle av. J.-C. → -500.
export function anneeDuSiecle(siecle: number, avantJC: boolean) {
  return avantJC ? -siecle * 100 : (siecle - 1) * 100 + 1;
}

export function siecleDeLAnnee(annee: number) {
  return annee > 0 ? Math.floor((annee - 1) / 100) + 1 : Math.ceil(-annee / 100);
}

// Texte de la date seule (sans le libellé libre).
export function texteDate(e: Omit<DateEvenement, "date_label">) {
  if (e.year === null || !e.date_precision) return null;
  const avantJC = e.year < 0;
  const annee = Math.abs(e.year);
  let texte: string;
  switch (e.date_precision) {
    case "century": {
      const s = siecleDeLAnnee(e.year);
      texte = `${romain(s)}${s === 1 ? "er" : "e"} siècle`;
      break;
    }
    case "year":
      texte = String(annee);
      break;
    case "month":
      texte = `${MOIS[(e.month ?? 1) - 1]} ${annee}`;
      break;
    case "day":
      texte = `${e.day === 1 ? "1er" : e.day} ${MOIS[(e.month ?? 1) - 1]} ${annee}`;
      break;
  }
  if (avantJC) texte += " av. J.-C.";
  if (e.circa) texte = `vers ${e.date_precision === "century" ? "le " : ""}${texte}`;
  return texte;
}

// Texte affiché sur un événement : le libellé libre s'il existe, sinon la date.
export function dateAffichee(e: DateEvenement) {
  if (e.date_label?.trim()) return e.date_label.trim();
  return texteDate(e);
}

// Ordre d'affichage :
// - histoire vraie : par date (année, puis mois, puis jour ; une date moins
//   précise passe avant les dates plus précises de la même période ;
//   les événements sans date à la fin, dans l'ordre manuel) ;
// - fiction : ordre manuel uniquement.
export function trier<T extends Evenement>(evenements: T[], type: TypeTimeline): T[] {
  return [...evenements].sort((a, b) => {
    if (type === "real") {
      if (a.year !== null && b.year === null) return -1;
      if (a.year === null && b.year !== null) return 1;
      if (a.year !== null && b.year !== null) {
        const ecart =
          a.year - b.year || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0);
        if (ecart !== 0) return ecart;
      }
    }
    return a.position - b.position;
  });
}

// ---------------------------------------------------------------------
// Formulaire : passage entre les champs saisis et les colonnes de la base
// ---------------------------------------------------------------------
export type SaisieDate = {
  precision: Precision | "none";
  jour: string;
  mois: string; // "1" à "12"
  annee: string; // toujours positive à la saisie
  siecle: string;
  avantJC: boolean;
  circa: boolean;
};

export function versSaisie(e: Evenement | null): SaisieDate {
  const vide: SaisieDate = { precision: "none", jour: "", mois: "", annee: "", siecle: "", avantJC: false, circa: false };
  if (!e || e.year === null || !e.date_precision) return vide;
  return {
    precision: e.date_precision,
    jour: e.day ? String(e.day) : "",
    mois: e.month ? String(e.month) : "",
    annee: e.date_precision === "century" ? "" : String(Math.abs(e.year)),
    siecle: e.date_precision === "century" ? String(siecleDeLAnnee(e.year)) : "",
    avantJC: e.year < 0,
    circa: e.circa,
  };
}

export type ColonnesDate = Pick<Evenement, "year" | "month" | "day" | "date_precision" | "circa">;

// Renvoie les colonnes à enregistrer, ou un message d'erreur si la saisie est incomplète.
export function depuisSaisie(s: SaisieDate): ColonnesDate | { erreur: string } {
  if (s.precision === "none") {
    return { year: null, month: null, day: null, date_precision: null, circa: false };
  }
  const signe = s.avantJC ? -1 : 1;
  if (s.precision === "century") {
    const siecle = Number(s.siecle);
    if (!Number.isInteger(siecle) || siecle < 1 || siecle > 100) return { erreur: "Indique le numéro du siècle (ex. : 15)." };
    return { year: anneeDuSiecle(siecle, s.avantJC), month: null, day: null, date_precision: "century", circa: s.circa };
  }
  const annee = Number(s.annee);
  if (!Number.isInteger(annee) || annee < 1 || annee > 100000) return { erreur: "Indique une année valide (ex. : 1969)." };
  if (s.precision === "year") {
    return { year: signe * annee, month: null, day: null, date_precision: "year", circa: s.circa };
  }
  const mois = Number(s.mois);
  if (!Number.isInteger(mois) || mois < 1 || mois > 12) return { erreur: "Choisis le mois." };
  if (s.precision === "month") {
    return { year: signe * annee, month: mois, day: null, date_precision: "month", circa: s.circa };
  }
  const jour = Number(s.jour);
  const max = new Date(Date.UTC(2000, mois, 0)).getUTCDate(); // 29 en février (années bissextiles possibles)
  if (!Number.isInteger(jour) || jour < 1 || jour > max) return { erreur: "Indique un jour valide pour ce mois." };
  return { year: signe * annee, month: mois, day: jour, date_precision: "day", circa: s.circa };
}
