import type { Metadata } from "next";
import Link from "next/link";
import { NouvelleTimeline } from "./formulaire";

export const metadata: Metadata = { title: "Nouvelle timeline · Timeline" };

export default function PageNouvelle() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <Link href="/" className="text-sm text-slate-400">
        ← Ma timeline
      </Link>
      <h1 className="text-xl font-semibold">Nouvelle timeline</h1>
      <NouvelleTimeline ouvertParDefaut />
    </main>
  );
}
