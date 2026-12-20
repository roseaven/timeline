"use server";

import { headers } from "next/headers";
import { createAdminClient, estAdmin } from "@/lib/supabase/admin";

export type EtatInvitation = { erreur?: string; lien?: string; email?: string; dejaInscrit?: boolean };

// Crée un compte invité et renvoie le lien à usage unique à lui envoyer
// (par SMS, WhatsApp, e-mail…). Aucun e-mail n'est envoyé automatiquement.
export async function inviter(_etat: EtatInvitation, formData: FormData): Promise<EtatInvitation> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!(await estAdmin())) return { erreur: "Réservé à l'administratrice." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erreur: "Adresse e-mail invalide.", email };

  const admin = createAdminClient();
  if (!admin) return { erreur: "La clé secrète Supabase n'est pas encore configurée sur Vercel.", email };

  const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email });
  if (error || !data?.properties?.hashed_token) {
    // Comptes communs avec la Watchlist : la personne a peut-être déjà un compte.
    if (error?.message?.toLowerCase().includes("already")) {
      return { dejaInscrit: true, email };
    }
    return { erreur: "L'invitation a échoué. Réessaie dans un instant.", email };
  }

  const h = await headers();
  const origine = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const lien = `${origine}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=invite&next=/bienvenue`;
  return { lien, email };
}
