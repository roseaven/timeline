// Le « portier » de l'appli : il passe avant chaque page.
// 1. Il rafraîchit la session Supabase (cookies) pour rester connecté.
// 2. Sans connexion, il renvoie vers /connexion : on ne voit rien d'autre.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Pages accessibles sans être connecté.
const PAGES_PUBLIQUES = ["/connexion", "/auth"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Vérifie (et rafraîchit si besoin) la session. Ne rien mettre entre
  // la création du client et cet appel.
  const { data } = await supabase.auth.getClaims();
  const connecte = Boolean(data?.claims);

  const chemin = request.nextUrl.pathname;
  const estPublique = PAGES_PUBLIQUES.some(
    (p) => chemin === p || chemin.startsWith(p + "/"),
  );

  if (!connecte && !estPublique) {
    return redirigerEnGardantLesCookies(request, response, "/connexion");
  }
  if (connecte && chemin === "/connexion") {
    return redirigerEnGardantLesCookies(request, response, "/");
  }

  return response;
}

function redirigerEnGardantLesCookies(
  request: NextRequest,
  source: NextResponse,
  vers: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = vers;
  url.search = "";
  const redirection = NextResponse.redirect(url);
  source.cookies.getAll().forEach((c) => redirection.cookies.set(c));
  return redirection;
}

export const config = {
  matcher: [
    // Toutes les pages, sauf les fichiers techniques, le manifeste et les images.
    "/((?!_next/static|_next/image|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
