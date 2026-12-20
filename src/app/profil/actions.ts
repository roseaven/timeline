"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Enregistre le nom affiché sur la page « Ma vie ».
export async function enregistrerNom(formData: FormData) {
  const nom = String(formData.get("nom") ?? "").trim().slice(0, 80);
  const supabase = await createClient();
  await supabase.from("timeline_profiles").upsert({ display_name: nom || null });
  redirect("/profil");
}

// Choisit la timeline « Ma vie » : une timeline existante, ou une nouvelle.
export async function choisirMaVie(formData: FormData) {
  const choix = String(formData.get("timeline") ?? "nouvelle");
  const supabase = await createClient();
  let id = choix;
  if (choix === "nouvelle") {
    const { data, error } = await supabase
      .from("timeline_timelines")
      .insert({ title: "Ma vie", kind: "real", color: "violet" })
      .select("id")
      .single();
    if (error || !data) redirect("/profil?erreur=1");
    id = data.id;
  } else {
    // Une timeline de vie est une histoire vraie, et n'est pas une branche d'elle-même.
    await supabase.from("timeline_timelines").update({ kind: "real", attached_to_life: false }).eq("id", id);
  }
  const { error } = await supabase.from("timeline_profiles").upsert({ life_timeline_id: id });
  if (error) redirect("/profil?erreur=1");
  redirect("/?vue=graphique");
}
