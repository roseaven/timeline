import Link from "next/link";
import { BoutonRetour } from "@/components/bouton-retour";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { couleur } from "@/lib/couleurs";

export default function PageMembre({ params }: PageProps<"/communaute/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <BoutonRetour secours="/communaute">Retour</BoutonRetour>
      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </main>
  );
}

async function Contenu({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: profil }, { data: timelines }] = await Promise.all([
    supabase.from("timeline_profiles").select("display_name").eq("user_id", id).maybeSingle(),
    supabase
      .from("timeline_timelines")
      .select("id, title, description, kind, color, timeline_events!timeline_events_timeline_id_fkey(count)")
      .eq("owner_id", id)
      .eq("shared", true)
      .order("updated_at", { ascending: false }),
  ]);
  if (!profil) return <p className="text-slate-300">Cette personne n&apos;est pas (ou plus) dans la communauté.</p>;

  const liste = (timelines ?? []) as {
    id: string;
    title: string;
    description: string | null;
    kind: string;
    color: string;
    timeline_events: { count: number }[];
  }[];

  return (
    <>
      <header className="flex items-center gap-4">
        <span className="flex size-14 items-center justify-center rounded-full bg-violet-500/20 text-xl font-semibold text-violet-200">
          {(profil.display_name ?? "?").charAt(0).toUpperCase()}
        </span>
        <h1 className="text-2xl font-semibold">{profil.display_name}</h1>
      </header>
      {liste.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-400">
          Aucune timeline partagée pour l&apos;instant.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {liste.map((t) => {
            const nb = t.timeline_events[0]?.count ?? 0;
            return (
              <li key={t.id}>
                <Link href={`/t/${t.id}`} className={`flex flex-col gap-1 rounded-2xl border-l-4 ${couleur(t.color).bord} bg-slate-900/70 px-4 py-3 active:bg-slate-800`}>
                  <span className="font-semibold">{t.title}</span>
                  {t.description && <span className="line-clamp-2 text-sm text-slate-300">{t.description}</span>}
                  <span className="text-sm text-slate-400">
                    {t.kind === "fiction" ? "Histoire inventée" : "Histoire vraie"} · {nb} événement{nb > 1 ? "s" : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
