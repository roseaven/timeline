// Palette proposée pour les timelines et les événements.
// Les classes sont écrites en entier pour que Tailwind les garde.
export const COULEURS = {
  violet: { hex: "#a78bfa", nom: "Violet", point: "bg-violet-400", bord: "border-violet-400", texte: "text-violet-300" },
  sky: { hex: "#38bdf8", nom: "Bleu", point: "bg-sky-400", bord: "border-sky-400", texte: "text-sky-300" },
  emerald: { hex: "#34d399", nom: "Vert", point: "bg-emerald-400", bord: "border-emerald-400", texte: "text-emerald-300" },
  amber: { hex: "#fbbf24", nom: "Ambre", point: "bg-amber-400", bord: "border-amber-400", texte: "text-amber-300" },
  rose: { hex: "#fb7185", nom: "Rose", point: "bg-rose-400", bord: "border-rose-400", texte: "text-rose-300" },
  slate: { hex: "#94a3b8", nom: "Gris", point: "bg-slate-400", bord: "border-slate-400", texte: "text-slate-300" },
} as const;

export type Couleur = keyof typeof COULEURS;

export function couleur(c: string | null | undefined, repli: string = "violet") {
  return COULEURS[(c ?? repli) as Couleur] ?? COULEURS[repli as Couleur] ?? COULEURS.violet;
}
