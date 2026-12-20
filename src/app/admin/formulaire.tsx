"use client";

import { useActionState, useState } from "react";
import { inviter, type EtatInvitation } from "./actions";

const etatInitial: EtatInvitation = {};

export function FormulaireInvitation() {
  const [etat, action, enCours] = useActionState(inviter, etatInitial);
  const [copie, setCopie] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="flex gap-2">
        <input
          name="email"
          type="email"
          inputMode="email"
          required
          placeholder="adresse@exemple.fr"
          defaultValue={etat.email}
          aria-label="E-mail de la personne à inviter"
          className="champ flex-1"
        />
        <button type="submit" disabled={enCours} className="bouton-principal shrink-0">
          {enCours ? "…" : "Inviter"}
        </button>
      </form>

      {etat.erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          {etat.erreur}
        </p>
      )}
      {etat.dejaInscrit && (
        <p className="rounded-xl bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
          {etat.email} a déjà un compte (par exemple celui de la Watchlist) : elle ou il peut se connecter directement à
          Timeline avec ses identifiants habituels.
        </p>
      )}
      {etat.lien && (
        <div className="flex flex-col gap-2 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-100">
          <p>
            Compte créé pour <strong>{etat.email}</strong>. Envoie-lui ce lien (il ne sert qu&apos;une fois) : elle ou il
            choisira son mot de passe et son nom.
          </p>
          <code className="block break-all rounded-lg bg-black/40 p-2 text-xs">{etat.lien}</code>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(etat.lien!);
              setCopie(true);
            }}
            className="bouton-secondaire py-2 text-sm"
          >
            {copie ? "✓ Lien copié" : "Copier le lien"}
          </button>
        </div>
      )}
    </div>
  );
}
