import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { CHAMPS_EVENEMENT, CHAMPS_IMAGE, CHAMPS_TIMELINE, type Evenement, type ImageEvenement, type Timeline } from "@/lib/types";
import { BUCKET_IMAGES, DUREE_LIEN_SECONDES } from "@/lib/images";
import { Editeur, type Parent, type SousTimeline } from "./editeur";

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
  const [{ data: timeline }, { data: evenements }] = await Promise.all([
    supabase
      .from("timeline_timelines")
      .select(CHAMPS_TIMELINE)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("timeline_events")
      .select(CHAMPS_EVENEMENT)
      .eq("timeline_id", id),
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

  // Images des événements, avec un lien temporaire pour les afficher (stockage privé).
  const ids = (evenements ?? []).map((e) => e.id);
  const [{ data: lignesImages }, { data: session }, { data: profil }, { data: sous }, { data: evParent }] = await Promise.all([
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
  ]);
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
      parent={parent}
      nomAuteur={lectureSeule ? (profil?.display_name ?? "Quelqu'un") : null}
    />
  );
}
