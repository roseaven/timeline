"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatCreation = { erreur?: string };

export async function creerTimeline(_etat: EtatCreation, formData: FormData): Promise<EtatCreation> {
  const title = String(formData.get("title") ?? "").trim();
  const kind = formData.get("kind") === "fiction" ? "fiction" : "real";
  if (!title) return { erreur: "Donne un titre à ta timeline." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("timeline_timelines")
    .insert({ title: title.slice(0, 200), kind })
    .select("id")
    .single();

  if (error || !data) return { erreur: "La création a échoué. Réessaie dans un instant." };
  redirect(`/t/${data.id}`);
}
