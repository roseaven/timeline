// Calculs de la page « Ma vie » : position des événements dans le temps
// et répartition des branches sur des « couloirs » qui ne se chevauchent pas.
import type { Evenement } from "./types";

// Une date en « années décimales » : 1969-07-20 → 1969.55. Sans date → null.
export function temps(e: Pick<Evenement, "year" | "month" | "day">): number | null {
  if (e.year === null) return null;
  return e.year + (e.month ? (e.month - 1) / 12 : 0) + (e.day ? (e.day - 1) / 365.25 : 0);
}

export type BrancheBrute = { id: string; title: string; color: string; points: number[] };
export type Branche = BrancheBrute & { debut: number; fin: number; couloir: number };

// Durée minimale affichée pour une branche d'un seul jour (en années).
const DUREE_MIN = 0.25;

// Calcule début et fin de chaque branche à partir de ses événements datés.
export function placerBranches(brutes: BrancheBrute[]): Branche[] {
  return placerIntervalles(
    brutes
      .filter((b) => b.points.length > 0)
      .map((b) => {
        const debut = Math.min(...b.points);
        const fin = Math.max(debut + DUREE_MIN, Math.max(...b.points));
        return { ...b, debut, fin };
      }),
  );
}

// Chaque branche prend le premier couloir libre à sa date de départ.
export function placerIntervalles<T extends { debut: number; fin: number }>(items: T[]): (T & { couloir: number })[] {
  const tries = [...items].sort((a, b) => a.debut - b.debut || b.fin - a.fin);
  const finDesCouloirs: number[] = [];
  return tries.map((b) => {
    let couloir = finDesCouloirs.findIndex((fin) => fin < b.debut);
    if (couloir === -1) couloir = finDesCouloirs.length;
    finDesCouloirs[couloir] = b.fin + 0.1; // petit espace entre deux branches du même couloir
    return { ...b, couloir };
  });
}

// Pas des graduations (en années) pour garder au moins `ecartMin` pixels entre deux.
export function pasDesAnnees(pxParAn: number, ecartMin = 44) {
  const pas = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
  return pas.find((p) => p * pxParAn >= ecartMin) ?? 1000;
}
