// Charge (côté serveur) tout ce qu'il faut pour la vue graphique de « Ma timeline ».
import "server-only";
import { createClient, monId } from "@/lib/supabase/server";
import { dateAffichee } from "@/lib/dates";
import { temps, type BrancheBrute } from "@/lib/vie";
import { CHAMPS_TIMELINE, type Evenement, type Timeline } from "@/lib/types";

export type PointVie = { id: string; title: string; t: number; date: string };
export type Inventee = { id: string; title: string; color: string; nbEvenements: number };

export type DonneesFrise = {
  vie: { id: string; title: string; color: string } | null;
  pointsVie: PointVie[];
  branchesVie: BrancheBrute[];
  sansDate: { id: string; title: string }[];
  autres: BrancheBrute[]; // histoires vraies NON rattachées à « Ma vie »
  inventees: Inventee[]; // dans l'ordre d'affichage
};

export async function chargerFrise(): Promise<DonneesFrise> {
  const supabase = await createClient();
  const moi = await monId(supabase);
  const [{ data: profil }, { data: lignes }] = await Promise.all([
    supabase.from("timeline_profiles").select("life_timeline_id").eq("user_id", moi).maybeSingle(),
    supabase.from("timeline_timelines").select(CHAMPS_TIMELINE).eq("owner_id", moi).order("created_at"),
  ]);
  const toutes = (lignes ?? []) as Timeline[];
  const vie = toutes.find((t) => t.id === profil?.life_timeline_id) ?? null;
  const branchesTl = vie ? toutes.filter((t) => t.attached_to_life && t.kind === "real" && t.id !== vie.id) : [];
  const autresTl = toutes.filter((t) => t.kind === "real" && t.id !== vie?.id && !branchesTl.includes(t));

  // Histoires inventées : ordre choisi, sinon date de création.
  const inventeesTl = toutes
    .filter((t) => t.kind === "fiction")
    .map((t, i) => ({ t, ordre: t.fiction_position ?? i + 1 }))
    .sort((a, b) => a.ordre - b.ordre)
    .map((x) => x.t);

  const ids = [...(vie ? [vie.id] : []), ...branchesTl.map((t) => t.id), ...autresTl.map((t) => t.id), ...inventeesTl.map((t) => t.id)];
  const { data: evs } = ids.length
    ? await supabase
        .from("timeline_events")
        .select("id, timeline_id, title, year, month, day, date_precision, circa, date_label")
        .in("timeline_id", ids)
    : { data: [] };
  const evenements = (evs ?? []) as Pick<
    Evenement,
    "id" | "timeline_id" | "title" | "year" | "month" | "day" | "date_precision" | "circa" | "date_label"
  >[];

  const pointsVie: PointVie[] = vie
    ? evenements
        .filter((e) => e.timeline_id === vie.id)
        .flatMap((e) => {
          const t = temps(e);
          return t === null ? [] : [{ id: e.id, title: e.title, t, date: dateAffichee(e) ?? "" }];
        })
    : [];

  const enBranche = (tl: Timeline): BrancheBrute => ({
    id: tl.id,
    title: tl.title,
    color: tl.color,
    points: evenements
      .filter((e) => e.timeline_id === tl.id)
      .map(temps)
      .filter((t): t is number => t !== null),
  });
  const branchesVie = branchesTl.map(enBranche);

  return {
    vie: vie ? { id: vie.id, title: vie.title, color: vie.color } : null,
    pointsVie,
    branchesVie,
    sansDate: branchesVie.filter((b) => b.points.length === 0).map((b) => ({ id: b.id, title: b.title })),
    autres: autresTl.map(enBranche),
    inventees: inventeesTl.map((t) => ({
      id: t.id,
      title: t.title,
      color: t.color,
      nbEvenements: evenements.filter((e) => e.timeline_id === t.id).length,
    })),
  };
}
