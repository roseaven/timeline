"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BoutonRetour } from "@/components/bouton-retour";
import { COULEURS, couleur, type Couleur } from "@/lib/couleurs";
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
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  MOIS,
  dateAffichee,
  depuisSaisie,
  texteDate,
  trier,
  versSaisie,
  type ColonnesDate,
  type SaisieDate,
} from "@/lib/dates";
import {
  CHAMPS_EVENEMENT,
  CHAMPS_IMAGE,
  CHAMPS_TIMELINE,
  type Evenement,
  type ImageEvenement,
  type Precision,
  type Timeline,
  type TypeTimeline,
} from "@/lib/types";
import {
  BUCKET_IMAGES,
  DUREE_LIEN_SECONDES,
  MAX_IMAGES_PAR_EVENEMENT,
  cheminImage,
  compresser,
} from "@/lib/images";

// Ce qui est ouvert dans le volet du bas.
type Volet =
  | { type: "evenement"; evenement: EvAff | null; position: number }
  | { type: "menu"; evenement: EvAff } // appui long sur un événement
  | { type: "fiche"; evenement: EvAff } // « Consulter »
  | { type: "supprimer"; evenement: EvAff }
  | { type: "relier"; evenement: EvAff } // relier cet événement à une autre timeline
  | { type: "choisirRelie"; position: number } // relier ici un événement existant
  | { type: "timeline" }
  | null;

// Une timeline qui part d'un événement (sous-timeline).
export type SousTimeline = { id: string; title: string; parent_event_id: string };
// Un événement d'une autre timeline relié à celle-ci.
export type Lien = { id: string; event_id: string; position: number };
// Un de mes événements qui apparaît aussi dans une autre timeline.
export type Apparition = { event_id: string; timeline_id: string };
export type MaTimeline = { id: string; title: string; kind: TypeTimeline };
// Événement tel qu'affiché : `lien` est rempli s'il vient d'une autre timeline.
type EvAff = Evenement & { lien: Lien | null };
// Pour une sous-timeline : d'où elle part.
export type Parent = { timelineId: string; timelineTitre: string; evenementTitre: string };

