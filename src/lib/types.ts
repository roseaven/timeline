// Les formes des données, telles qu'elles sont dans la base (tables timeline_).

export type TypeTimeline = "real" | "fiction";

export type Timeline = {
  id: string;
  title: string;
  description: string | null;
  kind: TypeTimeline;
  color: string;
  created_at: string;
  updated_at: string;
};

export type Evenement = {
  id: string;
  timeline_id: string;
  title: string;
  description: string | null;
  event_date: string | null; // AAAA-MM-JJ
  date_label: string | null;
  position: number;
  color: string | null;
  created_at: string;
};
