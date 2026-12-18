import type { Evenement, TypeTimeline } from "./types";

// Texte de date affiché sur un événement : la date libre si elle existe,
// sinon la date exacte en français.
export function dateAffichee(e: Pick<Evenement, "event_date" | "date_label">) {
  if (e.date_label?.trim()) return e.date_label.trim();
  if (!e.event_date) return null;
  const [a, m, j] = e.event_date.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j)).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Ordre d'affichage :
// - histoire vraie : par date (les événements sans date à la fin, dans l'ordre manuel) ;
// - fiction : ordre manuel uniquement.
export function trier(evenements: Evenement[], type: TypeTimeline) {
  return [...evenements].sort((a, b) => {
    if (type === "real") {
      if (a.event_date && b.event_date && a.event_date !== b.event_date) {
        return a.event_date < b.event_date ? -1 : 1;
      }
      if (a.event_date && !b.event_date) return -1;
      if (!a.event_date && b.event_date) return 1;
    }
    return a.position - b.position;
  });
}
