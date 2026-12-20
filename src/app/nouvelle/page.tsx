import type { Metadata } from "next";
import { BoutonRetour } from "@/components/bouton-retour";
import { NouvelleTimeline } from "./formulaire";

export const metadata: Metadata = { title: "Nouvelle timeline · Timeline" };

export default function PageNouvelle() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6">
      <BoutonRetour secours="/">Retour</BoutonRetour>
      <h1 className="text-xl font-semibold">Nouvelle timeline</h1>
      <NouvelleTimeline ouvertParDefaut />
    </main>
  );
}
