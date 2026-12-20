import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { dateAffichee } from "@/lib/dates";
import { temps, type BrancheBrute } from "@/lib/vie";
import { CHAMPS_TIMELINE, type Evenement, type Timeline } from "@/lib/types";
import { choisirMaVie, enregistrerNom } from "./actions";
import { FriseVie, type EvenementVie } from "./frise-vie";

export const metadata: Metadata = { title: "Ma vie · Timeline" };

export default function PageProfil({ searchParams }: PageProps<"/profil">) {
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense fallback={<p className="px-4 py-6 text-slate-400">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenu({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { erreur, nom: modifierNom } = await searchParams;
  const supabase = await createClient();
  const [{ data: profil }, { data: timelines }] = await Promise.all([
    supabase.from("timeline_profiles").select("display_name, life_timeline_id").maybeSingle(),
    supabase.from("timeline_timelines").select(CHAMPS_TIMELINE).order("title"),
  ]);
  const toutes = (timelines ?? []) as Timeline[];
  const vie = toutes.find((t) => t.id === profil?.life_timeline_id) ?? null;
  const nom = profil?.display_name ?? "";

  const enTete = (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pt-6">
      <Link href="/" className="text-sm text-slate-400">
        ← Mes timelines
      </Link>
      {erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          Ça n&apos;a pas marché. As-tu bien lancé le script SQL du profil dans Supabase ?
        </p>
      )}
      {!nom || modifierNom ? (
        <form action={enregistrerNom} className="flex flex-col gap-2">
          <label htmlFor="nom" className="text-sm text-slate-300">
            Ton nom (affiché en haut de ta page)
          </label>
          <div className="flex gap-2">
            <input id="nom" name="nom" defaultValue={nom} maxLength={80} required placeholder="Ex. : Athena" className="champ flex-1" />
            <button type="submit" className="bouton-principal">
              OK
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );

  // Pas encore de timeline « Ma vie » : on propose d'en créer une ou d'en choisir une.
  if (!vie) {
    const vraies = toutes.filter((t) => t.kind === "real");
    return (
      <>
        {enTete}
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
          {nom && <h1 className="text-3xl font-semibold">{nom}</h1>}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <p className="text-slate-300">
              Ta page « Ma vie » est une grande frise : ta timeline de vie au centre, et tes autres timelines qui
              en partent comme des branches, selon leur durée.
            </p>
            <form action={choisirMaVie} className="flex flex-col gap-3">
              <label htmlFor="timeline" className="text-sm text-slate-300">
                Quelle timeline raconte ta vie ?
              </label>
              <select id="timeline" name="timeline" defaultValue="nouvelle" className="champ">
                <option value="nouvelle">➕ Créer une nouvelle timeline « Ma vie »</option>
                {vraies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <button type="submit" className="bouton-principal">
                Valider
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }

  // Événements de ma vie + événements datés des branches.
  const branchesTimelines = toutes.filter((t) => t.attached_to_life && t.kind === "real" && t.id !== vie.id);
  const ids = [vie.id, ...branchesTimelines.map((t) => t.id)];
  const { data: lignes } = await supabase
    .from("timeline_events")
    .select("id, timeline_id, title, year, month, day, date_precision, circa, date_label")
    .in("timeline_id", ids);
  const evenements = (lignes ?? []) as Pick<
    Evenement,
    "id" | "timeline_id" | "title" | "year" | "month" | "day" | "date_precision" | "circa" | "date_label"
  >[];

  const evenementsVie: EvenementVie[] = evenements
    .filter((e) => e.timeline_id === vie.id)
    .flatMap((e) => {
      const t = temps(e);
      return t === null ? [] : [{ id: e.id, title: e.title, t, date: dateAffichee(e) ?? "" }];
    })
    .sort((a, b) => a.t - b.t);

  const branches: BrancheBrute[] = branchesTimelines.map((tl) => ({
    id: tl.id,
    title: tl.title,
    color: tl.color,
    points: evenements
      .filter((e) => e.timeline_id === tl.id)
      .map(temps)
      .filter((t): t is number => t !== null),
  }));
  const sansDate = branches.filter((b) => b.points.length === 0).map((b) => ({ id: b.id, title: b.title }));

  return (
    <>
      {enTete}
      <FriseVie
        nom={nom}
        vie={{ id: vie.id, title: vie.title, color: vie.color }}
        evenements={evenementsVie}
        branches={branches}
        sansDate={sansDate}
      />
    </>
  );
}
