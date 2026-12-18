// Connexion à Supabase depuis le navigateur (téléphone ou ordinateur).
// Utilise uniquement la clé « publishable », faite pour être publique :
// ce sont les règles de sécurité (RLS) de la base qui protègent les données.
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
