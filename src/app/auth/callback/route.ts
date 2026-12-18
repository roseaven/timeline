// Retour de Google : Supabase nous renvoie ici avec un « code » à échanger
// contre une session. Si l'adresse n'a pas de compte, Supabase refuse
// (inscriptions libres désactivées) et on revient à l'écran de connexion.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL("/", url.origin));
    }
  }

  return NextResponse.redirect(new URL("/connexion?erreur=google", url.origin));
}
