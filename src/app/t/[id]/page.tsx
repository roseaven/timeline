import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { CHAMPS_EVENEMENT, CHAMPS_IMAGE, CHAMPS_TIMELINE, type Evenement, type ImageEvenement, type Timeline } from "@/lib/types";
import { BUCKET_IMAGES, DUREE_LIEN_SECONDES } from "@/lib/images";
import { Editeur, type Apparition, type Lien, type MaTimeline, type Parent, type SousTimeline } from "./editeur";

export default function PageTimeline({ params }: PageProps<"/t/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6">
      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </main>
  );
}

async function Contenu({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: timeline }, { data: evenements }, { data: liens }] = await Promise.all([
    supabase
      .from("timeline_timelines")
      .select(CHAMPS_TIMELINE)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("timeline_events")
      .select(CHAMPS_EVENEMENT)
      .eq("timeline_id", id),
    // Événements d'autres timelines reliés à celle-ci.
    supabase.from("timeline_event_links").select("id, event_id, position").eq("timeline_id", id),
  ]);

  if (!timeline) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-slate-300">Cette timeline n&apos;existe pas (ou plus).</p>
        <Link href="/" className="text-violet-300 underline">
          ← Retour à mes timelines
        </Link>
      </div>
    );
  }

  // Les événements reliés (rangés dans une autre timeline).
  const idsRelies = (liens ?? []).map((l) => l.event_id);
  const { data: relies } = idsRelies.length
    ? await supabase.from("timeline_events").select(CHAMPS_EVENEMENT).in("id", idsRelies).eq("owner_id", timeline.owner_id)
    : { data: [] as Evenement[] };
  const idsPropres = (evenements ?? []).map((e) => e.id);

  // Images des événements, avec un lien temporaire pour les afficher (stockage privé).
  const ids = [...idsPropres, ...(relies ?? []).map((e) => e.id)];
  const [
    { data: lignesImages },
    { data: session },
    { data: profil },
    { data: sous },
    { data: evParent },
    { data: apparitions },
  ] = await Promise.all([
    ids.length
      ? supabase.from("timeline_event_images").select(CHAMPS_IMAGE).in("event_id", ids).order("position")
      : Promise.resolve({ data: [] as Omit<ImageEvenement, "url">[] }),
    supabase.auth.getClaims(),
    supabase.from("timeline_profiles").select("user_id, display_name, life_timeline_id").eq("user_id", timeline.owner_id).maybeSingle(),
    // Sous-timelines qui partent des événements de cette timeline (du même auteur).
    ids.length
      ? supabase
          .from("timeline_timelines")
          .select("id, title, parent_event_id")
          .in("parent_event_id", ids)
          .eq("owner_id", timeline.owner_id)
          .order("created_at")
      : Promise.resolve({ data: [] as SousTimeline[] }),
    // Si c'est une sous-timeline : l'événement parent (et sa timeline).
    timeline.parent_event_id
      ? supabase.from("timeline_events").select("id, title, timeline_id").eq("id", timeline.parent_event_id).maybeSingle()
      : Promise.resolve({ data: null }),
    // Où mes événements apparaissent aussi (liens vers d'autres timelines).
    idsPropres.length
      ? supabase
          .from("timeline_event_links")
          .select("event_id, timeline_id")
          .in("event_id", idsPropres)
          .eq("owner_id", timeline.owner_id)
      : Promise.resolve({ data: [] as Apparition[] }),
  ]);

  // Titres des timelines citées (origine des événements reliés, « aussi dans »).
  const idsTitres = [
    ...new Set([...(relies ?? []).map((e) => e.timeline_id), ...(apparitions ?? []).map((a) => a.timeline_id)]),
  ];
  const { data: lignesTitres } = idsTitres.length
    ? await supabase.from("timeline_timelines").select("id, title").in("id", idsTitres)
    : { data: [] as { id: string; title: string }[] };
  const titres: Record<string, string> = Object.fromEntries((lignesTitres ?? []).map((t) => [t.id, t.title]));
  let parent: Parent | null = null;
  if (evParent) {
    const { data: tParent } = await supabase
      .from("timeline_timelines")
      .select("id, title")
      .eq("id", evParent.timeline_id)
      .maybeSingle();
    if (tParent) parent = { timelineId: tParent.id, timelineTitre: tParent.title, evenementTitre: evParent.title };
  }
  const moi = String(session?.claims?.sub ?? "");
  const lectureSeule = timeline.owner_id !== moi;
  // Mes timelines, pour « Relier à une autre timeline ».
  const { data: mesTimelines } = lectureSeule
    ? { data: [] as MaTimeline[] }
    : await supabase.from("timeline_timelines").select("id, title, kind").eq("owner_id", moi).order("title");
  let images: ImageEvenement[] = [];
  if (lignesImages?.length) {
    const { data: liens } = await supabase.storage
      .from(BUCKET_IMAGES)
      .createSignedUrls(lignesImages.map((i) => i.path), DUREE_LIEN_SECONDES);
    const urlDe = new Map((liens ?? []).map((l) => [l.path, l.signedUrl]));
    images = lignesImages.map((i) => ({ ...i, url: urlDe.get(i.path) ?? "" }));
  }

  return (
    <Editeur
      timelineInitiale={timeline as Timeline}
      evenementsInitiaux={(evenements ?? []) as Evenement[]}
      imagesInitiales={images}
      userId={moi}
      estMaVie={profil?.life_timeline_id === id}
      lectureSeule={lectureSeule}
      sousTimelines={(sous ?? []) as SousTimeline[]}
      liensInitiaux={(liens ?? []) as Lien[]}
      reliesInitiaux={(relies ?? []) as Evenement[]}
      apparitionsInitiales={(apparitions ?? []) as Apparition[]}
      titres={titres}
      mesTimelines={(mesTimelines ?? []) as MaTimeline[]}
      parent={parent}
      nomAuteur={lectureSeule ? (profil?.display_name ?? "Quelqu'un") : null}
    />
  );
}
