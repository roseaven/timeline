import type { MetadataRoute } from "next";

// Fiche d'identité de l'appli quand on l'installe sur l'écran d'accueil du téléphone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Timeline",
    short_name: "Timeline",
    description: "Raconte une histoire, vraie ou inventée, sous forme de frise chronologique.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0c0a1d",
    theme_color: "#0c0a1d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
