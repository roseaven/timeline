// Les formes des données, telles qu'elles sont dans la base (tables timeline_).

export type TypeTimeline = "real" | "fiction";

// Précision d'une date : jour, mois, année ou siècle.
export type Precision = "day" | "month" | "year" | "century";

export type Timeline = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  kind: TypeTimeline;
  color: string;
  attached_to_life: boolean; // branche de « Ma vie »
  shared: boolean; // visible (en lecture seule) dans la Communauté
  fiction_position: number | null; // ordre sur la frise des histoires inventées (vide = date de création)
  parent_event_id: string | null; // sous-timeline : l'événement d'où elle part
  created_at: string;
  updated_at: string;
};

export const CHAMPS_TIMELINE =
  "id, owner_id, title, description, kind, color, attached_to_life, fiction_position, shared, parent_event_id, created_at, updated_at";

export type Evenement = {
  id: string;
  timeline_id: string;
  title: string;
  description: string | null;
  year: number | null; // négatif = avant J.-C. ; pour un siècle : sa première année
  month: number | null;
  day: number | null;
  date_precision: Precision | null;
  circa: boolean;
  date_label: string | null;
  position: number;
  color: string | null;
  created_at: string;
};

export const CHAMPS_EVENEMENT =
  "id, timeline_id, title, description, year, month, day, date_precision, circa, date_label, position, color, created_at";

// Une image d'un événement. `url` est un lien temporaire (le stockage est privé).
export type ImageEvenement = {
  id: string;
  event_id: string;
  path: string;
  position: number;
  url: string;
};

export const CHAMPS_IMAGE = "id, event_id, path, position";
