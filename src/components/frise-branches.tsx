"use client";

import Link from "next/link";
import { couleur } from "@/lib/couleurs";
import type { Branche } from "@/lib/vie";

// Une grande frise verticale : une ligne principale, des événements dessus,
// et des branches qui en partent (style GitKraken).
// Le temps est exprimé en « unités » (années pour ma vie, rangs pour les histoires inventées).

export type PointPrincipal = { id: string; title: string; t: number; date: string; href: string };
export type BrancheAffichee = Branche & { href: string; sousTitre?: string };

const HAUT = 56;
const BAS = 120;
const X_LIGNE = 64;
const ECART_COULOIR = 26;
const HAUT_ETIQUETTE = 32;
const ECART_LIBELLES = 46;

export function FriseBranches({
  couleurPrincipale,
  points,
  branches,
  graduations,
  debut,
  fin,
  pxParUnite,
  hautCollant,
  libelleLigne,
}: {
  couleurPrincipale: string;
  points: PointPrincipal[];
  branches: BrancheAffichee[];
  graduations: { t: number; label: string }[];
  debut: number;
  fin: number;
  pxParUnite: number;
  hautCollant: number; // hauteur de ce qui est déjà collé en haut (barres), en pixels
  libelleLigne?: string;
}) {
  const cPrincipale = couleur(couleurPrincipale);
  const y = (t: number) => HAUT + (t - debut) * pxParUnite;
  const hauteur = y(fin) + BAS;
  const nbCouloirs = branches.reduce((m, b) => Math.max(m, b.couloir + 1), 0);
  const xCouloir = (i: number) => X_LIGNE + ECART_COULOIR * (i + 1);
  const xLibelles = (nbCouloirs ? xCouloir(nbCouloirs - 1) : X_LIGNE) + 22;

  // Libellés des points principaux, décalés vers le bas s'ils se chevauchent.
  const libelles: (PointPrincipal & { yLibelle: number })[] = [];
  for (const p of [...points].sort((a, b) => a.t - b.t)) {
    const voulu = y(p.t) - 10;
    const precedent = libelles.at(-1);
    libelles.push({ ...p, yLibelle: precedent ? Math.max(voulu, precedent.yLibelle + ECART_LIBELLES) : voulu });
  }

  return (
    // Pas de « overflow » ici ni sur les parents : il empêcherait les étiquettes de rester collées.
    <div className="relative" style={{ height: hauteur, minWidth: xLibelles + 140 }}>
      <svg className="absolute inset-0" width="100%" height={hauteur} aria-hidden>
        {graduations.map((g) => (
          <g key={g.t}>
            <line x1={X_LIGNE - 6} x2="100%" y1={y(g.t)} y2={y(g.t)} stroke="#1e293b" strokeWidth="1" />
            <text x={X_LIGNE - 12} y={y(g.t) + 4} textAnchor="end" fontSize="12" fill="#64748b">
              {g.label}
            </text>
          </g>
        ))}
        <line
          x1={X_LIGNE}
          x2={X_LIGNE}
          y1={HAUT - 24}
          y2={hauteur - BAS + 24}
          stroke={cPrincipale.hex}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={libelleLigne ? "10 8" : undefined}
        />
        {branches.map((b) => {
          const hex = couleur(b.color).hex;
          const x = xCouloir(b.couloir);
          const y0 = y(b.debut);
          const y1 = y(b.fin);
          const virage = Math.min(28, Math.max(10, (y1 - y0) / 2));
          return (
            <g key={b.id}>
              <path
                d={`M ${X_LIGNE} ${y0} C ${X_LIGNE} ${y0 + virage}, ${x} ${y0}, ${x} ${y0 + virage} L ${x} ${y1}`}
                fill="none"
                stroke={hex}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx={X_LIGNE} cy={y0} r="5" fill={hex} stroke="#0c0a1d" strokeWidth="2" />
              {b.points.map((t, i) => (
                <circle key={i} cx={x} cy={Math.max(y(t), y0 + virage)} r="3" fill={hex} />
              ))}
              <circle cx={x} cy={y1} r="5" fill="#0c0a1d" stroke={hex} strokeWidth="2.5" />
            </g>
          );
        })}
        {points.map((p) => (
          <circle key={p.id} cx={X_LIGNE} cy={y(p.t)} r="7" fill={cPrincipale.hex} stroke="#0c0a1d" strokeWidth="3" />
        ))}
      </svg>

      {libelleLigne && (
        <span className={`absolute text-xs font-medium ${cPrincipale.texte}`} style={{ top: HAUT - 48, left: X_LIGNE - 12 }}>
          {libelleLigne}
        </span>
      )}

      {libelles.map((p) => (
        <Link
          key={p.id}
          href={p.href}
          className="absolute block pr-2"
          style={{ top: p.yLibelle, left: xLibelles, maxWidth: `calc(100% - ${xLibelles}px)` }}
        >
          <span className={`block text-xs ${cPrincipale.texte}`}>{p.date}</span>
          <span className="block truncate font-medium">{p.title}</span>
        </Link>
      ))}

      {/* Étiquettes des branches : collées en haut tant que la branche est visible. */}
      {branches.map((b) => {
        const c = couleur(b.color);
        const y0 = y(b.debut);
        const y1 = y(b.fin);
        return (
          <div
            key={b.id}
            className="pointer-events-none absolute z-[5]"
            style={{ top: y0 + 6, height: Math.max(y1 - y0 - 6, HAUT_ETIQUETTE), left: xCouloir(b.couloir) + 8 }}
          >
            <Link
              href={b.href}
              className={`pointer-events-auto sticky flex max-w-[60vw] items-center gap-1.5 rounded-full border ${c.bord} bg-slate-950/95 px-3 py-1 text-xs font-medium shadow-lg shadow-black/50`}
              style={{ top: `calc(env(safe-area-inset-top) + ${hautCollant + 8 + b.couloir * HAUT_ETIQUETTE}px)` }}
            >
              <span className={`size-2 shrink-0 rounded-full ${c.point}`} aria-hidden />
              <span className="truncate">{b.title}</span>
              {b.sousTitre && <span className="shrink-0 text-slate-500">{b.sousTitre}</span>}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
