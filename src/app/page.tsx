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
  const { vue, frise, type } = await searchParams;
  // Vue par défaut : Graphique, sur « Ma vie ». La liste est sur /?vue=liste.
  if (vue !== "liste") {
    const donnees = await chargerFrise();
    return <VueGraphique donnees={donnees} frise={frise === "inventees" || frise === "autres" ? frise : "vie"} />;
  }
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5">
      <OngletsVue vue="liste" />
      <BasculeType type={type === "inventees" ? "inventees" : "reelles"} />
      <Liste type={type === "inventees" ? "inventees" : "reelles"} />
    </div>
  );
}

type TimelineListe = Timeline & { timeline_events: { count: number }[] };

// Bascule « Timelines réelles » / « Inventées » de la vue Liste.
function BasculeType({ type }: { type: "reelles" | "inventees" }) {
  return (
    <div className="flex rounded-full bg-slate-900 p-1 text-sm" role="tablist" aria-label="Type de timelines">
      {(
        [
          ["reelles", "Timelines réelles", "/?vue=liste"],
          ["inventees", "Inventées", "/?vue=liste&type=inventees"],
        ] as const
      ).map(([k, nom, href]) => (
        <Link
          key={k}
          href={href}
          replace
          role="tab"
          aria-selected={type === k}
          className={`flex-1 rounded-full px-3 py-1.5 text-center ${type === k ? "bg-violet-500 font-semibold text-white" : "text-slate-400"}`}
        >
          {nom}
        </Link>
      ))}
    </div>
  );
}

async function Liste({ type }: { type: "reelles" | "inventees" }) {
  const supabase = await createClient();
  const moi = await monId(supabase);
  const [{ data, error }, { data: profil }] = await Promise.all([
    supabase
      .from("timeline_timelines")
      .select(`${CHAMPS_TIMELINE}, timeline_events!timeline_events_timeline_id_fkey(count)`)
      .eq("owner_id", moi)
      .order("title"),
    supabase.from("timeline_profiles").select("life_timeline_id").eq("user_id", moi).maybeSingle(),
  ]);

  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
        Impossible de charger tes timelines. Recharge la page dans un instant.
      </p>
    );
  }
  const timelines = (data ?? []) as TimelineListe[];

  if (type === "inventees") {
    const inventees = timelines.filter((t) => t.kind === "fiction");
    return (
      <Dossier icone="✨" titre="Histoires inventées" nb={inventees.length}>
        {inventees.length ? (
          inventees.map((t) => <Fiche key={t.id} t={t} />)
        ) : (
          <Vide texte="Aucune histoire inventée. Crée-en une avec le bouton « + »." />
        )}
      </Dossier>
    );
  }

  const reelles = timelines.filter((t) => t.kind === "real");
  const vie = reelles.find((t) => t.id === profil?.life_timeline_id) ?? null;
  const rattachees = vie ? reelles.filter((t) => t.id !== vie.id && t.attached_to_life) : [];
  const autres = reelles.filter((t) => t.id !== vie?.id && !rattachees.includes(t));

  return (
    <div className="flex flex-col gap-3">
      {vie ? (
        <Dossier icone="🌳" titre={vie.title} nb={rattachees.length} lien={`/t/${vie.id}`} note={vie.title.trim().toLowerCase() === "ma vie" ? undefined : "Ma vie"}>
          {rattachees.length ? (
            rattachees.map((t) => <Fiche key={t.id} t={t} />)
          ) : (
            <Vide texte="Aucune timeline rattachée pour l'instant." />
          )}
        </Dossier>
      ) : (
        <Link href="/profil" className="rounded-2xl border border-dashed border-slate-700 px-4 py-3 text-sm text-slate-400">
          🌳 Choisis ta timeline « Ma vie » dans ton profil →
        </Link>
      )}
      <Dossier icone="📁" titre="Autres" nb={autres.length}>
        {autres.length ? autres.map((t) => <Fiche key={t.id} t={t} />) : <Vide texte="Toutes tes histoires vraies sont rattachées à ta vie." />}
      </Dossier>
    </div>
  );
}

// Un dossier repliable (comme dans un explorateur de fichiers).
function Dossier({
  icone,
  titre,
  nb,
  lien,
  note,
  children,
}: {
  icone: string;
  titre: string;
  nb: number;
  lien?: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <details open className="group rounded-2xl bg-slate-900/50">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="w-4 text-slate-500 transition-transform group-open:rotate-90">
          ›
        </span>
        <span aria-hidden>{icone}</span>
        {lien ? (
          <Link href={lien} className="min-w-0 truncate font-semibold underline-offset-4 active:underline">
            {titre}
          </Link>
        ) : (
          <span className="min-w-0 truncate font-semibold">{titre}</span>
        )}
        {note && <span className="shrink-0 rounded-full bg-violet-500/20 px-2 py-0.5 text-xs text-violet-200">{note}</span>}
        <span className="ml-auto shrink-0 text-xs text-slate-500">{nb}</span>
      </summary>
      {/* Les enfants, avec un trait vertical comme dans un arbre */}
      <ul className="mb-3 ml-6 mr-3 flex flex-col gap-2 border-l border-slate-700 pl-3">{children}</ul>
    </details>
  );
}

function Fiche({ t }: { t: TimelineListe }) {
  const c = couleur(t.color);
  const nb = t.timeline_events[0]?.count ?? 0;
  return (
    <li>
      <Link href={`/t/${t.id}`} className={`flex items-center gap-3 rounded-xl border-l-4 ${c.bord} bg-slate-900 px-3 py-2.5 active:bg-slate-800`}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{t.title}</span>
          <span className="block text-xs text-slate-400">
            {nb} événement{nb > 1 ? "s" : ""}
            {t.shared && " · 👥 partagée"}
          </span>
        </span>
        <span aria-hidden className="text-slate-600">
          ›
        </span>
      </Link>
    </li>
  );
}

function Vide({ texte }: { texte: string }) {
  return <li className="py-1 text-sm text-slate-500">{texte}</li>;
}
