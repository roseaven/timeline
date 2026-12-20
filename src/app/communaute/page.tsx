import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient, monId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Communauté · Timeline" };

export default function Communaute() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <h1 className="text-xl font-semibold">Communauté</h1>
      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Liste />
      </Suspense>
    </main>
  );
}

async function Liste() {
  const supabase = await createClient();
  const moi = await monId(supabase);
  // La base ne laisse voir que les noms choisis et les timelines partagées.
  const [{ data: profils }, { data: partagees }] = await Promise.all([
    supabase.from("timeline_profiles").select("user_id, display_name").not("display_name", "is", null).order("display_name"),
    supabase.from("timeline_timelines").select("owner_id").eq("shared", true),
  ]);
  const monProfil = (profils ?? []).find((p) => p.user_id === moi);
  const autres = (profils ?? []).filter((p) => p.user_id !== moi);
  const nbPartagees = (id: string) => (partagees ?? []).filter((t) => t.owner_id === id).length;

  return (
    <>
      <p className="rounded-xl bg-slate-900/70 px-4 py-3 text-sm text-slate-400">
        {monProfil ? (
          <>
            Les autres te voient sous le nom <span className="text-slate-200">{monProfil.display_name}</span>, avec
            seulement les timelines que tu as cochées « Partager avec la communauté » ({nbPartagees(moi)}).
          </>
        ) : (
          <>
            Tu n&apos;apparais pas encore ici : choisis ton nom dans{" "}
            <Link href="/profil" className="text-violet-300 underline">
              Profil
            </Link>
            .
          </>
        )}
      </p>

      {autres.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-400">
          Personne d&apos;autre pour l&apos;instant.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {autres.map((p) => {
            const nb = nbPartagees(p.user_id);
            return (
              <li key={p.user_id}>
                <Link href={`/communaute/${p.user_id}`} className="flex items-center gap-3 rounded-2xl bg-slate-900/70 px-4 py-3 active:bg-slate-800">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-violet-500/20 font-semibold text-violet-200">
                    {(p.display_name ?? "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.display_name}</span>
                    <span className="block text-sm text-slate-400">
                      {nb ? `${nb} timeline${nb > 1 ? "s" : ""} partagée${nb > 1 ? "s" : ""}` : "Aucune timeline partagée"}
                    </span>
                  </span>
                  <span aria-hidden className="text-slate-500">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
