import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { createClient, monId } from "@/lib/supabase/server";
import { estAdmin } from "@/lib/supabase/admin";
import { CHAMPS_TIMELINE, type Timeline } from "@/lib/types";
import { seDeconnecter } from "../connexion/actions";
import { choisirMaVie, enregistrerNom } from "./actions";

export const metadata: Metadata = { title: "Profil · Timeline" };

export default function PageProfil({ searchParams }: PageProps<"/profil">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6">
      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenu({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { erreur } = await searchParams;
  const supabase = await createClient();
  const moi = await monId(supabase);
  const [{ data: profil }, { data: timelines }, { data: session }] = await Promise.all([
    supabase.from("timeline_profiles").select("display_name, life_timeline_id").eq("user_id", moi).maybeSingle(),
    supabase.from("timeline_timelines").select(CHAMPS_TIMELINE).eq("owner_id", moi).eq("kind", "real").order("title"),
    supabase.auth.getClaims(),
  ]);
  const vraies = (timelines ?? []) as Timeline[];
  const admin = await estAdmin();
  const nom = profil?.display_name ?? "";
  const email = String(session?.claims?.email ?? "");

  return (
    <>
      <header className="flex items-center gap-4">
        <span className="flex size-16 items-center justify-center rounded-full bg-violet-500/20 text-2xl font-semibold text-violet-200">
          {(nom || email || "?").charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{nom || "Mon profil"}</h1>
          <p className="truncate text-sm text-slate-400">{email}</p>
        </div>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          Ça n&apos;a pas marché. Réessaie dans un instant.
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <form action={enregistrerNom} className="flex flex-col gap-2">
          <label htmlFor="nom" className="text-sm text-slate-300">
            Mon nom
          </label>
          <div className="flex gap-2">
            <input id="nom" name="nom" defaultValue={nom} maxLength={80} required placeholder="Ex. : Athena" className="champ flex-1" />
            <button type="submit" className="bouton-principal">
              OK
            </button>
          </div>
        </form>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <form action={choisirMaVie} className="flex flex-col gap-2">
          <label htmlFor="timeline" className="text-sm text-slate-300">
            Ma timeline « Ma vie » (la grande ligne de la vue Graphique)
          </label>
          <select id="timeline" name="timeline" defaultValue={profil?.life_timeline_id ?? "nouvelle"} className="champ">
            <option value="nouvelle">➕ Créer une nouvelle timeline « Ma vie »</option>
            {vraies.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <button type="submit" className="bouton-secondaire">
            Enregistrer
          </button>
        </form>
      </section>

      {admin && (
        <Link href="/admin" className="bouton-secondaire flex items-center justify-between">
          <span>🛠️ Backoffice : gérer les utilisateurs</span>
          <span aria-hidden>›</span>
        </Link>
      )}

      <form action={seDeconnecter}>
        <button type="submit" className="bouton-secondaire w-full text-red-300">
          Se déconnecter
        </button>
      </form>
    </>
  );
}
