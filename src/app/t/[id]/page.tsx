import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Evenement, Timeline } from "@/lib/types";
import { Editeur } from "./editeur";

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
      .select("id, title, description, kind, color, created_at, updated_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("timeline_events")
      .select("id, timeline_id, title, description, event_date, date_label, position, color, created_at")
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

  return <Editeur timelineInitiale={timeline as Timeline} evenementsInitiaux={(evenements ?? []) as Evenement[]} />;
}
