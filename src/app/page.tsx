import Link from "next/link";
import { Suspense } from "react";
import { createClient, monId } from "@/lib/supabase/server";
import { couleur } from "@/lib/couleurs";
import { chargerFrise } from "@/lib/donnees-frise";
import { CHAMPS_TIMELINE, type Timeline } from "@/lib/types";
import { OngletsVue } from "./onglets-vue";
import { VueGraphique } from "./vue-graphique";

export default function MaTimeline({ searchParams }: PageProps<"/">) {
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense fallback={<p className="px-4 py-6 text-slate-400">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenu({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { vue, frise } = await searchParams;
  // Vue par défaut : Graphique, sur « Ma vie ». La liste est sur /?vue=liste.
  if (vue !== "liste") {
    const donnees = await chargerFrise();
    return <VueGraphique donnees={donnees} frise={frise === "inventees" ? "inventees" : "vie"} />;
  }
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5">
      <OngletsVue vue="liste" />
      <Liste />
    </div>
  );
}

async function Liste() {
  const supabase = await createClient();
  const moi = await monId(supabase);
  const [{ data, error }, { data: profil }] = await Promise.all([
    supabase
      .from("timeline_timelines")
      .select(`${CHAMPS_TIMELINE}, timeline_events(count)`)
      .eq("owner_id", moi)
      .order("updated_at", { ascending: false }),
    supabase.from("timeline_profiles").select("life_timeline_id").eq("user_id", moi).maybeSingle(),
  ]);

  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
        Impossible de charger tes timelines. Recharge la page dans un instant.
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

  const sections = [
    { titre: "Histoires vraies", liste: timelines.filter((t) => t.kind === "real") },
    { titre: "Histoires inventées", liste: timelines.filter((t) => t.kind === "fiction") },
  ].filter((s) => s.liste.length > 0);

  return (
    <div className="flex flex-col gap-6">
      {sections.map((s) => (
        <section key={s.titre} className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">{s.titre}</h2>
          <ul className="flex flex-col gap-3">
            {s.liste.map((t) => {
              const c = couleur(t.color);
              const nb = t.timeline_events[0]?.count ?? 0;
              const maVie = t.id === profil?.life_timeline_id;
              return (
                <li key={t.id}>
                  <Link
                    href={`/t/${t.id}`}
                    className={`flex flex-col gap-1 rounded-2xl border-l-4 ${c.bord} bg-slate-900/70 px-4 py-3 active:bg-slate-800`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      {t.title}
                      {maVie && <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-xs text-violet-200">Ma vie</span>}
                      {!maVie && t.attached_to_life && <span className="text-xs text-slate-500">⑂ rattachée</span>}
                      {t.shared && <span className="text-xs text-slate-500">👥 partagée</span>}
                    </span>
                    <span className="text-sm text-slate-400">
                      {nb} événement{nb > 1 ? "s" : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
