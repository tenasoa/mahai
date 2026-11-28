import { useEffect, useRef, useState } from "react";
import { Extension } from "@tiptap/core";
import type { ReactNodeViewProps } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import {
  BLOCS_DISPOSABLES,
  LIMITES_TAILLE,
  POSITIONS,
  TAILLE_COTE,
  estDisposable,
  estDisposee,
  normaliserMiseEnPage,
  resumeMiseEnPage,
  type Position,
} from "~/lib/document/miseEnPage";

/**
 * Taille et position des figures dans l'éditeur : attributs `taille` et `position` ajoutés à
 * tous les blocs disposables, montrés dans la carte du bloc par une décoration (la lecture fait
 * couler le texte autour), réglés depuis le bouton « Disposition » de l'en-tête du bloc.
 */

const cle = new PluginKey("disposition");

function decorations(doc: Parameters<typeof DecorationSet.create>[0]): DecorationSet {
  const liste: Decoration[] = [];
  doc.descendants((n, pos) => {
    if (!estDisposable(n.type.name)) return true;
    const m = normaliserMiseEnPage(n.attrs);
    if (estDisposee(m)) {
      liste.push(
        Decoration.node(pos, pos + n.nodeSize, {
          class: "disposee-editeur",
          "data-position": m.position,
          style: m.taille !== null ? `--taille: ${m.taille}%` : "",
        }),
      );
    }
    return true;
  });
  return DecorationSet.create(doc, liste);
}

export const DispositionFigures = Extension.create({
  name: "dispositionFigures",
  addGlobalAttributes() {
    return [
      {
        types: [...BLOCS_DISPOSABLES],
        attributes: {
          taille: {
            default: null,
            parseHTML: (el) => normaliserMiseEnPage({ taille: el.getAttribute("data-taille") }).taille,
            renderHTML: (a) => (a.taille ? { "data-taille": String(a.taille) } : {}),
          },
          position: {
            default: "centre",
            parseHTML: (el) => normaliserMiseEnPage({ position: el.getAttribute("data-position") }).position,
            renderHTML: (a) => (a.position && a.position !== "centre" ? { "data-position": String(a.position) } : {}),
          },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: cle,
        state: {
          init: (_, state) => decorations(state.doc),
          apply: (tr, ancien) => (tr.docChanged ? decorations(tr.doc) : ancien),
        },
        props: {
          decorations: (state) => cle.getState(state) as DecorationSet,
        },
      }),
    ];
  },
});

/** Petit dessin de chaque position : la figure (pleine) et les lignes de texte. */
function IconePosition({ p }: { p: Position }) {
  const figure = {
    centre: <rect x="7" y="5" width="10" height="8" rx="1" />,
    gauche: <rect x="3" y="5" width="10" height="8" rx="1" />,
    droite: <rect x="11" y="5" width="10" height="8" rx="1" />,
    "texte-gauche": <rect x="3" y="5" width="9" height="8" rx="1" />,
    "texte-droite": <rect x="12" y="5" width="9" height="8" rx="1" />,
  }[p];
  const lignes =
    p === "texte-gauche"
      ? ["M14 6h7", "M14 9h7", "M14 12h7", "M3 16h18", "M3 19h14"]
      : p === "texte-droite"
        ? ["M3 6h7", "M3 9h7", "M3 12h7", "M3 16h18", "M3 19h14"]
        : ["M3 16h18", "M3 19h14"];
  return (
    <svg viewBox="0 0 24 22" aria-hidden="true" className="h-5 w-6 shrink-0">
      <g fill="currentColor">{figure}</g>
      <path d={lignes.join("")} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}

/** Bouton de l'en-tête d'un bloc : position et largeur de la figure. */
export function BoutonDisposition({ props }: { props: ReactNodeViewProps }) {
  const [ouvert, setOuvert] = useState(false);
  const zone = useRef<HTMLSpanElement>(null);
  const m = normaliserMiseEnPage(props.node.attrs);
  const largeur = m.taille ?? (m.position === "centre" ? 100 : TAILLE_COTE);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: PointerEvent) => {
      if (zone.current && !zone.current.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    document.addEventListener("pointerdown", fermer);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", fermer);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]);

  const regler = (p: { taille?: number | null; position?: Position }) => props.updateAttributes(p);

  return (
    <span ref={zone} className="relative" contentEditable={false}>
      <button
        type="button"
        onClick={() => setOuvert(!ouvert)}
        aria-expanded={ouvert}
        aria-haspopup="true"
        title="Taille et position de la figure"
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-soft px-3 text-sm font-medium hover:bg-line"
      >
        <IconePosition p={m.position} />
        <span className="max-sm:sr-only">{resumeMiseEnPage(m)}</span>
      </button>
      {ouvert ? (
        <div
          role="group"
          aria-label="Taille et position de la figure"
          className="absolute top-full right-0 z-30 mt-1 flex w-72 flex-col gap-3 rounded-2xl border-2 border-line bg-surface p-3 text-left"
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        >
          <div className="flex flex-col gap-1" role="radiogroup" aria-label="Position">
            <span className="text-xs font-bold text-muted">Position</span>
            {POSITIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={m.position === p.id}
                onClick={() => regler({ position: p.id })}
                className={`flex min-h-9 items-center gap-2 rounded-xl px-2 text-sm ${m.position === p.id ? "bg-soft font-bold" : "hover:bg-soft"}`}
              >
                <IconePosition p={p.id} />
                {p.nom}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between text-xs font-bold text-muted">
              Largeur
              <span className="text-sm font-bold text-ink tabular-nums">{m.taille === null && m.position === "centre" ? "Naturelle" : `${largeur} %`}</span>
            </span>
            <input
              type="range"
              min={LIMITES_TAILLE.min}
              max={LIMITES_TAILLE.max}
              step={5}
              value={largeur}
              onChange={(e) => regler({ taille: Number(e.target.value) })}
              className="w-full accent-ink"
            />
          </label>
          <div className="flex flex-wrap gap-1">
            {[25, 33, 50, 75, 100].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => regler({ taille: t })}
                aria-pressed={m.taille === t}
                className={`min-h-8 rounded-full px-2.5 text-xs font-medium tabular-nums ${m.taille === t ? "bg-ink text-white" : "bg-soft hover:bg-line"}`}
              >
                {t} %
              </button>
            ))}
            <button
              type="button"
              onClick={() => regler({ taille: null })}
              aria-pressed={m.taille === null}
              className={`min-h-8 rounded-full px-2.5 text-xs font-medium ${m.taille === null ? "bg-ink text-white" : "bg-soft hover:bg-line"}`}
            >
              Auto
            </button>
          </div>
          {largeur < 50 && props.node.type.name !== "image" ? (
            <p className="text-xs text-muted">Petite largeur : vérifiez dans l'aperçu que les textes du dessin restent lisibles.</p>
          ) : null}
          <p className="text-xs text-muted">Sur téléphone, le texte ne coule pas autour : la figure passe au-dessus, en pleine largeur.</p>
        </div>
      ) : null}
    </span>
  );
}
