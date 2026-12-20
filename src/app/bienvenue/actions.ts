"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatBienvenue = { erreur?: string };

// Première visite d'une personne invitée : elle choisit son mot de passe et son nom.
export async function terminerInscription(_etat: EtatBienvenue, formData: FormData): Promise<EtatBienvenue> {
  const motDePasse = String(formData.get("password") ?? "");
  const nom = String(formData.get("nom") ?? "").trim().slice(0, 80);
  if (motDePasse.length < 8) return { erreur: "Le mot de passe doit faire au moins 8 caractères." };
  if (!nom) return { erreur: "Indique ton nom." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  if (error) return { erreur: "Impossible d'enregistrer le mot de passe. Le lien a peut-être expiré." };
  await supabase.from("timeline_profiles").upsert({ display_name: nom });
  redirect("/");
}
