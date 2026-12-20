// Images des événements : rangées dans l'espace de stockage PRIVÉ « timeline-images »
// de Supabase (gratuit jusqu'à 1 Go, partagé avec les autres applis du même projet).

export const BUCKET_IMAGES = "timeline-images";
export const MAX_IMAGES_PAR_EVENEMENT = 6;
// Durée de validité des liens d'affichage (le stockage étant privé, chaque lien est temporaire).
export const DUREE_LIEN_SECONDES = 60 * 60 * 24;

const COTE_MAX = 1600; // pixels : bien assez pour un téléphone ou un écran d'ordinateur
const QUALITE = 0.82;

// Réduit et compresse une photo dans le navigateur avant de l'envoyer :
// une photo de téléphone (3 à 5 Mo) devient un JPEG d'environ 200 à 400 Ko.
export async function compresser(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
  const largeur = Math.round(image.width * echelle);
  const hauteur = Math.round(image.height * echelle);
  const canvas = document.createElement("canvas");
  canvas.width = largeur;
  canvas.height = hauteur;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff"; // fond blanc pour les images transparentes
  ctx.fillRect(0, 0, largeur, hauteur);
  ctx.drawImage(image, 0, 0, largeur, hauteur);
  image.close();
  return new Promise((ok, ko) =>
    canvas.toBlob((blob) => (blob ? ok(blob) : ko(new Error("toBlob"))), "image/jpeg", QUALITE),
  );
}

// Chemin du fichier : <compte>/<timeline>/<événement>/<identifiant>.jpg
export function cheminImage(userId: string, timelineId: string, eventId: string) {
  return `${userId}/${timelineId}/${eventId}/${crypto.randomUUID()}.jpg`;
}
