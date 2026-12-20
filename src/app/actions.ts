"use server";

import { RedirectType, redirect } from "next/navigation";
import { createClient, monId } from "@/lib/supabase/server";

export type EtatCreation = { erreur?: string };

export async function creerTimeline(_etat: EtatCreation, formData: FormData): Promise<EtatCreation> {
  const title = String(formData.get("title") ?? "").trim();
  const kind = formData.get("kind") === "fiction" ? "fiction" : "real";
  if (!title) return { erreur: "Donne un titre à ta timeline." };

  const supabase = await createClient();

  // Sous-timeline : l'événement parent doit être un de MES événements.
  const parentDemande = String(formData.get("parent") ?? "").trim();
  let parent_event_id: string | null = null;
  if (parentDemande) {
    const moi = await monId(supabase);
    const { data: parent } = await supabase
      .from("timeline_events")
      .select("id")
      .eq("id", parentDemande)
      .eq("owner_id", moi)
      .maybeSingle();
    if (!parent) return { erreur: "L'événement parent est introuvable. Choisis-en un autre." };
    parent_event_id = parent.id;
  }

  const { data, error } = await supabase
    .from("timeline_timelines")
    // Une histoire vraie est rattachée à « Ma vie » par défaut (case décochable à la création).
    .insert({
      title: title.slice(0, 200),
      kind,
      attached_to_life: kind === "real" && formData.get("rattacher") === "on",
      parent_event_id,
    })
    .select("id")
    .single();

  if (error || !data) return { erreur: "La création a échoué. Réessaie dans un instant." };
  // Une sous-timeline démarre avec son événement parent (le même événement, relié).
  if (parent_event_id) {
    await supabase.from("timeline_event_links").insert({ timeline_id: data.id, event_id: parent_event_id, position: 1 });
  }
  // « replace » : le retour depuis la nouvelle timeline ramène là où on était avant le formulaire.
  redirect(`/t/${data.id}`, RedirectType.replace);
}
