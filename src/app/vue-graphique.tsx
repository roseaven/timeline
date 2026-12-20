"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createClient } from "@/lib/supabase/client";
import { couleur } from "@/lib/couleurs";
import { pasDesAnnees, placerBranches, placerIntervalles } from "@/lib/vie";
import type { DonneesFrise, Inventee } from "@/lib/donnees-frise";
import { FriseBranches, type BrancheAffichee } from "@/components/frise-branches";
import { OngletsVue } from "./onglets-vue";

const HAUT_BARRE = 112; // hauteur de la barre collée en haut (onglets + choix de frise)

type Frise = "vie" | "autres" | "inventees";
const ORDRE_FRISES: Frise[] = ["vie", "autres", "inventees"];

export function VueGraphique({ donnees, frise: friseDepart }: { donnees: DonneesFrise; frise: Frise }) {
  const [frise, setFrise] = useState(friseDepart);
  const [zoom, setZoom] = useState(1);
  const [ordre, setOrdre] = useState(false);
  const depart = useRef<{ x: number; y: number } | null>(null);

  function changer(f: Frise) {
    setFrise(f);
    window.history.replaceState(null, "", f === "vie" ? "/" : `/?frise=${f}`);
    window.scrollTo({ top: 0 });
  }

  return (
    <div
      className="flex flex-col"
      // Glisser le doigt vers la gauche → frise suivante (Ma vie → Autres → Inventées) ; vers la droite → précédente.
      onTouchStart={(e) => (depart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        if (!depart.current) return;
        const dx = e.changedTouches[0].clientX - depart.current.x;
        const dy = e.changedTouches[0].clientY - depart.current.y;
        depart.current = null;
        if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        const i = ORDRE_FRISES.indexOf(frise);
        const suivante = ORDRE_FRISES[i + (dx < 0 ? 1 : -1)];
        if (suivante) changer(suivante);
      }}
    >
      <div className="sticky z-20 border-b border-slate-800 bg-[var(--background)]" style={{ top: "env(safe-area-inset-top)", height: HAUT_BARRE }}>
        <div className="mx-auto flex h-full max-w-3xl flex-col justify-center gap-2 px-4">
          <OngletsVue vue="graphique" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex rounded-full bg-slate-900 p-1 text-sm" role="tablist" aria-label="Frise affichée">
              {(
                [
                  ["vie", "Ma vie"],
                  ["autres", "Autres"],
                  ["inventees", "Inventées"],
                ] as const
              ).map(([k, nom]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={frise === k}
                  onClick={() => changer(k)}
                  className={`rounded-full px-2.5 py-1.5 ${frise === k ? "bg-violet-500 font-semibold text-white" : "text-slate-400"}`}
                >
                  {nom}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {frise === "inventees" && donnees.inventees.length > 1 && (
                <button type="button" onClick={() => setOrdre(true)} className="mr-1 rounded-full border border-slate-700 px-3 py-1.5 text-xs">
                  ↕ Ordre
                </button>
              )}
              <button type="button" aria-label="Dézoomer" onClick={() => setZoom((z) => Math.max(0.15, z / 1.6))} className="size-9 rounded-full border border-slate-700 text-lg active:bg-slate-800">
                −
              </button>
              <button type="button" aria-label="Zoomer" onClick={() => setZoom((z) => Math.min(10, z * 1.6))} className="size-9 rounded-full border border-slate-700 text-lg active:bg-slate-800">
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-2 pt-2">
        {frise === "vie" && <FriseVie donnees={donnees} zoom={zoom} />}
        {frise === "autres" && <FriseAutres autres={donnees.autres} zoom={zoom} />}
        {frise === "inventees" && <FriseInventees inventees={donnees.inventees} zoom={zoom} />}
      </div>

      {ordre && <VoletOrdre inventees={donnees.inventees} onFermer={() => setOrdre(false)} />}
    </div>
  );
}

function Vide({ children }: { children: React.ReactNode }) {
  return <div className="mx-2 my-6 rounded-2xl border border-dashed border-slate-700 px-4 py-8 text-center text-slate-400">{children}</div>;
}

function FriseVie({ donnees, zoom }: { donnees: DonneesFrise; zoom: number }) {
  const branches = useMemo(() => placerBranches(donnees.branchesVie), [donnees.branchesVie]);
  const { vie, pointsVie, sansDate } = donnees;
  if (!vie) {
    return (
      <Vide>
        Tu n&apos;as pas encore de timeline « Ma vie ».{" "}
        <Link href="/profil" className="text-violet-300 underline">
          Choisis-la ou crée-la dans ton profil
        </Link>
        .
      </Vide>
    );
  }
  const instants = [...pointsVie.map((p) => p.t), ...branches.flatMap((b) => [b.debut, b.fin])];
  if (!instants.length) {
    return (
      <Vide>
        Ta frise est vide. Ajoute des événements datés à{" "}
        <Link href={`/t/${vie.id}`} className="text-violet-300 underline">
          « {vie.title} »
        </Link>
        , et coche « Rattacher à ma vie » dans tes autres timelines vraies.
      </Vide>
    );
  }
  const { debut, fin, pxParAn, graduations } = echelleAnnees(instants, zoom);

  return (
    <>
      <Link href={`/t/${vie.id}`} className={`mx-2 text-xs ${couleur(vie.color).texte}`}>
        ✎ Modifier « {vie.title} »
      </Link>
      <FriseBranches
        couleurPrincipale={vie.color}
        points={pointsVie.map((p) => ({ ...p, href: `/t/${vie.id}` }))}
        branches={branches.map((b) => ({ ...b, href: `/t/${b.id}` }))}
        graduations={graduations}
        debut={debut}
        fin={fin}
        pxParUnite={pxParAn}
        hautCollant={HAUT_BARRE}
      />
      <SansDate liste={sansDate} texte="Rattachées mais sans événement daté (pas encore visibles) :" />
    </>
  );
}

// Échelle en années commune aux frises « Ma vie » et « Autres ».
function echelleAnnees(instants: number[], zoom: number) {
  const debut = Math.floor(Math.min(...instants));
  const fin = Math.ceil(Math.max(...instants) + 0.01);
  const pxParAn = 80 * zoom;
  const pas = pasDesAnnees(pxParAn);
  const graduations = [];
  for (let a = Math.ceil(debut / pas) * pas; a <= fin; a += pas) graduations.push({ t: a, label: a < 0 ? `${-a} av.` : String(a) });
  return { debut, fin, pxParAn, graduations };
}

function SansDate({ liste, texte }: { liste: { id: string; title: string }[]; texte: string }) {
  if (!liste.length) return null;
  return (
    <p className="px-2 pb-8 text-sm text-slate-400">
      {texte}{" "}
      {liste.map((b, i) => (
        <span key={b.id}>
          {i > 0 && ", "}
          <Link href={`/t/${b.id}`} className="text-slate-200 underline">
            {b.title}
          </Link>
        </span>
      ))}
    </p>
  );
}

// « Autres » : les histoires vraies non rattachées à ma vie, en branches
// sur une ligne en pointillés, placées selon leurs vraies dates.
function FriseAutres({ autres, zoom }: { autres: DonneesFrise["autres"]; zoom: number }) {
  const branches = useMemo(() => placerBranches(autres), [autres]);
  const sansDate = autres.filter((b) => b.points.length === 0);
  if (!autres.length) {
    return <Vide>Toutes tes histoires vraies sont rattachées à « Ma vie ». Décoche « Rattacher à ma timeline principale » dans une timeline pour la voir ici.</Vide>;
  }
  if (!branches.length) {
    return (
      <>
        <Vide>Ces timelines n&apos;ont pas encore d&apos;événement daté.</Vide>
        <SansDate liste={sansDate} texte="Sans date :" />
      </>
    );
  }
  const { debut, fin, pxParAn, graduations } = echelleAnnees(branches.flatMap((b) => [b.debut, b.fin]), zoom);
  return (
    <>
      <FriseBranches
        couleurPrincipale="slate"
        points={[]}
        branches={branches.map((b) => ({ ...b, href: `/t/${b.id}` }))}
        graduations={graduations}
        debut={debut}
        fin={fin}
        pxParUnite={pxParAn}
        hautCollant={HAUT_BARRE}
        libelleLigne="Autres timelines"
      />
      <SansDate liste={sansDate} texte="Sans événement daté (pas encore visibles) :" />
    </>
  );
}

// Fausse ligne de vie : chaque histoire inventée en part, l'une après l'autre,
// avec une longueur qui dépend de son nombre d'événements.
function FriseInventees({ inventees, zoom }: { inventees: Inventee[]; zoom: number }) {
  const branches: BrancheAffichee[] = useMemo(
    () =>
      placerIntervalles(
        inventees.map((tl, i) => {
          const debut = i;
          const fin = i + 0.5 + Math.min(tl.nbEvenements, 12) * 0.15;
          const n = tl.nbEvenements;
          return {
            id: tl.id,
            title: tl.title,
            color: tl.color,
            debut,
            fin,
            points: Array.from({ length: n }, (_, k) => debut + ((k + 1) * (fin - debut)) / (n + 1)),
            href: `/t/${tl.id}`,
            sousTitre: `${n} évén.`,
          };
        }),
      ),
    [inventees],
  );
  if (!inventees.length) {
    return <Vide>Aucune histoire inventée pour l&apos;instant. Crée-en une depuis la vue Liste.</Vide>;
  }
  const fin = Math.max(...branches.map((b) => b.fin));
  return (
    <FriseBranches
      couleurPrincipale="slate"
      points={[]}
      branches={branches}
      graduations={[]}
      debut={0}
      fin={fin}
      pxParUnite={130 * zoom}
      hautCollant={HAUT_BARRE}
      libelleLigne="Histoires inventées"
    />
  );
}

// Changer l'ordre des histoires inventées par glisser-déposer.
function VoletOrdre({ inventees, onFermer }: { inventees: Inventee[]; onFermer: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [liste, setListe] = useState(inventees);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(false);
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function deposer({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setListe((l) => arrayMove(l, l.findIndex((x) => x.id === active.id), l.findIndex((x) => x.id === over.id)));
  }

  async function valider() {
    setEnCours(true);
    setErreur(false);
    // On renumérote tout (1, 2, 3…) : peu d'histoires, donc peu d'enregistrements.
    const resultats = await Promise.all(
      liste.map((tl, i) => supabase.from("timeline_timelines").update({ fiction_position: i + 1 }).eq("id", tl.id)),
    );
    setEnCours(false);
    if (resultats.some((r) => r.error)) {
      setErreur(true);
      return;
    }
    onFermer();
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center md:items-center" role="dialog" aria-modal aria-label="Ordre des histoires inventées">
      <button type="button" aria-label="Fermer" onClick={onFermer} className="absolute inset-0 bg-black/60" />
      <div className="relative max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-slate-900 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl">
        <h2 className="mb-1 text-lg font-semibold">Ordre des histoires inventées</h2>
        <p className="mb-4 text-sm text-slate-400">Fais glisser avec la poignée ⠿, puis valide.</p>
        <DndContext id="ordre-inventees" sensors={capteurs} collisionDetection={closestCenter} onDragEnd={deposer}>
          <SortableContext items={liste.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            <ol className="flex flex-col gap-2">
              {liste.map((tl, i) => (
                <LigneOrdre key={tl.id} inventee={tl} rang={i + 1} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        {erreur && (
          <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
            L&apos;ordre n&apos;a pas été enregistré. As-tu lancé le dernier script SQL ? Sinon, réessaie.
          </p>
        )}
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={onFermer} className="bouton-secondaire flex-1">
            Annuler
          </button>
          <button type="button" onClick={valider} disabled={enCours} className="bouton-principal flex-1">
            {enCours ? "Enregistrement…" : "Valider"}
          </button>
        </div>
      </div>
    </div>
  );
}

function LigneOrdre({ inventee, rang }: { inventee: Inventee; rang: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: inventee.id });
  const c = couleur(inventee.color);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-xl border-l-4 ${c.bord} bg-slate-800 py-2 pl-3 pr-1 ${isDragging ? "relative z-10 shadow-2xl ring-1 ring-violet-400" : ""}`}
    >
      <span className="w-5 text-sm text-slate-500">{rang}</span>
      <span className="flex-1 truncate">{inventee.title}</span>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Déplacer « ${inventee.title} »`}
        className="flex size-10 cursor-grab touch-none items-center justify-center rounded-lg text-xl text-slate-400 active:bg-slate-700"
      >
        ⠿
      </button>
    </li>
  );
}
