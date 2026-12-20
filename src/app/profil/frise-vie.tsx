"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { couleur } from "@/lib/couleurs";
import { pasDesAnnees, placerBranches, type BrancheBrute } from "@/lib/vie";

export type EvenementVie = { id: string; title: string; t: number; date: string };

// Mise en page (en pixels)
const HAUT = 56; // marge au-dessus de la première année
const BAS = 120;
const X_VIE = 64; // ligne de vie
const ECART_COULOIR = 26; // écart entre deux branches côte à côte
const HAUT_BARRE = 60; // barre collée en haut (nom + zoom)
const HAUT_ETIQUETTE = 32; // écart vertical entre étiquettes empilées
const ECART_LIBELLES = 46; // écart minimal entre deux événements de vie

export function FriseVie({
  nom,
  vie,
  evenements,
  branches: brutes,
  sansDate,
}: {
  nom: string;
  vie: { id: string; title: string; color: string };
  evenements: EvenementVie[];
  branches: BrancheBrute[];
  sansDate: { id: string; title: string }[];
}) {
  const [pxParAn, setPxParAn] = useState(80);
  const branches = useMemo(() => placerBranches(brutes), [brutes]);
  const cVie = couleur(vie.color);

  const instants = [...evenements.map((e) => e.t), ...branches.flatMap((b) => [b.debut, b.fin])];
  const vide = instants.length === 0;
  const debut = vide ? 0 : Math.floor(Math.min(...instants));
  const fin = vide ? 1 : Math.ceil(Math.max(...instants) + 0.01);
  const y = (t: number) => HAUT + (t - debut) * pxParAn;
  const hauteur = y(fin) + BAS;

  const nbCouloirs = branches.reduce((m, b) => Math.max(m, b.couloir + 1), 0);
  const xCouloir = (i: number) => X_VIE + ECART_COULOIR * (i + 1);
  const xLibelles = (nbCouloirs ? xCouloir(nbCouloirs - 1) : X_VIE) + 22;

  // Graduations des années
  const pas = pasDesAnnees(pxParAn);
  const annees: number[] = [];
  for (let a = Math.ceil(debut / pas) * pas; a <= fin; a += pas) annees.push(a);

  // Libellés des événements de vie, décalés vers le bas s'ils se chevauchent.
  const libelles: (EvenementVie & { yLibelle: number })[] = [];
  for (const e of evenements) {
    const voulu = y(e.t) - 10;
    const precedent = libelles.at(-1);
    libelles.push({ ...e, yLibelle: precedent ? Math.max(voulu, precedent.yLibelle + ECART_LIBELLES) : voulu });
  }

  return (
    <div className="flex flex-col">
      {/* Barre collée en haut : nom + zoom */}
      <div
        className="sticky z-20 border-b border-slate-800 bg-[var(--background)]"
        style={{ top: "env(safe-area-inset-top)", height: HAUT_BARRE }}
      >
        <div className="mx-auto flex h-full max-w-3xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold">{nom || "Ma vie"}</h1>
            <Link href={`/t/${vie.id}`} className={`text-xs ${cVie.texte}`}>
              ✎ Modifier « {vie.title} »
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1" aria-label="Zoom">
            <button
              type="button"
              aria-label="Dézoomer"
              onClick={() => setPxParAn((v) => Math.max(10, Math.round(v / 1.6)))}
              className="size-9 rounded-full border border-slate-700 text-lg active:bg-slate-800"
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoomer"
              onClick={() => setPxParAn((v) => Math.min(800, Math.round(v * 1.6)))}
              className="size-9 rounded-full border border-slate-700 text-lg active:bg-slate-800"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {vide ? (
        <div className="mx-auto w-full max-w-3xl px-4 py-8">
          <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-8 text-center text-slate-400">
            Ta frise est vide. Ajoute des événements datés à{" "}
            <Link href={`/t/${vie.id}`} className="text-violet-300 underline">
              « {vie.title} »
            </Link>{" "}
            (ta naissance, par exemple), et coche « Rattacher à ma vie » dans tes autres timelines.
          </p>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-3xl px-2">
          {/* Pas de « overflow » ici : il empêcherait les étiquettes de rester collées. */}
          <div className="relative" style={{ height: hauteur, minWidth: xLibelles + 160 }}>
            {/* Lignes et branches */}
            <svg className="absolute inset-0" width="100%" height={hauteur} aria-hidden>
              {annees.map((a) => (
                <g key={a}>
                  <line x1={X_VIE - 6} x2="100%" y1={y(a)} y2={y(a)} stroke="#1e293b" strokeWidth="1" />
                  <text x={X_VIE - 12} y={y(a) + 4} textAnchor="end" fontSize="12" fill="#64748b">
                    {a < 0 ? `${-a} av.` : a}
                  </text>
                </g>
              ))}
              <line x1={X_VIE} x2={X_VIE} y1={HAUT - 24} y2={hauteur - BAS + 24} stroke={cVie.hex} strokeWidth="4" strokeLinecap="round" />
              {branches.map((b) => {
                const hex = couleur(b.color).hex;
                const x = xCouloir(b.couloir);
                const y0 = y(b.debut);
                const y1 = y(b.fin);
                const virage = Math.min(28, Math.max(10, (y1 - y0) / 2));
                return (
                  <g key={b.id}>
                    <path
                      d={`M ${X_VIE} ${y0} C ${X_VIE} ${y0 + virage}, ${x} ${y0}, ${x} ${y0 + virage} L ${x} ${y1}`}
                      fill="none"
                      stroke={hex}
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx={X_VIE} cy={y0} r="5" fill={hex} stroke="#0c0a1d" strokeWidth="2" />
                    {b.points.map((t, i) => (
                      <circle key={i} cx={x} cy={Math.max(y(t), y0 + virage)} r="3" fill={hex} />
                    ))}
                    <circle cx={x} cy={y1} r="5" fill="#0c0a1d" stroke={hex} strokeWidth="2.5" />
                  </g>
                );
              })}
              {evenements.map((e) => (
                <circle key={e.id} cx={X_VIE} cy={y(e.t)} r="7" fill={cVie.hex} stroke="#0c0a1d" strokeWidth="3" />
              ))}
            </svg>

            {/* Événements de ma vie */}
            {libelles.map((e) => (
              <Link
                key={e.id}
                href={`/t/${vie.id}`}
                className="absolute block max-w-[calc(100%-var(--x))] pr-2"
                style={{ top: e.yLibelle, left: xLibelles, ["--x" as string]: `${xLibelles}px` }}
              >
                <span className={`block text-xs ${cVie.texte}`}>{e.date}</span>
                <span className="block truncate font-medium">{e.title}</span>
              </Link>
            ))}

            {/* Étiquettes des branches : elles restent collées en haut de l'écran
                tant que la branche est visible. */}
            {branches.map((b) => {
              const c = couleur(b.color);
              const y0 = y(b.debut);
              const y1 = y(b.fin);
              return (
                <div
                  key={b.id}
                  className="pointer-events-none absolute z-10"
                  style={{ top: y0 + 6, height: Math.max(y1 - y0 - 6, HAUT_ETIQUETTE), left: xCouloir(b.couloir) + 8 }}
                >
                  <Link
                    href={`/t/${b.id}`}
                    className={`pointer-events-auto sticky flex max-w-[55vw] items-center gap-1.5 rounded-full border ${c.bord} bg-slate-950/95 px-3 py-1 text-xs font-medium shadow-lg shadow-black/50`}
                    style={{
                      top: `calc(env(safe-area-inset-top) + ${HAUT_BARRE + 8 + b.couloir * HAUT_ETIQUETTE}px)`,
                    }}
                  >
                    <span className={`size-2 shrink-0 rounded-full ${c.point}`} aria-hidden />
                    <span className="truncate">{b.title}</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sansDate.length > 0 && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-10 text-sm text-slate-400">
          Rattachées mais sans événement daté (donc pas encore visibles) :{" "}
          {sansDate.map((b, i) => (
            <span key={b.id}>
              {i > 0 && ", "}
              <Link href={`/t/${b.id}`} className="text-slate-200 underline">
                {b.title}
              </Link>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
