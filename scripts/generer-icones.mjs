// Génère les icônes de l'appli (écran d'accueil du téléphone) à partir d'un dessin SVG.
// À relancer seulement si on change le dessin : node scripts/generer-icones.mjs
import sharp from "sharp";

// Une petite frise : une ligne verticale, trois points, trois « cartes » alternées.
// marge = part de l'icône laissée vide autour du dessin (les icônes « maskable »
// sont rognées en rond par Android, il faut plus de marge).
function dessin(marge) {
  const t = 512;
  const z = t * (1 - 2 * marge); // taille de la zone dessinée
  const o = t * marge; // décalage
  const x = (v) => o + (v / 100) * z;
  const cartes = [
    { y: 22, gauche: true, couleur: "#c4b5fd", largeur: 30 },
    { y: 50, gauche: false, couleur: "#fbbf24", largeur: 34 },
    { y: 78, gauche: true, couleur: "#a78bfa", largeur: 24 },
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}">
  <defs>
    <linearGradient id="fond" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2e1065"/>
      <stop offset="1" stop-color="#0c0a1d"/>
    </linearGradient>
  </defs>
  <rect width="${t}" height="${t}" fill="url(#fond)"/>
  <rect x="${x(50) - z * 0.022}" y="${x(8)}" width="${z * 0.044}" height="${z * 0.84}" rx="${z * 0.022}" fill="#8b5cf6" opacity="0.55"/>
  ${cartes
    .map(
      (c) => `
  <rect x="${c.gauche ? x(50 - 8 - c.largeur) : x(58)}" y="${x(c.y) - z * 0.06}" width="${(c.largeur / 100) * z}" height="${z * 0.12}" rx="${z * 0.04}" fill="${c.couleur}"/>
  <circle cx="${x(50)}" cy="${x(c.y)}" r="${z * 0.065}" fill="${c.couleur}" stroke="#0c0a1d" stroke-width="${z * 0.03}"/>`,
    )
    .join("")}
</svg>`;
}

const sorties = [
  { fichier: "public/icon-192.png", taille: 192, marge: 0.12 },
  { fichier: "public/icon-512.png", taille: 512, marge: 0.12 },
  { fichier: "public/icon-maskable-512.png", taille: 512, marge: 0.2 },
  { fichier: "public/apple-touch-icon.png", taille: 180, marge: 0.12 },
  { fichier: "src/app/icon.png", taille: 64, marge: 0.08 },
];

for (const s of sorties) {
  await sharp(Buffer.from(dessin(s.marge))).resize(s.taille, s.taille).png().toFile(s.fichier);
  console.log("✓", s.fichier);
}
