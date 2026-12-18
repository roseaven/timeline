// Connexion à Supabase côté serveur, au nom de la personne connectée
// (sa session est lue dans les cookies du navigateur).
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";

export async function createClient() {
  // Toujours lié à la requête en cours (Supabase lit l'heure pour vérifier la session).
  await io();
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Appelé depuis une page (Server Component) : on ne peut pas
            // écrire de cookie ici, le proxy de session s'en chargera.
          }
        },
      },
    },
  );
}
