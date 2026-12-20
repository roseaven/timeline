import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createAdminClient, estAdmin } from "@/lib/supabase/admin";
import { FormulaireInvitation } from "./formulaire";

export const metadata: Metadata = { title: "Backoffice · Timeline" };

export default function Admin() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <Link href="/profil" className="text-sm text-slate-400">
        ← Profil
      </Link>
      <h1 className="text-xl font-semibold">🛠️ Backoffice</h1>
      <Suspense fallback={<p className="text-slate-400">Chargement…</p>}>
        <Contenu />
      </Suspense>
    </main>
  );
}

async function Contenu() {
  if (!(await estAdmin())) {
    return <p className="text-slate-300">Cette page est réservée à l&apos;administratrice.</p>;
  }
  const admin = createAdminClient();
  if (!admin) {
    return (
      <p className="rounded-xl bg-amber-500/15 px-4 py-3 text-sm text-amber-200">
        Il manque la clé secrète Supabase sur Vercel (variable <code>SUPABASE_SECRET_KEY</code>).
      </p>
    );
  }

  // Tous les comptes du projet Supabase (communs avec la Watchlist) + qui utilise Timeline.
  const [{ data: comptes }, { data: profils }, { data: admins }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 200 }),
    admin.from("timeline_profiles").select("user_id, display_name"),
    admin.from("timeline_admins").select("user_id"),
  ]);
  const nomDe = new Map((profils ?? []).map((p) => [p.user_id, p.display_name as string | null]));
  const estAdm = new Set((admins ?? []).map((a) => a.user_id));
  const utilisateurs = (comptes?.users ?? []).sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));

  return (
    <>
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <h2 className="font-semibold">Inviter quelqu&apos;un</h2>
        <FormulaireInvitation />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Comptes ({utilisateurs.length})</h2>
        <p className="text-xs text-slate-500">
          Les comptes sont communs avec la Watchlist. « Utilise Timeline » = a déjà ouvert son profil Timeline.
        </p>
        <ul className="flex flex-col gap-2">
          {utilisateurs.map((u) => {
            const utiliseTimeline = nomDe.has(u.id);
            const nom = nomDe.get(u.id);
            return (
              <li key={u.id} className="flex flex-col gap-0.5 rounded-xl bg-slate-900/70 px-4 py-3">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {nom || u.email}
                  {estAdm.has(u.id) && <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-xs text-violet-200">admin</span>}
                  {utiliseTimeline ? (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-200">utilise Timeline</span>
                  ) : (
                    <span className="rounded-full bg-slate-700/60 px-2 py-0.5 text-xs text-slate-300">pas encore</span>
                  )}
                </span>
                {nom && <span className="text-sm text-slate-400">{u.email}</span>}
                <span className="text-xs text-slate-500">
                  {u.last_sign_in_at
                    ? `Dernière connexion : ${new Date(u.last_sign_in_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}`
                    : "Jamais connecté·e (invitation en attente)"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
