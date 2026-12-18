"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { COULEURS, couleur, type Couleur } from "@/lib/couleurs";
import { dateAffichee, trier } from "@/lib/dates";
import type { Evenement, Timeline, TypeTimeline } from "@/lib/types";

const CHAMPS_EVENEMENT =
  "id, timeline_id, title, description, event_date, date_label, position, color, created_at";

// Ce qui est ouvert dans le volet du bas.
type Volet =
  | { type: "evenement"; evenement: Evenement | null; position: number }
  | { type: "timeline" }
  | null;

export function Editeur({
  timelineInitiale,
  evenementsInitiaux,
}: {
  timelineInitiale: Timeline;
  evenementsInitiaux: Evenement[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [timeline, setTimeline] = useState(timelineInitiale);
  const [evenements, setEvenements] = useState(evenementsInitiaux);
  const [volet, setVolet] = useState<Volet>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const tries = trier(evenements, timeline.kind);
  const c = couleur(timeline.color);

  // Position d'un nouvel événement inséré juste après l'index donné (-1 = tout en haut).
  function positionApres(index: number) {
    const avant = tries[index]?.position;
    const apres = tries[index + 1]?.position;
    if (avant === undefined && apres === undefined) return 1;
    if (avant === undefined) return apres! - 1;
    if (apres === undefined) return avant + 1;
    return (avant + apres) / 2;
  }

  async function enregistrerEvenement(valeurs: ValeursEvenement, existant: Evenement | null, position: number) {
    setErreur(null);
    const ligne = {
      title: valeurs.title.trim().slice(0, 200),
      description: valeurs.description.trim() || null,
      event_date: valeurs.event_date || null,
      date_label: valeurs.date_label.trim() || null,
      color: valeurs.color || null,
    };
    const requete = existant
      ? supabase.from("timeline_events").update(ligne).eq("id", existant.id)
      : supabase.from("timeline_events").insert({ ...ligne, timeline_id: timeline.id, position });
    const { data, error } = await requete.select(CHAMPS_EVENEMENT).single();
    if (error || !data) {
      setErreur("L'enregistrement a échoué. Vérifie ta connexion et réessaie.");
      return false;
    }
    setEvenements((liste) =>
      existant ? liste.map((e) => (e.id === existant.id ? (data as Evenement) : e)) : [...liste, data as Evenement],
    );
    return true;
  }

  async function supprimerEvenement(e: Evenement) {
    setErreur(null);
    const { error } = await supabase.from("timeline_events").delete().eq("id", e.id);
    if (error) {
      setErreur("La suppression a échoué. Réessaie.");
      return false;
    }
    setEvenements((liste) => liste.filter((x) => x.id !== e.id));
    return true;
  }

  // Fiction : monter / descendre un événement d'un cran.
  async function deplacer(index: number, sens: -1 | 1) {
    const a = tries[index];
    const b = tries[index + sens];
    if (!a || !b) return;
    let posA = b.position;
    let posB = a.position;
    if (posA === posB) {
      posA = b.position + sens * 0.5;
      posB = a.position;
    }
    setEvenements((liste) =>
      liste.map((e) => (e.id === a.id ? { ...e, position: posA } : e.id === b.id ? { ...e, position: posB } : e)),
    );
    const [r1, r2] = await Promise.all([
      supabase.from("timeline_events").update({ position: posA }).eq("id", a.id),
      supabase.from("timeline_events").update({ position: posB }).eq("id", b.id),
    ]);
    if (r1.error || r2.error) {
      setErreur("Le déplacement n'a pas été enregistré. Recharge la page.");
    }
  }

  async function enregistrerTimeline(valeurs: Pick<Timeline, "title" | "description" | "kind" | "color">) {
    setErreur(null);
    const { data, error } = await supabase
      .from("timeline_timelines")
      .update({
        title: valeurs.title.trim().slice(0, 200),
        description: valeurs.description?.trim() || null,
        kind: valeurs.kind,
        color: valeurs.color,
      })
      .eq("id", timeline.id)
      .select("id, title, description, kind, color, created_at, updated_at")
      .single();
    if (error || !data) {
      setErreur("L'enregistrement a échoué. Réessaie.");
      return false;
    }
    setTimeline(data as Timeline);
    return true;
  }

  async function supprimerTimeline() {
    const { error } = await supabase.from("timeline_timelines").delete().eq("id", timeline.id);
    if (error) {
      setErreur("La suppression a échoué. Réessaie.");
      return false;
    }
    router.push("/");
    router.refresh();
    return true;
  }

  return (
    <>
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-sm text-slate-400">
          ← Mes timelines
        </Link>
        <button type="button" onClick={() => setVolet({ type: "timeline" })} className="flex flex-col items-start gap-1 text-left">
          <h1 className="text-2xl font-semibold">
            {timeline.title} <span className="text-base text-slate-500">✎</span>
          </h1>
          {timeline.description && <p className="text-slate-400">{timeline.description}</p>}
          <span className={`text-sm ${c.texte}`}>
            {timeline.kind === "fiction" ? "Histoire inventée · ordre libre" : "Histoire vraie · rangée par date"}
          </span>
        </button>
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          {erreur}
        </p>
      )}

      {tries.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-400">
          <p>Ta frise est vide. Ajoute le premier événement de l&apos;histoire.</p>
          <button
            type="button"
            onClick={() => setVolet({ type: "evenement", evenement: null, position: 1 })}
            className="bouton-principal"
          >
            + Premier événement
          </button>
        </div>
      ) : (
        <ol className="relative flex flex-col">
          {/* La ligne du temps */}
          <span aria-hidden className={`absolute bottom-0 left-[11px] top-0 w-0.5 ${c.point} opacity-40 md:left-1/2 md:-ml-px`} />

          <BoutonInserer
            fiction={timeline.kind === "fiction"}
            onClick={() => setVolet({ type: "evenement", evenement: null, position: positionApres(-1) })}
          />

          {tries.map((e, i) => {
            const ce = couleur(e.color, timeline.color);
            const date = dateAffichee(e);
            const gauche = i % 2 === 0;
            return (
              <li key={e.id} className="flex flex-col">
                <div className={`relative flex md:w-1/2 ${gauche ? "md:pr-8" : "md:ml-auto md:pl-8"}`}>
                  {/* Le point sur la ligne */}
                  <span
                    aria-hidden
                    className={`absolute left-[5px] top-5 size-3.5 rounded-full ring-4 ring-[var(--background)] ${ce.point} ${
                      gauche ? "md:left-auto md:-right-[7px]" : "md:-left-[7px]"
                    }`}
                  />
                  <div className={`ml-9 flex w-full flex-col gap-1 rounded-2xl border-l-4 ${ce.bord} bg-slate-900/80 p-4 md:ml-0`}>
                    <button
                      type="button"
                      onClick={() => setVolet({ type: "evenement", evenement: e, position: e.position })}
                      className="flex flex-col items-start gap-1 text-left"
                    >
                      {date && <span className={`text-sm font-medium ${ce.texte}`}>{date}</span>}
                      <span className="font-semibold">{e.title}</span>
                      {e.description && <span className="whitespace-pre-line text-sm text-slate-300">{e.description}</span>}
                    </button>
                    {timeline.kind === "fiction" && tries.length > 1 && (
                      <div className="mt-1 flex gap-2">
                        <button
                          type="button"
                          aria-label="Monter"
                          disabled={i === 0}
                          onClick={() => deplacer(i, -1)}
                          className="rounded-lg border border-slate-700 px-3 py-1 text-sm disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label="Descendre"
                          disabled={i === tries.length - 1}
                          onClick={() => deplacer(i, 1)}
                          className="rounded-lg border border-slate-700 px-3 py-1 text-sm disabled:opacity-30"
                        >
                          ↓
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <BoutonInserer
                  fiction={timeline.kind === "fiction"}
                  onClick={() => setVolet({ type: "evenement", evenement: null, position: positionApres(i) })}
                />
              </li>
            );
          })}
        </ol>
      )}

      {volet?.type === "evenement" && (
        <VoletEvenement
          key={volet.evenement?.id ?? "nouveau"}
          evenement={volet.evenement}
          type={timeline.kind}
          couleurTimeline={timeline.color}
          onFermer={() => setVolet(null)}
          onEnregistrer={async (v) => {
            if (await enregistrerEvenement(v, volet.evenement, volet.position)) setVolet(null);
          }}
          onSupprimer={
            volet.evenement
              ? async () => {
                  if (await supprimerEvenement(volet.evenement!)) setVolet(null);
                }
              : undefined
          }
        />
      )}

      {volet?.type === "timeline" && (
        <VoletTimeline
          timeline={timeline}
          onFermer={() => setVolet(null)}
          onEnregistrer={async (v) => {
            if (await enregistrerTimeline(v)) setVolet(null);
          }}
          onSupprimer={supprimerTimeline}
        />
      )}
    </>
  );
}

// Petit « + » entre deux événements. En histoire vraie, la date décide de la place.
function BoutonInserer({ fiction, onClick }: { fiction: boolean; onClick: () => void }) {
  return (
    <div className="relative flex py-2 md:justify-center">
      <button
        type="button"
        onClick={onClick}
        aria-label={fiction ? "Insérer un événement ici" : "Ajouter un événement"}
        className="z-[1] flex size-6 items-center justify-center rounded-full border border-slate-600 bg-[var(--background)] text-sm text-slate-300 active:bg-slate-800"
      >
        +
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------
// Volet du bas (fenêtre qui monte depuis le bas, pratique sur téléphone)
// ---------------------------------------------------------------------
function VoletBas({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center md:items-center" role="dialog" aria-modal aria-label={titre}>
      <button type="button" aria-label="Fermer" onClick={onFermer} className="absolute inset-0 bg-black/60" />
      <div className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-slate-900 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl">
        <h2 className="mb-4 text-lg font-semibold">{titre}</h2>
        {children}
      </div>
    </div>
  );
}

function ChoixCouleur({ valeur, onChange, avecDefaut }: { valeur: string; onChange: (c: string) => void; avecDefaut?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {avecDefaut && (
        <button
          type="button"
          onClick={() => onChange("")}
          className={`rounded-full border px-3 py-1 text-sm ${valeur === "" ? "border-white" : "border-slate-700 text-slate-400"}`}
        >
          Comme la timeline
        </button>
      )}
      {(Object.keys(COULEURS) as Couleur[]).map((k) => (
        <button
          key={k}
          type="button"
          aria-label={COULEURS[k].nom}
          aria-pressed={valeur === k}
          onClick={() => onChange(k)}
          className={`size-8 rounded-full ${COULEURS[k].point} ${valeur === k ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900" : ""}`}
        />
      ))}
    </div>
  );
}

function BoutonSupprimer({ texte, onConfirmer }: { texte: string; onConfirmer: () => Promise<unknown> }) {
  const [confirme, setConfirme] = useState(false);
  const [enCours, setEnCours] = useState(false);
  if (!confirme) {
    return (
      <button type="button" onClick={() => setConfirme(true)} className="text-sm text-red-300">
        {texte}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-red-500/10 p-3">
      <p className="text-sm text-red-200">Sûre ? C&apos;est définitif.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setConfirme(false)} className="bouton-secondaire flex-1 py-2">
          Non
        </button>
        <button
          type="button"
          disabled={enCours}
          onClick={async () => {
            setEnCours(true);
            await onConfirmer();
            setEnCours(false);
          }}
          className="flex-1 rounded-xl bg-red-500 py-2 font-semibold text-white disabled:opacity-60"
        >
          {enCours ? "…" : "Oui, supprimer"}
        </button>
      </div>
    </div>
  );
}

type ValeursEvenement = { title: string; description: string; event_date: string; date_label: string; color: string };

function VoletEvenement({
  evenement,
  type,
  couleurTimeline,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: {
  evenement: Evenement | null;
  type: TypeTimeline;
  couleurTimeline: string;
  onFermer: () => void;
  onEnregistrer: (v: ValeursEvenement) => Promise<void>;
  onSupprimer?: () => Promise<void>;
}) {
  const [v, setV] = useState<ValeursEvenement>({
    title: evenement?.title ?? "",
    description: evenement?.description ?? "",
    event_date: evenement?.event_date ?? "",
    date_label: evenement?.date_label ?? "",
    color: evenement?.color ?? "",
  });
  const [enCours, setEnCours] = useState(false);
  const apercu = couleur(v.color, couleurTimeline);

  return (
    <VoletBas titre={evenement ? "Modifier l'événement" : "Nouvel événement"} onFermer={onFermer}>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!v.title.trim()) return;
          setEnCours(true);
          await onEnregistrer(v);
          setEnCours(false);
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Titre</span>
          <input
            required
            maxLength={200}
            autoFocus={!evenement}
            value={v.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
            className="champ"
          />
        </label>

        {type === "real" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-slate-300">Date (sert à ranger la frise)</span>
            <input
              type="date"
              value={v.event_date}
              onChange={(e) => setV({ ...v, event_date: e.target.value })}
              className="champ"
            />
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">
            {type === "real" ? "Date à afficher (facultatif)" : "Moment de l'histoire (facultatif)"}
          </span>
          <input
            maxLength={100}
            value={v.date_label}
            placeholder={type === "real" ? "Ex. : Été 1969" : "Ex. : An 302 de l'Empire"}
            onChange={(e) => setV({ ...v, date_label: e.target.value })}
            className="champ"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Description</span>
          <textarea
            rows={4}
            value={v.description}
            onChange={(e) => setV({ ...v, description: e.target.value })}
            className="champ resize-y"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Couleur</span>
          <ChoixCouleur valeur={v.color} onChange={(color) => setV({ ...v, color })} avecDefaut />
          <span className={`mt-1 h-1 w-16 rounded ${apercu.point}`} aria-hidden />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onFermer} className="bouton-secondaire flex-1">
            Annuler
          </button>
          <button type="submit" disabled={enCours} className="bouton-principal flex-1">
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>

        {onSupprimer && <BoutonSupprimer texte="Supprimer cet événement" onConfirmer={onSupprimer} />}
      </form>
    </VoletBas>
  );
}

function VoletTimeline({
  timeline,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: {
  timeline: Timeline;
  onFermer: () => void;
  onEnregistrer: (v: Pick<Timeline, "title" | "description" | "kind" | "color">) => Promise<void>;
  onSupprimer: () => Promise<boolean>;
}) {
  const [v, setV] = useState({
    title: timeline.title,
    description: timeline.description ?? "",
    kind: timeline.kind,
    color: timeline.color,
  });
  const [enCours, setEnCours] = useState(false);

  return (
    <VoletBas titre="Ma timeline" onFermer={onFermer}>
      <form
        className="flex flex-col gap-4"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!v.title.trim()) return;
          setEnCours(true);
          await onEnregistrer(v);
          setEnCours(false);
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Titre</span>
          <input required maxLength={200} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className="champ" />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Description</span>
          <textarea rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} className="champ resize-y" />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Type d&apos;histoire</span>
          <div className="flex gap-2">
            {(
              [
                ["real", "Vraie (par date)"],
                ["fiction", "Inventée (ordre libre)"],
              ] as const
            ).map(([k, nom]) => (
              <button
                key={k}
                type="button"
                aria-pressed={v.kind === k}
                onClick={() => setV({ ...v, kind: k })}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm ${v.kind === k ? "border-violet-400 text-white" : "border-slate-700 text-slate-400"}`}
              >
                {nom}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Couleur</span>
          <ChoixCouleur valeur={v.color} onChange={(color) => setV({ ...v, color })} />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onFermer} className="bouton-secondaire flex-1">
            Annuler
          </button>
          <button type="submit" disabled={enCours} className="bouton-principal flex-1">
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>

        <BoutonSupprimer texte="Supprimer toute la timeline" onConfirmer={onSupprimer} />
      </form>
    </VoletBas>
  );
}
