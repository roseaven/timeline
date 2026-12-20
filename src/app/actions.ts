"use server";

import { RedirectType, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatCreation = { erreur?: string };

export async function creerTimeline(_etat: EtatCreation, formData: FormData): Promise<EtatCreation> {
  const title = String(formData.get("title") ?? "").trim();
  const kind = formData.get("kind") === "fiction" ? "fiction" : "real";
  if (!title) return { erreur: "Donne un titre à ta timeline." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("timeline_timelines")
    // Une histoire vraie est rattachée à « Ma vie » par défaut (case décochable à la création).
    .insert({ title: title.slice(0, 200), kind, attached_to_life: kind === "real" && formData.get("rattacher") === "on" })
    .select("id")
    .single();

  if (error || !data) return { erreur: "La création a échoué. Réessaie dans un instant." };
  // « replace » : le retour depuis la nouvelle timeline ramène là où on était avant le formulaire.
  redirect(`/t/${data.id}`, RedirectType.replace);
}
