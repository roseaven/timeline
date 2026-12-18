import type { Metadata } from "next";
import { Suspense } from "react";
import { BoutonGoogle } from "./bouton-google";
import { FormulaireConnexion } from "./formulaire";

export const metadata: Metadata = { title: "Connexion · Timeline" };

export default function Connexion() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="text-5xl" aria-hidden>
          🕰️
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Timeline</h1>
        <p className="text-sm text-slate-400">Tes histoires, vraies ou inventées, en frise chronologique.</p>
      </div>

      <Suspense>
        <BoutonGoogle />
      </Suspense>

      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-slate-700" />
        ou avec ton e-mail
        <span className="h-px flex-1 bg-slate-700" />
      </div>

      <FormulaireConnexion />
    </main>
  );
}
