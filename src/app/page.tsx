import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { couleur } from "@/lib/couleurs";
import { CHAMPS_TIMELINE, type Timeline } from "@/lib/types";
import { NouvelleTimeline } from "./nouvelle";
import { seDeconnecter } from "./connexion/actions";

export default function Accueil() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">🕰️ Mes timelines</h1>
        <div className="flex items-center gap-4">
          <Link href="/profil" className="rounded-full border border-slate-700 px-3 py-1.5 text-sm active:bg-slate-800">
            👤 Ma vie
          </Link>
          <form action={seDeconnecter}>
            <button type="submit" className="text-sm text-slate-400 underline-offset-4 hover:underline">
              Déconnexion
            </button>
          </form>
        </div>
      </header>

      <NouvelleTimeline />

      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Liste />
      </Suspense>
    </main>
  );
}

async function Liste() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("timeline_timelines")
    .select(`${CHAMPS_TIMELINE}, timeline_events(count)`)
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
        Impossible de charger tes timelines. As-tu bien lancé le script SQL dans Supabase ?
      </p>
    );
  }

  const timelines = (data ?? []) as (Timeline & { timeline_events: { count: number }[] })[];

  if (timelines.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-400">
        Aucune timeline pour l&apos;instant.
        <br />
        Crée la première avec le bouton ci-dessus.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {timelines.map((t) => {
        const c = couleur(t.color);
        const nb = t.timeline_events[0]?.count ?? 0;
        return (
          <li key={t.id}>
            <Link
              href={`/t/${t.id}`}
              className={`flex flex-col gap-1 rounded-2xl border-l-4 ${c.bord} bg-slate-900/70 px-4 py-3 active:bg-slate-800`}
            >
              <span className="font-semibold">{t.title}</span>
              <span className="text-sm text-slate-400">
                {t.kind === "fiction" ? "Histoire inventée" : "Histoire vraie"} · {nb} événement{nb > 1 ? "s" : ""}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