export function Editeur({
  timelineInitiale,
  evenementsInitiaux,
  imagesInitiales,
  userId,
  estMaVie,
  lectureSeule,
  sousTimelines,
  liensInitiaux,
  reliesInitiaux,
  apparitionsInitiales,
  titres: titresInitiaux,
  mesTimelines,
  parent,
  nomAuteur,
}: {
  timelineInitiale: Timeline;
  evenementsInitiaux: Evenement[];
  imagesInitiales: ImageEvenement[];
  userId: string;
  estMaVie: boolean;
  lectureSeule: boolean; // timeline partagée par quelqu'un d'autre
  sousTimelines: SousTimeline[];
  liensInitiaux: Lien[];
  reliesInitiaux: Evenement[];
  apparitionsInitiales: Apparition[];
  titres: Record<string, string>;
  mesTimelines: MaTimeline[];
  parent: Parent | null;
  nomAuteur: string | null;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [timeline, setTimeline] = useState(timelineInitiale);
  const [evenements, setEvenements] = useState(evenementsInitiaux);
  const [liens, setLiens] = useState(liensInitiaux);
  const [relies, setRelies] = useState(reliesInitiaux);
  const [apparitions, setApparitions] = useState(apparitionsInitiales);
  const [info, setInfo] = useState<{ texte: string; lien: string } | null>(null);
  // Titres des timelines (pour « de Tapioca », « aussi dans … »).
  const titres: Record<string, string> = {
    ...titresInitiaux,
    ...Object.fromEntries(mesTimelines.map((t) => [t.id, t.title])),
  };
  const [volet, setVolet] = useState<Volet>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [images, setImages] = useState(imagesInitiales);
  const [visionneuse, setVisionneuse] = useState<{ images: ImageEvenement[]; index: number } | null>(null);

  // Images de chaque événement, dans l'ordre.
  const imagesDe = (id: string) => images.filter((i) => i.event_id === id).sort((a, b) => a.position - b.position);
  // Sous-timelines de chaque événement.
  // (sans la timeline affichée : une sous-timeline contient son événement parent).
  const sousDe = (id: string) => sousTimelines.filter((t) => t.parent_event_id === id && t.id !== timeline.id);

  // Clic simple : ouvre la sous-timeline s'il y en a une (le menu s'il y en a plusieurs), sinon rien.
  function clicSimple(e: EvAff) {
    const sous = sousDe(e.id);
    if (sous.length === 1) router.push(`/t/${sous[0].id}`);
    else if (sous.length > 1) setVolet({ type: "menu", evenement: e });
  }

  // Mes événements + ceux reliés depuis d'autres timelines (à la place choisie pour le lien).
  const affiches: EvAff[] = [
    ...evenements.map((e) => ({ ...e, lien: null })),
    ...liens.flatMap((l) => {
      const e = relies.find((r) => r.id === l.event_id);
      return e ? [{ ...e, position: l.position, lien: l }] : [];
    }),
  ];
  const tries = trier(affiches, timeline.kind);
  // Les autres timelines où apparaît un événement (hors celle-ci).
  const aussiDans = (e: EvAff) =>
    [e.lien ? e.timeline_id : null, ...apparitions.filter((a) => a.event_id === e.id).map((a) => a.timeline_id)]
      .filter((id): id is string => !!id && id !== timeline.id);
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
      ...valeurs.date,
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
    // Un événement relié se modifie aussi (c'est le même partout).
    if (existant) setRelies((liste) => liste.map((e) => (e.id === existant.id ? (data as Evenement) : e)));
    const okLiens = await enregistrerAussiDans(data as Evenement, valeurs.aussiDans);
    const okImages = await enregistrerImages((data as Evenement).id, (data as Evenement).timeline_id, valeurs.images);
    return okLiens && okImages;
  }

  // « Apparaît aussi dans » : ajoute ou retire les liens vers les autres timelines.
  async function enregistrerAussiDans(e: Evenement, voulues: string[]) {
    const actuelles = apparitions
      .filter((a) => a.event_id === e.id && a.timeline_id !== timeline.id && a.timeline_id !== e.timeline_id)
      .map((a) => a.timeline_id);
    const aAjouter = voulues.filter((id) => !actuelles.includes(id));
    const aRetirer = actuelles.filter((id) => !voulues.includes(id));
    let ok = true;
    if (aRetirer.length) {
      const { error } = await supabase.from("timeline_event_links").delete().eq("event_id", e.id).in("timeline_id", aRetirer);
      if (error) ok = false;
      else setApparitions((l) => l.filter((a) => !(a.event_id === e.id && aRetirer.includes(a.timeline_id))));
    }
    for (const cible of aAjouter) {
      const position = await positionFinDe(cible);
      const { error } = await supabase.from("timeline_event_links").insert({ timeline_id: cible, event_id: e.id, position });
      if (error) ok = false;
      else setApparitions((l) => [...l, { event_id: e.id, timeline_id: cible }]);
    }
    if (!ok) setErreur("L'événement est enregistré, mais certains liens vers d'autres timelines ont échoué. Réessaie.");
    return ok;
  }

  // Applique le brouillon d'images du volet : retire celles qu'on a enlevées,
  // puis compresse et envoie les nouvelles.
  async function enregistrerImages(eventId: string, timelineIdEvenement: string, brouillon: BrouillonImages) {
    let ok = true;
    if (brouillon.aRetirer.length) {
      const chemins = brouillon.aRetirer.map((i) => i.path);
      const { error } = await supabase.from("timeline_event_images").delete().in("id", brouillon.aRetirer.map((i) => i.id));
      if (error) ok = false;
      else {
        await supabase.storage.from(BUCKET_IMAGES).remove(chemins);
        setImages((liste) => liste.filter((i) => !chemins.includes(i.path)));
      }
    }
    let position = Math.max(0, ...brouillon.gardees.map((i) => i.position));
    for (const fichier of brouillon.aAjouter) {
      try {
        const blob = await compresser(fichier.fichier);
        // Dossier de la timeline où l'événement est rangé (même s'il est affiché ici par un lien).
        const chemin = cheminImage(userId, timelineIdEvenement, eventId);
        const envoi = await supabase.storage
          .from(BUCKET_IMAGES)
          .upload(chemin, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (envoi.error) throw envoi.error;
        position += 1;
        const { data, error } = await supabase
          .from("timeline_event_images")
          .insert({ event_id: eventId, path: chemin, position })
          .select(CHAMPS_IMAGE)
          .single();
        if (error || !data) {
          await supabase.storage.from(BUCKET_IMAGES).remove([chemin]);
          throw error;
        }
        const lien = await supabase.storage.from(BUCKET_IMAGES).createSignedUrl(chemin, DUREE_LIEN_SECONDES);
        setImages((liste) => [...liste, { ...(data as Omit<ImageEvenement, "url">), url: lien.data?.signedUrl ?? "" }]);
      } catch {
        ok = false;
      }
    }
    if (!ok) setErreur("Certaines images n'ont pas pu être enregistrées. Réessaie (connexion ou photo trop lourde ?).");
    return ok;
  }

  async function supprimerEvenement(e: EvAff) {
    setErreur(null);
    if (e.lien) {
      // Événement relié : on retire seulement le lien, l'événement reste dans sa timeline.
      const lienId = e.lien.id;
      const { error } = await supabase.from("timeline_event_links").delete().eq("id", lienId);
      if (error) {
        setErreur("Le retrait a échoué. Réessaie.");
        return false;
      }
      setLiens((liste) => liste.filter((l) => l.id !== lienId));
      return true;
    }
    const chemins = imagesDe(e.id).map((i) => i.path);
    const { error } = await supabase.from("timeline_events").delete().eq("id", e.id);
    if (error) {
      setErreur("La suppression a échoué. Réessaie.");
      return false;
    }
    // Les lignes d'images partent avec l'événement ; on efface aussi les fichiers.
    if (chemins.length) await supabase.storage.from(BUCKET_IMAGES).remove(chemins);
    setEvenements((liste) => liste.filter((x) => x.id !== e.id));
    setImages((liste) => liste.filter((i) => i.event_id !== e.id));
    return true;
  }

  // Glisser-déposer : on donne à l'événement déplacé une position
  // entre ses deux nouveaux voisins (un seul enregistrement).
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function deposer({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const depart = tries.findIndex((e) => e.id === active.id);
    const arrivee = tries.findIndex((e) => e.id === over.id);
    if (depart < 0 || arrivee < 0) return;
    const nouvelOrdre = arrayMove(tries, depart, arrivee);
    const avant = nouvelOrdre[arrivee - 1]?.position;
    const apres = nouvelOrdre[arrivee + 1]?.position;
    const position =
      avant === undefined ? apres! - 1 : apres === undefined ? avant + 1 : (avant + apres) / 2;
    const id = String(active.id);
    const ancienne = tries[depart].position;
    const lien = tries[depart].lien;
    if (lien) {
      // Événement relié : sa place ici est enregistrée sur le lien.
      setLiens((liste) => liste.map((l) => (l.id === lien.id ? { ...l, position } : l)));
      const { error } = await supabase.from("timeline_event_links").update({ position }).eq("id", lien.id);
      if (error) {
        setLiens((liste) => liste.map((l) => (l.id === lien.id ? { ...l, position: ancienne } : l)));
        setErreur("Le déplacement n'a pas été enregistré. Réessaie.");
      }
      return;
    }
    setEvenements((liste) => liste.map((e) => (e.id === id ? { ...e, position } : e)));
    const { error } = await supabase.from("timeline_events").update({ position }).eq("id", id);
    if (error) {
      setEvenements((liste) => liste.map((e) => (e.id === id ? { ...e, position: ancienne } : e)));
      setErreur("Le déplacement n'a pas été enregistré. Réessaie.");
    }
  }

  // Place à la fin d'une timeline (pour un événement qu'on y relie).
  async function positionFinDe(timelineId: string) {
    const [{ data: ev }, { data: li }] = await Promise.all([
      supabase.from("timeline_events").select("position").eq("timeline_id", timelineId).order("position", { ascending: false }).limit(1),
      supabase.from("timeline_event_links").select("position").eq("timeline_id", timelineId).order("position", { ascending: false }).limit(1),
    ]);
    return Math.max(0, ev?.[0]?.position ?? 0, li?.[0]?.position ?? 0) + 1;
  }

  // Relie un événement à une autre timeline (existante).
  async function relierA(e: EvAff, cible: string) {
    setErreur(null);
    const position = await positionFinDe(cible);
    const { error } = await supabase.from("timeline_event_links").insert({ timeline_id: cible, event_id: e.id, position });
    if (error) {
      setErreur("Le lien n'a pas pu être créé. Réessaie.");
      return false;
    }
    setApparitions((liste) => [...liste, { event_id: e.id, timeline_id: cible }]);
    setInfo({ texte: `« ${e.title} » apparaît maintenant aussi dans « ${titres[cible] ?? "l'autre timeline"} ».`, lien: `/t/${cible}` });
    return true;
  }

  // Crée une nouvelle timeline qui démarre avec cet événement.
  async function relierANouvelle(e: EvAff, titre: string) {
    setErreur(null);
    const kind = mesTimelines.find((t) => t.id === e.timeline_id)?.kind ?? timeline.kind;
    const { data, error } = await supabase
      .from("timeline_timelines")
      // Comme à la création : une histoire vraie est rattachée à « Ma vie » par défaut.
      .insert({ title: titre.trim().slice(0, 200), kind, attached_to_life: kind === "real" })
      .select("id")
      .single();
    if (error || !data) {
      setErreur("La création a échoué. Réessaie.");
      return false;
    }
    const lien = await supabase.from("timeline_event_links").insert({ timeline_id: data.id, event_id: e.id, position: 1 });
    if (lien.error) {
      setErreur("La timeline est créée, mais le lien a échoué. Relie l'événement depuis le menu.");
      return false;
    }
    router.push(`/t/${data.id}`);
    return true;
  }

  // Relie ici un événement existant d'une autre timeline.
  async function relierIci(ev: Evenement, position: number) {
    setErreur(null);
    const { data, error } = await supabase
      .from("timeline_event_links")
      .insert({ timeline_id: timeline.id, event_id: ev.id, position })
      .select("id, event_id, position")
      .single();
    if (error || !data) {
      setErreur("Le lien n'a pas pu être créé. Réessaie.");
      return false;
    }
    setRelies((liste) => [...liste.filter((r) => r.id !== ev.id), ev]);
    setLiens((liste) => [...liste, data as Lien]);
    // Ses images, pour les afficher ici aussi.
    const { data: lignes } = await supabase.from("timeline_event_images").select(CHAMPS_IMAGE).eq("event_id", ev.id).order("position");
    if (lignes?.length) {
      const { data: urls } = await supabase.storage.from(BUCKET_IMAGES).createSignedUrls(lignes.map((i) => i.path), DUREE_LIEN_SECONDES);
      const urlDe = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
      setImages((liste) => [
        ...liste.filter((i) => i.event_id !== ev.id),
        ...lignes.map((i) => ({ ...(i as Omit<ImageEvenement, "url">), url: urlDe.get(i.path) ?? "" })),
      ]);
    }
    return true;
  }

  async function enregistrerTimeline(valeurs: ValeursTimeline) {
    setErreur(null);
    const { data, error } = await supabase
      .from("timeline_timelines")
      .update({
        title: valeurs.title.trim().slice(0, 200),
        description: valeurs.description?.trim() || null,
        kind: valeurs.kind,
        color: valeurs.color,
        // Seule une histoire vraie peut devenir une branche de « Ma vie ».
        attached_to_life: valeurs.kind === "real" && !estMaVie && valeurs.attached_to_life,
        shared: valeurs.shared,
      })
      .eq("id", timeline.id)
      .select(CHAMPS_TIMELINE)
      .single();
    if (error || !data) {
      setErreur("L'enregistrement a échoué. Réessaie.");
      return false;
    }
    setTimeline(data as Timeline);
    return true;
  }

  async function supprimerTimeline() {
    const chemins = images.map((i) => i.path);
    const { error } = await supabase.from("timeline_timelines").delete().eq("id", timeline.id);
    if (error) {
      setErreur("La suppression a échoué. Réessaie.");
      return false;
    }
    if (chemins.length) await supabase.storage.from(BUCKET_IMAGES).remove(chemins);
    router.replace("/"); // la timeline supprimée ne doit pas rester dans l'historique
    router.refresh();
    return true;
  }

  return (
    <>
      <header className="flex flex-col gap-3">
        <BoutonRetour secours={lectureSeule ? `/communaute/${timeline.owner_id}` : "/"}>Retour</BoutonRetour>
        {parent && (
          <Link href={`/t/${parent.timelineId}`} className="self-start text-sm text-slate-400">
            ↖ Sous-timeline de <span className="text-slate-200">{parent.timelineTitre}</span> ›{" "}
            <span className="text-slate-200">{parent.evenementTitre}</span>
          </Link>
        )}
        {lectureSeule ? (
          <div className="flex flex-col items-start gap-1">
            <h1 className="text-2xl font-semibold">{timeline.title}</h1>
            {timeline.description && <p className="text-slate-400">{timeline.description}</p>}
            <span className="text-sm text-slate-400">👥 Partagée par {nomAuteur} · lecture seule</span>
          </div>
        ) : (
          <button type="button" onClick={() => setVolet({ type: "timeline" })} className="flex flex-col items-start gap-1 text-left">
            <h1 className="text-2xl font-semibold">
              {timeline.title} <span className="text-base text-slate-500">✎</span>
            </h1>
            {timeline.description && <p className="text-slate-400">{timeline.description}</p>}
            <span className={`text-sm ${c.texte}`}>
              {timeline.kind === "fiction" ? "Histoire inventée · ordre libre" : "Histoire vraie · rangée par date"}
              {timeline.shared && " · 👥 partagée"}
            </span>
          </button>
        )}
      </header>

      {erreur && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          {erreur}
        </p>
      )}

      {info && (
        <p role="status" className="flex items-start gap-3 rounded-xl bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
          <span className="flex-1">
            {info.texte}{" "}
            <Link href={info.lien} className="underline">
              Voir
            </Link>
          </span>
          <button type="button" onClick={() => setInfo(null)} aria-label="Fermer le message" className="text-emerald-300">
            ✕
          </button>
        </p>
      )}

      {tries.length === 0 && lectureSeule ? (
        <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-400">
          Cette timeline est encore vide.
        </p>
      ) : tries.length === 0 ? (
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
        <DndContext id={`frise-${timeline.id}`} sensors={capteurs} collisionDetection={closestCenter} onDragEnd={deposer}>
          <SortableContext items={tries.map((e) => e.id)} strategy={verticalListSortingStrategy}>
            <ol className="relative flex flex-col">
              {/* La ligne du temps */}
              <span aria-hidden className={`absolute bottom-0 left-[11px] top-0 w-0.5 ${c.point} opacity-40 md:left-1/2 md:-ml-px`} />

              {!lectureSeule && (
                <BoutonInserer
                  fiction={timeline.kind === "fiction"}
                  onClick={() => setVolet({ type: "evenement", evenement: null, position: positionApres(-1) })}
                />
              )}

              {tries.map((e, i) => (
                <ElementFrise
                  key={e.id}
                  evenement={e}
                  gauche={i % 2 === 0}
                  couleurTimeline={timeline.color}
                  deplacable={!lectureSeule && timeline.kind === "fiction" && tries.length > 1}
                  modifiable={!lectureSeule}
                  images={imagesDe(e.id)}
                  sous={sousDe(e.id)}
                  origine={e.lien ? (titres[e.timeline_id] ?? "une autre timeline") : null}
                  aussiDans={(e.lien ? aussiDans(e).filter((id) => id !== e.timeline_id) : aussiDans(e)).map((id) => titres[id] ?? "…")}
                  onVoirImages={() => setVisionneuse({ images: imagesDe(e.id), index: 0 })}
                  onClic={() => clicSimple(e)}
                  onAppuiLong={() => setVolet({ type: "menu", evenement: e })}
                  onInserer={() => setVolet({ type: "evenement", evenement: null, position: positionApres(i) })}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      {volet?.type === "evenement" && (
        <VoletEvenement
          key={volet.evenement?.id ?? "nouveau"}
          evenement={volet.evenement}
          type={timeline.kind}
          couleurTimeline={timeline.color}
          imagesExistantes={volet.evenement ? imagesDe(volet.evenement.id) : []}
          estRelie={!!volet.evenement?.lien}
          autresTimelines={mesTimelines.filter((t) => t.id !== timeline.id && t.id !== volet.evenement?.timeline_id)}
          aussiDansInitial={volet.evenement ? aussiDans(volet.evenement).filter((id) => id !== volet.evenement!.timeline_id) : []}
          origine={volet.evenement?.lien ? (titres[volet.evenement.timeline_id] ?? null) : null}
          onRelierExistant={
            volet.evenement ? undefined : () => setVolet({ type: "choisirRelie", position: volet.position })
          }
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

      {volet?.type === "menu" && (
        <MenuEvenement
          evenement={volet.evenement}
          sous={sousDe(volet.evenement.id)}
          modifiable={!lectureSeule}
          onFermer={() => setVolet(null)}
          onAcceder={(id) => router.push(`/t/${id}`)}
          onCreerSous={() => router.push(`/nouvelle?parent=${volet.evenement.id}`)}
          onConsulter={() => setVolet({ type: "fiche", evenement: volet.evenement })}
          onEditer={() => setVolet({ type: "evenement", evenement: volet.evenement, position: volet.evenement.position })}
          onSupprimer={() => setVolet({ type: "supprimer", evenement: volet.evenement })}
          onRelier={() => setVolet({ type: "relier", evenement: volet.evenement })}
          origine={volet.evenement.lien ? { id: volet.evenement.timeline_id, titre: titres[volet.evenement.timeline_id] ?? "sa timeline" } : null}
          onOrigine={() => router.push(`/t/${volet.evenement.timeline_id}`)}
        />
      )}

      {volet?.type === "relier" && (
        <VoletRelier
          evenement={volet.evenement}
          timelines={mesTimelines.filter(
            (t) => t.id !== volet.evenement.timeline_id && t.id !== timeline.id && !aussiDans(volet.evenement).includes(t.id),
          )}
          onFermer={() => setVolet(null)}
          onRelier={async (cible) => {
            if (await relierA(volet.evenement, cible)) setVolet(null);
          }}
          onNouvelle={async (titre) => {
            if (await relierANouvelle(volet.evenement, titre)) setVolet(null);
          }}
        />
      )}

      {volet?.type === "choisirRelie" && (
        <VoletChoisirRelie
          userId={userId}
          timelineId={timeline.id}
          dejaIci={tries.map((e) => e.id)}
          titres={titres}
          kindDe={(id) => mesTimelines.find((t) => t.id === id)?.kind ?? "real"}
          onFermer={() => setVolet(null)}
          onChoisir={async (ev) => {
            if (await relierIci(ev, volet.position)) setVolet(null);
          }}
        />
      )}

      {volet?.type === "fiche" && (
        <FicheEvenement
          evenement={volet.evenement}
          couleurTimeline={timeline.color}
          images={imagesDe(volet.evenement.id)}
          sous={sousDe(volet.evenement.id)}
          modifiable={!lectureSeule}
          onFermer={() => setVolet(null)}
          onVoirImage={(index) => setVisionneuse({ images: imagesDe(volet.evenement.id), index })}
          onEditer={() => setVolet({ type: "evenement", evenement: volet.evenement, position: volet.evenement.position })}
        />
      )}

      {volet?.type === "supprimer" && (
        <VoletBas
          titre={volet.evenement.lien ? `Retirer « ${volet.evenement.title} » de cette timeline ?` : `Supprimer « ${volet.evenement.title} » ?`}
          onFermer={() => setVolet(null)}
        >
          <div className="flex flex-col gap-4">
            {volet.evenement.lien ? (
              <p className="text-sm text-slate-300">
                Il reste dans « {titres[volet.evenement.timeline_id] ?? "sa timeline"} » : seul le lien avec celle-ci est retiré.
              </p>
            ) : (
            <p className="text-sm text-slate-300">
              C&apos;est définitif{imagesDe(volet.evenement.id).length > 0 && ", ses images seront effacées aussi"}.
              {sousDe(volet.evenement.id).length > 0 &&
                " Sa sous-timeline n'est pas supprimée : elle devient simplement une timeline indépendante."}
              {aussiDans(volet.evenement).length > 0 && " Il disparaîtra aussi des timelines où il est relié."}
            </p>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={() => setVolet(null)} className="bouton-secondaire flex-1">
                Non
              </button>
              <BoutonConfirmer
                texte={volet.evenement.lien ? "Oui, retirer" : undefined}
                onConfirmer={async () => {
                  if (await supprimerEvenement(volet.evenement)) setVolet(null);
                }}
              />
            </div>
          </div>
        </VoletBas>
      )}

      {visionneuse && (
        <Visionneuse
          images={visionneuse.images}
          depart={visionneuse.index}
          onFermer={() => setVisionneuse(null)}
        />
      )}

      {volet?.type === "timeline" && (
        <VoletTimeline
          timeline={timeline}
          estMaVie={estMaVie}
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

// Un événement sur la frise. En fiction, la poignée ⠿ permet de le glisser
// à une autre place (sur téléphone : appuyer un court instant, puis glisser).
function ElementFrise({
  evenement: e,
  gauche,
  couleurTimeline,
  deplacable,
  modifiable,
  images,
  sous,
  origine,
  aussiDans,
  onVoirImages,
  onClic,
  onAppuiLong,
  onInserer,
}: {
  evenement: Evenement;
  gauche: boolean;
  couleurTimeline: string;
  deplacable: boolean;
  modifiable: boolean;
  images: ImageEvenement[];
  sous: SousTimeline[];
  origine: string | null; // événement relié : titre de sa timeline
  aussiDans: string[];
  onVoirImages: () => void;
  onClic: () => void;
  onAppuiLong: () => void;
  onInserer: () => void;
}) {
  const appuiLong = useAppuiLong(onAppuiLong);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: e.id,
    disabled: !deplacable,
  });
  const ce = couleur(e.color, couleurTimeline);
  const date = dateAffichee(e);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex flex-col ${isDragging ? "relative z-10 opacity-90" : ""}`}
    >
      <div className={`relative flex md:w-1/2 ${gauche ? "md:pr-8" : "md:ml-auto md:pl-8"}`}>
        {/* Le point sur la ligne */}
        <span
          aria-hidden
          className={`absolute left-[5px] top-5 size-3.5 rounded-full ring-4 ring-[var(--background)] ${ce.point} ${
            gauche ? "md:left-auto md:-right-[7px]" : "md:-left-[7px]"
          }`}
        />
        <div
          {...appuiLong}
          className={`ml-9 flex w-full select-none flex-col gap-3 rounded-2xl border-l-4 ${ce.bord} bg-slate-900/80 p-4 transition-transform [-webkit-touch-callout:none] active:scale-[0.99] md:ml-0 ${
            isDragging ? "shadow-2xl shadow-black/60 ring-1 ring-violet-400" : ""
          }`}
        >
          {images[0] && (
            <button
              type="button"
              onClick={onVoirImages}
              aria-label={`Voir ${images.length > 1 ? `les ${images.length} images` : "l'image"} de « ${e.title} »`}
              className="relative -mx-1 -mt-1 overflow-hidden rounded-xl"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire du stockage privé */}
              <img src={images[0].url} alt="" loading="lazy" draggable={false} className="aspect-video w-full bg-slate-800 object-cover" />
              {images.length > 1 && (
                <span className="absolute bottom-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold">
                  +{images.length - 1}
                </span>
              )}
            </button>
          )}
          <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={onClic}
            aria-label={sous.length ? `Ouvrir la sous-timeline de « ${e.title} »` : undefined}
            className={`flex flex-1 flex-col items-start gap-1 text-left ${sous.length ? "" : "cursor-default"}`}
          >
            {date && <span className={`text-sm font-medium ${ce.texte}`}>{date}</span>}
            <span className="font-semibold">{e.title}</span>
            {e.description && <span className="whitespace-pre-line text-sm text-slate-300">{e.description}</span>}
            {(origine || aussiDans.length > 0) && (
              <span className="text-xs text-slate-400">
                🔗 {origine ? `Relié depuis « ${origine} »` : ""}
                {origine && aussiDans.length > 0 ? " · " : ""}
                {aussiDans.length > 0 ? `aussi dans ${aussiDans.map((t) => `« ${t} »`).join(", ")}` : ""}
              </span>
            )}
            {sous.length > 0 && (
              <span className={`mt-1 rounded-full border ${ce.bord} px-2.5 py-0.5 text-xs text-slate-200`}>
                ↳ {sous.length === 1 ? sous[0].title : `${sous.length} sous-timelines`} ›
              </span>
            )}
          </button>
          {deplacable && (
            // La poignée ne déclenche pas l'appui long (elle sert à glisser).
            <span onPointerDown={(ev) => ev.stopPropagation()} onContextMenu={(ev) => ev.stopPropagation()} className="contents">
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`Déplacer « ${e.title} »`}
              className="-mr-2 -mt-1 flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-xl text-slate-500 active:cursor-grabbing active:bg-slate-800"
            >
              ⠿
            </button>
            </span>
          )}
          </div>
        </div>
      </div>
      {!isDragging && modifiable && <BoutonInserer fiction={deplacable} onClick={onInserer} />}
      {!modifiable && <div className="h-4" />}
    </li>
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

type NouvelleImage = { cle: string; fichier: File; apercu: string };
type BrouillonImages = { gardees: ImageEvenement[]; aRetirer: ImageEvenement[]; aAjouter: NouvelleImage[] };
type ValeursEvenement = {
  title: string;
  description: string;
  date_label: string;
  color: string;
  date: ColonnesDate;
  images: BrouillonImages;
  aussiDans: string[]; // autres timelines où l'événement apparaît aussi
};

const PRECISIONS: [Precision | "none", string][] = [
  ["day", "Jour"],
  ["month", "Mois"],
  ["year", "Année"],
  ["century", "Siècle"],
  ["none", "Aucune"],
];

function VoletEvenement({
  evenement,
  type,
  couleurTimeline,
  imagesExistantes,
  onRelierExistant,
  estRelie = false,
  autresTimelines,
  aussiDansInitial,
  origine = null,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: {
  evenement: Evenement | null;
  type: TypeTimeline;
  couleurTimeline: string;
  imagesExistantes: ImageEvenement[];
  onRelierExistant?: () => void;
  estRelie?: boolean; // vient d'une autre timeline : « supprimer » retire seulement le lien
  autresTimelines: MaTimeline[]; // où on peut aussi le faire apparaître
  aussiDansInitial: string[];
  origine?: string | null; // titre de sa timeline d'origine (événement relié)
  onFermer: () => void;
  onEnregistrer: (v: ValeursEvenement) => Promise<void>;
  onSupprimer?: () => Promise<void>;
}) {
  const [v, setV] = useState({
    title: evenement?.title ?? "",
    description: evenement?.description ?? "",
    date_label: evenement?.date_label ?? "",
    color: evenement?.color ?? "",
  });
  const [d, setD] = useState<SaisieDate>(() => versSaisie(evenement));
  const [erreurDate, setErreurDate] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  // Brouillon des images : rien n'est envoyé ni effacé avant « Enregistrer ».
  const [gardees, setGardees] = useState(imagesExistantes);
  const [nouvelles, setNouvelles] = useState<NouvelleImage[]>([]);
  const [aussiDans, setAussiDans] = useState<string[]>(aussiDansInitial);
  const colonnes = depuisSaisie(d);
  const apercuDate = "erreur" in colonnes ? null : texteDate(colonnes);
  const apercu = couleur(v.color, couleurTimeline);

  return (
    <VoletBas titre={evenement ? "Modifier l'événement" : "Nouvel événement"} onFermer={onFermer}>
      {onRelierExistant && (
        <button
          type="button"
          onClick={onRelierExistant}
          className="mb-4 w-full rounded-xl border border-dashed border-slate-600 px-4 py-3 text-left text-sm text-slate-200 active:bg-slate-800"
        >
          🔗 Plutôt relier un événement qui existe déjà dans une autre timeline
        </button>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!v.title.trim()) return;
          if ("erreur" in colonnes) {
            setErreurDate(colonnes.erreur);
            return;
          }
          setEnCours(true);
          await onEnregistrer({
            ...v,
            date: colonnes,
            images: {
              gardees,
              aRetirer: imagesExistantes.filter((i) => !gardees.some((g) => g.id === i.id)),
              aAjouter: nouvelles,
            },
            aussiDans,
          });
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
          <ChampsDate
            d={d}
            onChange={(nouvelle) => {
              setD(nouvelle);
              setErreurDate(null);
            }}
            apercu={apercuDate}
            erreur={erreurDate}
          />
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">
            {type === "real" ? "Texte à afficher à la place (facultatif)" : "Moment de l'histoire (facultatif)"}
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

        <ChampsImages
          gardees={gardees}
          nouvelles={nouvelles}
          onRetirerGardee={(id) => setGardees((l) => l.filter((i) => i.id !== id))}
          onRetirerNouvelle={(cle) => setNouvelles((l) => l.filter((n) => n.cle !== cle))}
          onAjouter={(fichiers) => setNouvelles((l) => [...l, ...fichiers])}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm text-slate-300">Couleur</span>
          <ChoixCouleur valeur={v.color} onChange={(color) => setV({ ...v, color })} avecDefaut />
          <span className={`mt-1 h-1 w-16 rounded ${apercu.point}`} aria-hidden />
        </div>

        {autresTimelines.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm text-slate-300">🔗 Apparaît aussi dans</legend>
            {origine && <p className="text-xs text-slate-500">Rangé à l&apos;origine dans « {origine} ».</p>}
            <div className="flex flex-wrap gap-2">
              {autresTimelines.map((t) => {
                const coche = aussiDans.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={coche}
                    onClick={() => setAussiDans((l) => (coche ? l.filter((x) => x !== t.id) : [...l, t.id]))}
                    className={`rounded-full border px-3 py-1.5 text-sm ${
                      coche ? "border-violet-400 bg-violet-500/20 text-violet-100" : "border-slate-700 text-slate-400"
                    }`}
                  >
                    {coche ? "✓ " : ""}
                    {t.title}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">Même événement, même titre et même description dans chaque timeline cochée.</p>
          </fieldset>
        )}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onFermer} className="bouton-secondaire flex-1">
            Annuler
          </button>
          <button type="submit" disabled={enCours} className="bouton-principal flex-1">
            {enCours ? (nouvelles.length ? "Envoi des images…" : "Enregistrement…") : "Enregistrer"}
          </button>
        </div>

        {onSupprimer && (
          <BoutonSupprimer texte={estRelie ? "Retirer de cette timeline" : "Supprimer cet événement"} onConfirmer={onSupprimer} />
        )}
      </form>
    </VoletBas>
  );
}

type ValeursTimeline = Pick<Timeline, "title" | "description" | "kind" | "color" | "attached_to_life" | "shared">;

function VoletTimeline({
  timeline,
  estMaVie,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: {
  timeline: Timeline;
  estMaVie: boolean;
  onFermer: () => void;
  onEnregistrer: (v: ValeursTimeline) => Promise<void>;
  onSupprimer: () => Promise<boolean>;
}) {
  const [v, setV] = useState({
    title: timeline.title,
    description: timeline.description ?? "",
    kind: timeline.kind,
    color: timeline.color,
    attached_to_life: timeline.attached_to_life,
    shared: timeline.shared,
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

        <label className="flex items-start gap-3 rounded-xl border border-slate-700 p-3 has-[:checked]:border-violet-400">
          <input
            type="checkbox"
            checked={v.shared}
            onChange={(e) => setV({ ...v, shared: e.target.checked })}
            className="mt-1 size-4 accent-violet-500"
          />
          <span>
            <span className="font-medium">👥 Partager avec la communauté</span>
            <span className="block text-sm text-slate-400">
              Les autres utilisateurs pourront la lire (avec ses images), mais pas la modifier.
            </span>
          </span>
        </label>

        {estMaVie ? (
          <p className="rounded-xl bg-violet-500/10 px-3 py-2 text-sm text-violet-200">
            👤 C&apos;est ta timeline « Ma vie » : les autres timelines s&apos;y rattachent comme des branches.
          </p>
        ) : (
          v.kind === "real" && (
            <label className="flex items-start gap-3 rounded-xl border border-slate-700 p-3 has-[:checked]:border-violet-400">
              <input
                type="checkbox"
                checked={v.attached_to_life}
                onChange={(e) => setV({ ...v, attached_to_life: e.target.checked })}
                className="mt-1 size-4 accent-violet-500"
              />
              <span>
                <span className="font-medium">Rattacher à ma timeline principale (Ma vie)</span>
                <span className="block text-sm text-slate-400">
                  Elle apparaît comme une branche sur ta page « Ma vie », du premier au dernier événement daté.
                </span>
              </span>
            </label>
          )
        )}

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

// Saisie d'une date souple : on choisit d'abord la précision,
// puis seuls les champs utiles s'affichent.
function ChampsDate({
  d,
  onChange,
  apercu,
  erreur,
}: {
  d: SaisieDate;
  onChange: (d: SaisieDate) => void;
  apercu: string | null;
  erreur: string | null;
}) {
  const avecMois = d.precision === "day" || d.precision === "month";
  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-slate-800 p-3">
      <legend className="px-1 text-sm text-slate-300">Date (sert à ranger la frise)</legend>

      <div className="flex flex-wrap gap-1.5">
        {PRECISIONS.map(([k, nom]) => (
          <button
            key={k}
            type="button"
            aria-pressed={d.precision === k}
            onClick={() => onChange({ ...d, precision: k })}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              d.precision === k ? "border-violet-400 bg-violet-500/20 text-white" : "border-slate-700 text-slate-400"
            }`}
          >
            {nom}
          </button>
        ))}
      </div>

      {d.precision !== "none" && (
        <>
          <div className="flex gap-2">
            {d.precision === "day" && (
              <input
                inputMode="numeric"
                aria-label="Jour"
                placeholder="Jour"
                maxLength={2}
                value={d.jour}
                onChange={(e) => onChange({ ...d, jour: e.target.value.replace(/\D/g, "") })}
                className="champ w-20"
              />
            )}
            {avecMois && (
              <select
                aria-label="Mois"
                value={d.mois}
                onChange={(e) => onChange({ ...d, mois: e.target.value })}
                className="champ flex-1"
              >
                <option value="">Mois</option>
                {MOIS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            )}
            {d.precision === "century" ? (
              <label className="flex flex-1 items-center gap-2">
                <input
                  inputMode="numeric"
                  aria-label="Siècle"
                  placeholder="15"
                  maxLength={3}
                  value={d.siecle}
                  onChange={(e) => onChange({ ...d, siecle: e.target.value.replace(/\D/g, "") })}
                  className="champ w-24"
                />
                <span className="text-slate-400">e siècle</span>
              </label>
            ) : (
              <input
                inputMode="numeric"
                aria-label="Année"
                placeholder="Année"
                maxLength={6}
                value={d.annee}
                onChange={(e) => onChange({ ...d, annee: e.target.value.replace(/\D/g, "") })}
                className={`champ ${d.precision === "year" ? "flex-1" : "w-28"}`}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={d.circa}
                onChange={(e) => onChange({ ...d, circa: e.target.checked })}
                className="size-4 accent-violet-500"
              />
              Date approximative (« vers »)
            </label>
          </div>

          {erreur ? (
            <p role="alert" className="text-sm text-red-300">
              {erreur}
            </p>
          ) : (
            apercu && <p className="text-sm text-slate-400">Affiché : <span className="text-slate-200">{apercu}</span></p>
          )}
        </>
      )}
    </fieldset>
  );
}

// Photos d'un événement dans le volet : vignettes, retrait, ajout (plusieurs à la fois).
function ChampsImages({
  gardees,
  nouvelles,
  onRetirerGardee,
  onRetirerNouvelle,
  onAjouter,
}: {
  gardees: ImageEvenement[];
  nouvelles: NouvelleImage[];
  onRetirerGardee: (id: string) => void;
  onRetirerNouvelle: (cle: string) => void;
  onAjouter: (fichiers: NouvelleImage[]) => void;
}) {
  const total = gardees.length + nouvelles.length;
  const place = MAX_IMAGES_PAR_EVENEMENT - total;

  // Libère les aperçus locaux quand le volet se ferme.
  const dernieres = useRef(nouvelles);
  useEffect(() => {
    dernieres.current = nouvelles;
  }, [nouvelles]);
  useEffect(() => () => dernieres.current.forEach((n) => URL.revokeObjectURL(n.apercu)), []);

  const vignettes = [
    ...gardees.map((i) => ({ cle: i.id, url: i.url, retirer: () => onRetirerGardee(i.id) })),
    ...nouvelles.map((n) => ({ cle: n.cle, url: n.apercu, retirer: () => onRetirerNouvelle(n.cle) })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-slate-300">
        Images <span className="text-slate-500">({total}/{MAX_IMAGES_PAR_EVENEMENT})</span>
      </span>
      {vignettes.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {vignettes.map((vgn) => (
            <li key={vgn.cle} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local ou lien temporaire */}
              <img src={vgn.url} alt="" className="aspect-square w-full rounded-xl bg-slate-800 object-cover" />
              <button
                type="button"
                onClick={vgn.retirer}
                aria-label="Retirer cette image"
                className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-black/75 text-sm"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {place > 0 && (
        <label className="bouton-secondaire flex cursor-pointer items-center justify-center gap-2 py-2.5 text-sm">
          <span aria-hidden>📷</span> Ajouter {total ? "d'autres images" : "des images"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              const fichiers = Array.from(e.target.files ?? [])
                .filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name))
                .slice(0, place)
                .map((fichier) => ({ cle: crypto.randomUUID(), fichier, apercu: URL.createObjectURL(fichier) }));
              onAjouter(fichiers);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {(nouvelles.length > 0 || gardees.length < total) && (
        <p className="text-xs text-slate-500">Les changements d&apos;images seront faits en touchant « Enregistrer ».</p>
      )}
    </div>
  );
}

// Grand affichage des images d'un événement, avec précédente / suivante.
function Visionneuse({ images, depart, onFermer }: { images: ImageEvenement[]; depart: number; onFermer: () => void }) {
  const [index, setIndex] = useState(depart);
  const image = images[index];

  useEffect(() => {
    function touche(e: KeyboardEvent) {
      if (e.key === "Escape") onFermer();
      if (e.key === "ArrowRight") setIndex((i) => Math.min(images.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    }
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [images.length, onFermer]);

  if (!image) return null;
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black/95" role="dialog" aria-modal aria-label="Images">
      <div className="flex items-center justify-between px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <span className="text-sm text-slate-400">
          {images.length > 1 ? `${index + 1} / ${images.length}` : ""}
        </span>
        <button type="button" onClick={onFermer} className="rounded-full bg-white/10 px-4 py-2 text-sm">
          Fermer
        </button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2 pb-[env(safe-area-inset-bottom)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire du stockage privé */}
        <img src={image.url} alt="" className="max-h-full max-w-full object-contain" />
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Image précédente"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
              className="absolute left-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-xl disabled:opacity-0"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Image suivante"
              disabled={index === images.length - 1}
              onClick={() => setIndex(index + 1)}
              className="absolute right-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-xl disabled:opacity-0"
            >
              ›
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Appui long (téléphone) ou clic droit (ordinateur) sur un événement.
// Après un appui long, le clic qui suit (au relâchement) est ignoré.
// ---------------------------------------------------------------------
function useAppuiLong(action: () => void, delai = 500) {
  const minuteur = useRef<number | null>(null);
  const depart = useRef<{ x: number; y: number } | null>(null);
  const declenche = useRef(false);
  const actionRef = useRef(action);
  useEffect(() => {
    actionRef.current = action;
  });

  function arreter() {
    if (minuteur.current !== null) window.clearTimeout(minuteur.current);
    minuteur.current = null;
  }
  function lancer() {
    declenche.current = true;
    arreter();
    navigator.vibrate?.(10);
    actionRef.current();
  }

  return {
    onPointerDown(ev: React.PointerEvent) {
      if (ev.button !== 0) return;
      declenche.current = false;
      depart.current = { x: ev.clientX, y: ev.clientY };
      arreter();
      minuteur.current = window.setTimeout(lancer, delai);
    },
    onPointerMove(ev: React.PointerEvent) {
      // Le doigt bouge (on fait défiler) : ce n'est pas un appui long.
      if (depart.current && Math.hypot(ev.clientX - depart.current.x, ev.clientY - depart.current.y) > 10) arreter();
    },
    onPointerUp: arreter,
    onPointerCancel: arreter,
    onTouchEnd(ev: React.TouchEvent) {
      // Après un appui long, le navigateur ne doit pas « cliquer » au relâchement
      // (sinon le clic tomberait sur le menu qui vient de s'ouvrir).
      if (declenche.current && ev.cancelable) ev.preventDefault();
    },
    onPointerLeave: arreter,
    onContextMenu(ev: React.MouseEvent) {
      ev.preventDefault();
      if (!declenche.current) lancer();
    },
    onClickCapture(ev: React.MouseEvent) {
      if (declenche.current) {
        ev.preventDefault();
        ev.stopPropagation();
        declenche.current = false;
      }
    },
  };
}

function BoutonMenu({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left active:bg-slate-800 ${
        danger ? "text-red-300" : "text-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

// Menu de l'appui long : Accéder / Consulter / Éditer / Supprimer.
function MenuEvenement({
  evenement: e,
  sous,
  modifiable,
  onFermer,
  onAcceder,
  onCreerSous,
  onConsulter,
  onEditer,
  onSupprimer,
  onRelier,
  origine,
  onOrigine,
}: {
  evenement: EvAff;
  sous: SousTimeline[];
  modifiable: boolean;
  onRelier: () => void;
  origine: { id: string; titre: string } | null;
  onOrigine: () => void;
  onFermer: () => void;
  onAcceder: (id: string) => void;
  onCreerSous: () => void;
  onConsulter: () => void;
  onEditer: () => void;
  onSupprimer: () => void;
}) {
  return (
    <VoletBas titre={e.title} onFermer={onFermer}>
      <div className="-mx-2 flex flex-col divide-y divide-slate-800">
        {sous.map((t) => (
          <BoutonMenu key={t.id} onClick={() => onAcceder(t.id)}>
            <span aria-hidden>↳</span> Accéder à la timeline « {sous.length === 1 ? e.title : t.title} »
          </BoutonMenu>
        ))}
        {sous.length === 0 && modifiable && (
          <BoutonMenu onClick={onCreerSous}>
            <span aria-hidden>＋</span> Créer une sous-timeline
          </BoutonMenu>
        )}
        <BoutonMenu onClick={onConsulter}>
          <span aria-hidden>👁</span> Consulter
        </BoutonMenu>
        {origine && (
          <BoutonMenu onClick={onOrigine}>
            <span aria-hidden>↗</span> Voir dans « {origine.titre} »
          </BoutonMenu>
        )}
        {modifiable && (
          <>
            <BoutonMenu onClick={onEditer}>
              <span aria-hidden>✎</span> Éditer
            </BoutonMenu>
            <BoutonMenu onClick={onRelier}>
              <span aria-hidden>🔗</span> Relier à une autre timeline
            </BoutonMenu>
            <BoutonMenu onClick={onSupprimer} danger>
              <span aria-hidden>{e.lien ? "✂" : "🗑"}</span> {e.lien ? "Retirer de cette timeline" : "Supprimer"}
            </BoutonMenu>
          </>
        )}
      </div>
    </VoletBas>
  );
}

// « Consulter » : la fiche complète de l'événement.
function FicheEvenement({
  evenement: e,
  couleurTimeline,
  images,
  sous,
  modifiable,
  onFermer,
  onVoirImage,
  onEditer,
}: {
  evenement: Evenement;
  couleurTimeline: string;
  images: ImageEvenement[];
  sous: SousTimeline[];
  modifiable: boolean;
  onFermer: () => void;
  onVoirImage: (index: number) => void;
  onEditer: () => void;
}) {
  const ce = couleur(e.color, couleurTimeline);
  const date = dateAffichee(e);
  return (
    <VoletBas titre={e.title} onFermer={onFermer}>
      <div className="flex flex-col gap-4">
        <p className={`text-sm font-medium ${ce.texte}`}>{date || "Sans date"}</p>
        {e.description ? (
          <p className="whitespace-pre-line text-slate-200">{e.description}</p>
        ) : (
          <p className="text-sm text-slate-500">Pas de description.</p>
        )}
        {images.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => onVoirImage(i)}
                aria-label={`Voir l'image ${i + 1}`}
                className="overflow-hidden rounded-xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- lien temporaire du stockage privé */}
                <img src={img.url} alt="" loading="lazy" className="aspect-square w-full bg-slate-800 object-cover" />
              </button>
            ))}
          </div>
        )}
        {sous.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-sm text-slate-400">Sous-timeline{sous.length > 1 && "s"}</span>
            {sous.map((t) => (
              <Link key={t.id} href={`/t/${t.id}`} className={`rounded-xl border-l-4 ${ce.bord} bg-slate-800/60 px-4 py-3`}>
                ↳ {t.title} ›
              </Link>
            ))}
          </div>
        )}
        <div className="flex gap-3">
          <button type="button" onClick={onFermer} className="bouton-secondaire flex-1">
            Fermer
          </button>
          {modifiable && (
            <button type="button" onClick={onEditer} className="bouton-principal flex-1">
              ✎ Éditer
            </button>
          )}
        </div>
      </div>
    </VoletBas>
  );
}

function BoutonConfirmer({ onConfirmer, texte = "Oui, supprimer" }: { onConfirmer: () => Promise<unknown>; texte?: string }) {
  const [enCours, setEnCours] = useState(false);
  return (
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
      {enCours ? "…" : texte}
    </button>
  );
}

// « Relier à une autre timeline » : une timeline existante, ou une nouvelle qui démarre avec cet événement.
function VoletRelier({
  evenement: e,
  timelines,
  onFermer,
  onRelier,
  onNouvelle,
}: {
  evenement: EvAff;
  timelines: MaTimeline[];
  onFermer: () => void;
  onRelier: (timelineId: string) => Promise<void>;
  onNouvelle: (titre: string) => Promise<void>;
}) {
  const [titre, setTitre] = useState("");
  const [enCours, setEnCours] = useState(false);
  async function faire(action: () => Promise<void>) {
    setEnCours(true);
    await action();
    setEnCours(false);
  }
  return (
    <VoletBas titre={`Relier « ${e.title} »`} onFermer={onFermer}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-slate-400">
          L&apos;événement restera à sa place et apparaîtra aussi dans la timeline choisie. Le modifier le modifiera partout.
        </p>
        <form
          className="flex flex-col gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (titre.trim()) faire(() => onNouvelle(titre));
          }}
        >
          <span className="text-sm text-slate-300">Nouvelle timeline qui démarre avec cet événement</span>
          <div className="flex gap-2">
            <input
              value={titre}
              onChange={(ev) => setTitre(ev.target.value)}
              maxLength={200}
              placeholder="Nom de la timeline"
              className="champ min-w-0 flex-1"
            />
            <button type="submit" disabled={enCours || !titre.trim()} className="bouton-principal shrink-0 px-4">
              Créer
            </button>
          </div>
        </form>
        {timelines.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-sm text-slate-300">Ou une timeline existante</span>
            <div className="-mx-2 flex flex-col divide-y divide-slate-800">
              {timelines.map((t) => (
                <BoutonMenu key={t.id} onClick={() => !enCours && faire(() => onRelier(t.id))}>
                  <span aria-hidden>{t.kind === "fiction" ? "✨" : "📅"}</span> {t.title}
                </BoutonMenu>
              ))}
            </div>
          </div>
        )}
      </div>
    </VoletBas>
  );
}

// « Relier un événement existant » ici : on choisit parmi les événements de mes autres timelines.
function VoletChoisirRelie({
  userId,
  timelineId,
  dejaIci,
  titres,
  kindDe,
  onFermer,
  onChoisir,
}: {
  userId: string;
  timelineId: string;
  dejaIci: string[];
  titres: Record<string, string>;
  kindDe: (timelineId: string) => TypeTimeline;
  onFermer: () => void;
  onChoisir: (e: Evenement) => Promise<void>;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [liste, setListe] = useState<Evenement[] | null>(null);
  const [choix, setChoix] = useState("");
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    let annule = false;
    supabase
      .from("timeline_events")
      .select(CHAMPS_EVENEMENT)
      .eq("owner_id", userId)
      .neq("timeline_id", timelineId)
      .then(({ data }) => {
        if (!annule) setListe(((data ?? []) as Evenement[]).filter((e) => !dejaIci.includes(e.id)));
      });
    return () => {
      annule = true;
    };
    // Chargé une seule fois à l'ouverture du volet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Groupés par timeline, dans l'ordre de chaque timeline.
  const groupes = useMemo(() => {
    const parTimeline = new Map<string, Evenement[]>();
    for (const e of liste ?? []) parTimeline.set(e.timeline_id, [...(parTimeline.get(e.timeline_id) ?? []), e]);
    return [...parTimeline.entries()]
      .map(([id, evs]) => ({ id, titre: titres[id] ?? "Timeline", evenements: trier(evs, kindDe(id)) }))
      .sort((a, b) => a.titre.localeCompare(b.titre, "fr"));
  }, [liste, titres, kindDe]);
  const choisi = liste?.find((e) => e.id === choix);

  return (
    <VoletBas titre="Relier un événement existant" onFermer={onFermer}>
      {liste === null ? (
        <p className="text-slate-400">Chargement…</p>
      ) : liste.length === 0 ? (
        <p className="text-slate-400">Aucun événement dans tes autres timelines pour l&apos;instant.</p>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (!choisi) return;
            setEnCours(true);
            await onChoisir(choisi);
            setEnCours(false);
          }}
        >
          <p className="text-sm text-slate-400">
            Il restera dans sa timeline et apparaîtra aussi ici. Le modifier le modifiera partout.
          </p>
          <select value={choix} onChange={(ev) => setChoix(ev.target.value)} className="champ">
            <option value="">Choisis un événement…</option>
            {groupes.map((g) => (
              <optgroup key={g.id} label={g.titre}>
                {g.evenements.map((e) => {
                  const date = dateAffichee(e);
                  return (
                    <option key={e.id} value={e.id}>
                      {date ? `${date} · ${e.title}` : e.title}
                    </option>
                  );
                })}
              </optgroup>
            ))}
          </select>
          <div className="flex gap-3">
            <button type="button" onClick={onFermer} className="bouton-secondaire flex-1">
              Annuler
            </button>
            <button type="submit" disabled={!choisi || enCours} className="bouton-principal flex-1">
              {enCours ? "…" : "🔗 Relier"}
            </button>
          </div>
        </form>
      )}
    </VoletBas>
  );
}
