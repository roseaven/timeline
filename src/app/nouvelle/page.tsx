import type { Metadata } from "next";
import { Suspense } from "react";
import { BoutonRetour } from "@/components/bouton-retour";
import { createClient, monId } from "@/lib/supabase/server";
import { dateAffichee, trier } from "@/lib/dates";
import { CHAMPS_EVENEMENT, type Evenement, type TypeTimeline } from "@/lib/types";
import { NouvelleTimeline, type GroupeParents } from "./formulaire";

export const metadata: Metadata = { title: "Nouvelle timeline · Timeline" };

export default function PageNouvelle({ searchParams }: PageProps<"/nouvelle">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <BoutonRetour secours="/">Retour</BoutonRetour>
      <h1 className="text-xl font-semibold">Nouvelle timeline</h1>
      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Charge mes timelines et leurs événements, pour pouvoir choisir un événement parent.
async function Formulaire({ searchParams }: { searchParams: PageProps<"/nouvelle">["searchParams"] }) {
  const { parent } = await searchParams;
  const supabase = await createClient();
  const moi = await monId(supabase);
  const [{ data: timelines }, { data: evenements }] = await Promise.all([
    supabase.from("timeline_timelines").select("id, title, kind").eq("owner_id", moi).order("title"),
    supabase.from("timeline_events").select(CHAMPS_EVENEMENT).eq("owner_id", moi),
  ]);

  const groupes: GroupeParents[] = (timelines ?? [])
    .map((t) => ({
      titre: t.title as string,
      evenements: trier(
        ((evenements ?? []) as Evenement[]).filter((e) => e.timeline_id === t.id),
        t.kind as TypeTimeline,
      ).map((e) => {
        const date = dateAffichee(e);
        return { id: e.id, libelle: date ? `${date} · ${e.title}` : e.title };
      }),
    }))
    .filter((g) => g.evenements.length > 0);

  const parentDemande = typeof parent === "string" ? parent : "";
  const parentParDefaut = groupes.some((g) => g.evenements.some((e) => e.id === parentDemande)) ? parentDemande : "";

  return <NouvelleTimeline ouvertParDefaut groupesParents={groupes} parentParDefaut={parentParDefaut} />;
}
