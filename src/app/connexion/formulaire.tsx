"use client";

import { useActionState } from "react";
import { seConnecter, type EtatConnexion } from "./actions";

const etatInitial: EtatConnexion = {};

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState(seConnecter, etatInitial);

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-slate-300">E-mail</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={etat.email}
          className="champ"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-slate-300">Mot de passe</span>
        <input name="password" type="password" autoComplete="current-password" required className="champ" />
      </label>

      {etat.erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          {etat.erreur}
        </p>
      )}

      <button type="submit" disabled={enCours} className="bouton-principal mt-2">
        {enCours ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
