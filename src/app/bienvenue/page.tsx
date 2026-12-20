"use client";

import { useActionState } from "react";
import { terminerInscription, type EtatBienvenue } from "./actions";

const etatInitial: EtatBienvenue = {};

export default function Bienvenue() {
  const [etat, action, enCours] = useActionState(terminerInscription, etatInitial);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="text-5xl" aria-hidden>
          🕰️
        </span>
        <h1 className="text-2xl font-semibold">Bienvenue sur Timeline</h1>
        <p className="text-sm text-slate-400">Choisis ton nom et ton mot de passe pour terminer.</p>
      </div>
      <form action={action} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Ton nom (visible dans la Communauté)</span>
          <input name="nom" required maxLength={80} autoComplete="name" className="champ" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Mot de passe (8 caractères minimum)</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className="champ" />
        </label>
        {etat.erreur && (
          <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
            {etat.erreur}
          </p>
        )}
        <button type="submit" disabled={enCours} className="bouton-principal">
          {enCours ? "Enregistrement…" : "C'est parti"}
        </button>
      </form>
    </main>
  );
}
