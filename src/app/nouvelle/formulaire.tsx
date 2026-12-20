"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { creerTimeline, type EtatCreation } from "../actions";

const etatInitial: EtatCreation = {};

export function NouvelleTimeline({ ouvertParDefaut = false }: { ouvertParDefaut?: boolean }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const [type, setType] = useState<"real" | "fiction">("real");
  const [etat, action, enCours] = useActionState(creerTimeline, etatInitial);

  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="bouton-principal w-full">
        + Nouvelle timeline
      </button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-slate-300">Titre</span>
        <input name="title" required maxLength={200} autoFocus placeholder="Ex. : La conquête spatiale" className="champ" />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm text-slate-300">C&apos;est une histoire…</legend>
        <label className="flex items-start gap-3 rounded-xl border border-slate-700 p-3 has-[:checked]:border-violet-400">
          <input
            type="radio"
            name="kind"
            value="real"
            checked={type === "real"}
            onChange={() => setType("real")}
            className="mt-1 accent-violet-500"
          />
          <span>
            <span className="font-medium">Vraie</span>
            <span className="block text-sm text-slate-400">Les événements se rangent tout seuls par date.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-slate-700 p-3 has-[:checked]:border-violet-400">
          <input
            type="radio"
            name="kind"
            value="fiction"
            checked={type === "fiction"}
            onChange={() => setType("fiction")}
            className="mt-1 accent-violet-500"
          />
          <span>
            <span className="font-medium">Inventée</span>
            <span className="block text-sm text-slate-400">Dates libres (« An 302 »…), tu choisis l&apos;ordre.</span>
          </span>
        </label>
      </fieldset>

      {type === "real" && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="rattacher" defaultChecked className="size-4 accent-violet-500" />
          Rattacher à ma timeline principale (Ma vie)
        </label>
      )}

      {etat.erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          {etat.erreur}
        </p>
      )}

      <div className="flex gap-3">
        <button type="button" onClick={() => (ouvertParDefaut ? router.back() : setOuvert(false))} className="bouton-secondaire flex-1">
          Annuler
        </button>
        <button type="submit" disabled={enCours} className="bouton-principal flex-1">
          {enCours ? "Création…" : "Créer"}
        </button>
      </div>
    </form>
  );
}
