// Connexion « administrateur » à Supabase, avec la clé SECRÈTE.
// Elle contourne les règles de sécurité : à n'utiliser QUE côté serveur,
// et seulement après avoir vérifié que la personne connectée est admin (estAdmin).
// La ligne "server-only" empêche ce fichier d'être envoyé au navigateur.
import "server-only";
import { createClient as creer } from "@supabase/supabase-js";
import { createClient, monId } from "./server";

export function createAdminClient() {
  const cle = process.env.SUPABASE_SECRET_KEY;
  if (!cle) return null; // clé pas encore ajoutée sur Vercel
  return creer(process.env.NEXT_PUBLIC_SUPABASE_URL!, cle, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// La personne connectée est-elle admin de Timeline ? (table timeline_admins)
export async function estAdmin() {
  const supabase = await createClient();
  const moi = await monId(supabase);
  if (!moi) return false;
  const { data } = await supabase.from("timeline_admins").select("user_id").eq("user_id", moi).maybeSingle();
  return Boolean(data);
}
