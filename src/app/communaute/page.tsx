import type { Metadata } from "next";

export const metadata: Metadata = { title: "Communauté · Timeline" };

export default function Communaute() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-xl font-semibold">Communauté</h1>
      <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-400">
        Bientôt : la liste des autres utilisateurs de Timeline.
      </p>
    </main>
  );
}
