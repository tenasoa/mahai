import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { BlockMath, InlineMath } from "@tiptap/extension-mathematics";
import "katex/dist/katex.min.css";
import "katex/contrib/mhchem";

import type { Noeud } from "~/lib/document/nettoyer";
import { OPTIONS_KATEX } from "~/lib/document/katex.client";
import { OUTILS, type OutilId } from "~/lib/document/outils";
import {
  Diagramme,
  DocumentNumerote,
  Encadre,
  Extrait,
  ImageSujet,
  Ligne,
  Note,
  choisirEtInsererImage,
  codeConfigure,
} from "./blocs";
import {
  CommandeSlash,
  ListeCommandes,
  commandesDisponibles,
  type Commande,
  type ContexteCommande,
  type EtatMenu,
} from "./commandes";
import { DialogueDiagramme, type DiagrammeEnCours } from "./DialogueDiagramme";
import { DialogueFigure, type FigureEnCours } from "./DialogueFigure";
import { DialogueAvancement, type AvancementEnCours } from "./DialogueAvancement";
import { DialogueCarte, type CarteEnCours } from "./DialogueCarte";
import { DialogueFrise, type FriseEnCours } from "./DialogueFrise";
import { DialogueNiveaux, type NiveauxEnCours } from "./DialogueNiveaux";
import { DialogueQcm, DialogueTrous, type QcmEnCours, type TrousEnCours } from "./DialogueQcm";
import { DialogueGrapheTheorie, DialogueOrdonnancement, type GrapheEnCours, type OrdoEnCours } from "./DialogueGraphes";
import { DialogueNuage, type NuageEnCours } from "./DialogueNuage";
import { DialogueOptique, type OptiqueEnCours } from "./DialogueOptique";
import { DialogueProba, type ProbaEnCours } from "./DialogueProba";
import { DialogueStatistique, type StatistiqueEnCours } from "./DialogueStatistique";
import { CarteSujet, FriseSujet, StatistiqueSujet } from "./histoire";
import { NiveauxSujet } from "./niveaux";
import { QcmSujet, TrousSujet } from "./qcm";
import { GrapheSujet, OrdonnancementSujet } from "./graphes";
import { DispositionFigures } from "./disposition";
import { NuageSujet } from "./nuage";
import { OptiqueSujet } from "./optique";
import { ProbabilitesSujet } from "./probabilites";
import { AvancementSujet } from "./avancement";
import { DialogueGraphique, type GraphiqueEnCours } from "./DialogueGraphique";
import { GeometrieSujet } from "./geometrie";
import { DialogueSchema, type SchemaEnCours, type SchemaEnregistre } from "./DialogueSchema";
import { Chronogramme, KarnaughSujet, Schema } from "./electronique";
import { ArbreSujet, EchiquierSujet } from "./genetique";
import { GraphiqueSujet, MoleculeSujet, VariationsSujet } from "./sciences";
import type { Figure } from "~/lib/document/geometrie";
import type { Graphique } from "~/lib/document/graphique";
import { DialogueFormule, type FormuleEnCours } from "./DialogueFormule";
import {
  DocumentSujet,
  Exercice,
  Question,
  SeriesEditeur,
  insererExercice,
  insererQuestion,
  insererSousQuestion,
  type SerieEditeur,
} from "./noeuds";

const TOUS_LES_OUTILS = OUTILS.map((o) => o.id);

/**
 * Éditeur d'énoncé ou de corrigé (admin). Le document JSON part dans un champ caché `name` ;
 * le serveur le nettoie (`lireDocument`) avant de l'enregistrer.
 * `outils` : outils proposés pour la matière (menu « / » et bouton « Insérer »).
 */
export function EditeurRiche({
  name,
  initial,
  libelle,
  placeholder,
  series = [],
  outils = TOUS_LES_OUTILS,
  surDocument,
}: {
  name: string;
  initial: Noeud | null;
  libelle: string;
  placeholder: string;
  series?: SerieEditeur[];
  outils?: OutilId[];
  /** Appelé à chaque modification (plan et aperçu de l'éditeur sur ordinateur). */
  surDocument?: (doc: Noeud | null) => void;
}) {
  const [json, setJson] = useState(() => (initial ? JSON.stringify(initial) : ""));
  const [formule, setFormule] = useState<FormuleEnCours | null>(null);
  const [diagramme, setDiagramme] = useState<DiagrammeEnCours | null>(null);
  const [schema, setSchema] = useState<SchemaEnCours | null>(null);
  const [graphique, setGraphique] = useState<GraphiqueEnCours | null>(null);
  const [figure, setFigure] = useState<FigureEnCours | null>(null);
  const [frise, setFrise] = useState<FriseEnCours | null>(null);
  const [statistique, setStatistique] = useState<StatistiqueEnCours | null>(null);
  const [carte, setCarte] = useState<CarteEnCours | null>(null);
  const [proba, setProba] = useState<ProbaEnCours | null>(null);
  const [optique, setOptique] = useState<OptiqueEnCours | null>(null);
  const [nuage, setNuage] = useState<NuageEnCours | null>(null);
  const [niveaux, setNiveaux] = useState<NiveauxEnCours | null>(null);
  const [qcm, setQcm] = useState<QcmEnCours | null>(null);
  const [trous, setTrous] = useState<TrousEnCours | null>(null);
  const [ordo, setOrdo] = useState<OrdoEnCours | null>(null);
  const [grapheT, setGrapheT] = useState<GrapheEnCours | null>(null);
  const [avancement, setAvancement] = useState<AvancementEnCours | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [menu, setMenu] = useState<EtatMenu | null>(null);
  const [actif, setActif] = useState(0);
  const [panneau, setPanneau] = useState(false);

  // L'éditeur est créé une seule fois : il lit les valeurs courantes par des références.
  const outilsRef = useRef(outils);
  outilsRef.current = outils;
  const surDocumentRef = useRef(surDocument);
  surDocumentRef.current = surDocument;
  const menuRef = useRef({ menu, actif });
  menuRef.current = { menu, actif };
  const contexteRef = useRef<ContexteCommande | null>(null);

  const ouvrirFormule = useCallback(
    (bloc: boolean) => (node: { attrs: Record<string, unknown> }, pos: number) =>
      setFormule({ latex: String(node.attrs.latex ?? ""), bloc, pos }),
    [],
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      DocumentSujet,
      StarterKit.configure({
        document: false,
        codeBlock: false,
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Subscript,
      Superscript,
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: `${placeholder} Tape « / » pour insérer un outil.` }),
      InlineMath.configure({ katexOptions: OPTIONS_KATEX, onClick: ouvrirFormule(false) }),
      BlockMath.configure({
        katexOptions: { ...OPTIONS_KATEX, displayMode: true },
        onClick: ouvrirFormule(true),
      }),
      Exercice,
      Question,
      ImageSujet,
      DocumentNumerote,
      Encadre,
      Note,
      Extrait,
      Ligne,
      codeConfigure(),
      Diagramme.configure({ ouvrir: (source, pos) => setDiagramme({ source, pos }) }),
      Chronogramme.configure({
        ouvrir: (source, pos) => setDiagramme({ source, pos, genre: "chronogramme" }),
      }),
      Schema.configure({ ouvrir: (cle, pos) => setSchema({ cle, pos }) }),
      KarnaughSujet,
      GraphiqueSujet.configure({ ouvrir: (attrs, pos) => setGraphique({ attrs, pos }) }),
      GeometrieSujet.configure({ ouvrir: (attrs, pos) => setFigure({ attrs, pos }) }),
      FriseSujet.configure({ ouvrir: (attrs, pos) => setFrise({ attrs, pos }) }),
      StatistiqueSujet.configure({ ouvrir: (attrs, pos) => setStatistique({ attrs, pos }) }),
      CarteSujet.configure({ ouvrir: (attrs, pos) => setCarte({ attrs, pos }) }),
      ProbabilitesSujet.configure({ ouvrir: (attrs, pos) => setProba({ attrs, pos }) }),
      OptiqueSujet.configure({ ouvrir: (attrs, pos) => setOptique({ attrs, pos }) }),
      NuageSujet.configure({ ouvrir: (attrs, pos) => setNuage({ attrs, pos }) }),
      NiveauxSujet.configure({ ouvrir: (attrs, pos) => setNiveaux({ attrs, pos }) }),
      QcmSujet.configure({ ouvrir: (attrs, pos) => setQcm({ attrs, pos }) }),
      TrousSujet.configure({ ouvrir: (attrs, pos) => setTrous({ attrs, pos }) }),
      OrdonnancementSujet.configure({ ouvrir: (attrs, pos) => setOrdo({ attrs, pos }) }),
      GrapheSujet.configure({ ouvrir: (attrs, pos) => setGrapheT({ attrs, pos }) }),
      DispositionFigures,
      AvancementSujet.configure({ ouvrir: (attrs, pos) => setAvancement({ attrs, pos }) }),
      VariationsSujet,
      MoleculeSujet,
      ArbreSujet,
      EchiquierSujet,
      CommandeSlash.configure({
        commandes: (requete) => commandesDisponibles(outilsRef.current, requete),
        executer: (c) => {
          if (contexteRef.current) c.executer(contexteRef.current);
        },
        surEtat: (etat) => {
          setMenu(etat);
          if (!etat) setActif(0);
          else setActif((i) => Math.min(i, Math.max(0, etat.commandes.length - 1)));
        },
        surTouche: (e) => {
          const { menu: m, actif: i } = menuRef.current;
          if (!m || m.commandes.length === 0) return false;
          if (e.key === "ArrowDown") {
            setActif((i + 1) % m.commandes.length);
            return true;
          }
          if (e.key === "ArrowUp") {
            setActif((i - 1 + m.commandes.length) % m.commandes.length);
            return true;
          }
          if (e.key === "Enter" || e.key === "Tab") {
            m.choisir(m.commandes[i]!);
            return true;
          }
          return e.key === "Escape";
        },
      }),
    ],
    content: initial ?? undefined,
    editorProps: {
      attributes: { class: "contenu editeur-sujet", "aria-label": libelle, "aria-multiline": "true" },
    },
    onUpdate: ({ editor }) => {
      const doc = editor.isEmpty ? null : (editor.getJSON() as Noeud);
      setJson(doc ? JSON.stringify(doc) : "");
      surDocumentRef.current?.(doc);
    },
  });

  contexteRef.current = editor
    ? {
        editor,
        ouvrirFormule: (bloc, chimie) => setFormule({ latex: "", bloc, chimie }),
        choisirImage: () => {
          setErreur(null);
          choisirEtInsererImage(editor, setErreur);
        },
        ouvrirDiagramme: () => setDiagramme({ source: "" }),
        ouvrirChronogramme: () => setDiagramme({ source: "", genre: "chronogramme" }),
        ouvrirSchema: () => setSchema({ cle: null }),
        ouvrirGraphique: () => setGraphique({ attrs: null }),
        ouvrirFigure: () => setFigure({ attrs: null }),
        ouvrirFrise: () => setFrise({ attrs: null }),
        ouvrirStatistique: () => setStatistique({ attrs: null }),
        ouvrirCarte: () => setCarte({ attrs: null }),
        ouvrirProba: () => setProba({ attrs: null }),
        ouvrirOptique: () => setOptique({ attrs: null }),
        ouvrirNuage: () => setNuage({ attrs: null }),
        ouvrirNiveaux: () => setNiveaux({ attrs: null }),
        ouvrirQcm: () => setQcm({ attrs: null }),
        ouvrirTrous: () => setTrous({ attrs: null }),
        ouvrirOrdonnancement: () => setOrdo({ attrs: null }),
        ouvrirGraphe: () => setGrapheT({ attrs: null }),
        ouvrirAvancement: () => setAvancement({ attrs: null }),
      }
    : null;

  function executer(c: Commande) {
    setPanneau(false);
    // Un bloc est sélectionné (on vient de l'insérer ou de cliquer dessus) : on insère après lui,
    // dans un paragraphe neuf, au lieu de le remplacer.
    const sel = editor?.state.selection;
    if (editor && sel && "node" in sel && sel.node) {
      editor.chain().insertContentAt(sel.to, { type: "paragraph" }).setTextSelection(sel.to + 1).run();
    }
    if (contexteRef.current) c.executer(contexteRef.current);
  }

  function validerFormule(latex: string, bloc: boolean) {
    if (!editor || !formule) return;
    const chaine = editor.chain().focus();
    if (formule.pos === undefined) {
      if (bloc) chaine.insertBlockMath({ latex }).run();
      else chaine.insertInlineMath({ latex }).run();
    } else if (formule.bloc) {
      chaine.updateBlockMath({ latex, pos: formule.pos }).run();
    } else {
      chaine.updateInlineMath({ latex, pos: formule.pos }).run();
    }
    setFormule(null);
  }

  function supprimerFormule() {
    if (!editor || formule?.pos === undefined) return;
    const chaine = editor.chain().focus();
    if (formule.bloc) chaine.deleteBlockMath({ pos: formule.pos }).run();
    else chaine.deleteInlineMath({ pos: formule.pos }).run();
    setFormule(null);
  }

  function validerDiagramme(source: string) {
    if (!editor || !diagramme) return;
    const pos = diagramme.pos;
    if (pos === undefined) {
      editor
        .chain()
        .focus()
        .insertContent({ type: diagramme.genre ?? "diagramme", attrs: { source } })
        .run();
    } else {
      editor
        .chain()
        .command(({ tr }) => {
          tr.setNodeAttribute(pos, "source", source);
          return true;
        })
        .run();
    }
    setDiagramme(null);
  }

  function validerSchema({ cle, largeur, hauteur }: SchemaEnregistre) {
    if (!editor || !schema) return;
    const pos = schema.pos;
    if (pos === undefined) {
      editor.chain().focus().insertContent({ type: "schema", attrs: { cle, alt: "", largeur, hauteur } }).run();
    } else {
      editor
        .chain()
        .command(({ tr }) => {
          const noeud = tr.doc.nodeAt(pos);
          if (noeud) tr.setNodeMarkup(pos, undefined, { ...noeud.attrs, cle, largeur, hauteur });
          return true;
        })
        .run();
    }
    setSchema(null);
  }

  function validerGraphique(g: Graphique) {
    if (!editor || !graphique) return;
    const pos = graphique.pos;
    if (pos === undefined) {
      editor.chain().focus().insertContent({ type: "graphique", attrs: g }).run();
    } else {
      editor
        .chain()
        .command(({ tr }) => {
          const ancien = tr.doc.nodeAt(pos);
          if (ancien?.type.name === "graphique") tr.setNodeMarkup(pos, undefined, { ...g, taille: ancien.attrs.taille, position: ancien.attrs.position });
          return true;
        })
        .run();
    }
    setGraphique(null);
  }

  /** Insère un bloc dessiné, ou remplace les attributs de celui qu'on modifiait. */
  function poserBloc(type: string, attrs: object, pos: number | undefined) {
    if (!editor) return;
    if (pos === undefined) {
      editor.chain().focus().insertContent({ type, attrs }).run();
    } else {
      editor
        .chain()
        .command(({ tr }) => {
          const ancien = tr.doc.nodeAt(pos);
          // Garde la taille et la position choisies pour la figure.
          if (ancien?.type.name === type) tr.setNodeMarkup(pos, undefined, { ...attrs, taille: ancien.attrs.taille, position: ancien.attrs.position });
          return true;
        })
        .run();
    }
  }

  function validerFigure(f: Figure) {
    if (!figure) return;
    poserBloc("geometrie", f, figure.pos);
    setFigure(null);
  }

  // Ferme le panneau « Insérer » au clic à l'extérieur.
  const zonePanneau = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!panneau) return;
    const fermer = (e: MouseEvent) => {
      if (!zonePanneau.current?.contains(e.target as globalThis.Node)) setPanneau(false);
    };
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, [panneau]);

  return (
    <SeriesEditeur.Provider value={series}>
      <div className="flex flex-col rounded-3xl border-2 border-line focus-within:border-control">
        <span className="sr-only">{libelle}</span>
        {editor ? (
          <div ref={zonePanneau} className="relative">
            <BarreOutils
              editor={editor}
              outils={outils}
              onFormule={(bloc, chimie) => setFormule({ latex: "", bloc, chimie })}
              panneau={panneau}
              onPanneau={() => setPanneau((p) => !p)}
            />
            {panneau ? (
              <div className="absolute top-full right-2 z-20 mt-1 w-72 rounded-2xl border-2 border-line bg-surface p-1.5">
                <ListeCommandes commandes={commandesDisponibles(outils)} actif={-1} onChoisir={executer} />
                {/* Nouvel onglet : le sujet en cours de saisie reste ouvert. */}
                <a
                  href="/aide/editeur"
                  target="_blank"
                  rel="noopener"
                  className="mt-1 flex min-h-10 items-center border-t-2 border-line px-3 pt-1.5 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                >
                  Guide des outils, avec exemples
                </a>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="h-14 border-b-2 border-line" />
        )}
        {erreur ? (
          <p role="alert" className="mx-4 mt-3 rounded-card bg-erreur px-4 py-2 text-sm font-medium">
            {erreur}
          </p>
        ) : null}
        <EditorContent editor={editor} className="min-h-64 px-4 py-4" />
        <input type="hidden" name={name} value={json} />
      </div>
      {menu && menu.rect ? (
        <div
          className="fixed z-30 w-72 rounded-2xl border-2 border-line bg-surface p-1.5"
          style={{
            top: Math.min(menu.rect.bottom + 6, window.innerHeight - 340),
            left: Math.max(8, Math.min(menu.rect.left, window.innerWidth - 296)),
          }}
        >
          <ListeCommandes
            commandes={menu.commandes}
            actif={actif}
            onSurvol={setActif}
            onChoisir={(c) => menu.choisir(c)}
          />
        </div>
      ) : null}
      <DialogueFormule
        formule={formule}
        onValider={validerFormule}
        onSupprimer={supprimerFormule}
        onFermer={() => setFormule(null)}
      />
      <DialogueDiagramme diagramme={diagramme} onValider={validerDiagramme} onFermer={() => setDiagramme(null)} />
      <DialogueSchema schema={schema} onValider={validerSchema} onFermer={() => setSchema(null)} />
      <DialogueGraphique graphique={graphique} onValider={validerGraphique} onFermer={() => setGraphique(null)} />
      <DialogueFigure figure={figure} onValider={validerFigure} onFermer={() => setFigure(null)} />
      <DialogueFrise
        frise={frise}
        onValider={(f) => {
          poserBloc("frise", f, frise?.pos);
          setFrise(null);
        }}
        onFermer={() => setFrise(null)}
      />
      <DialogueStatistique
        statistique={statistique}
        onValider={(s) => {
          poserBloc("statistique", s, statistique?.pos);
          setStatistique(null);
        }}
        onFermer={() => setStatistique(null)}
      />
      <DialogueCarte
        carte={carte}
        onValider={(c) => {
          poserBloc("carte", c, carte?.pos);
          setCarte(null);
        }}
        onFermer={() => setCarte(null)}
      />
      <DialogueOptique
        optique={optique}
        onValider={(o) => {
          poserBloc("optique", o, optique?.pos);
          setOptique(null);
        }}
        onFermer={() => setOptique(null)}
      />
      <DialogueNuage
        nuage={nuage}
        onValider={(o) => {
          poserBloc("nuage", o, nuage?.pos);
          setNuage(null);
        }}
        onFermer={() => setNuage(null)}
      />
      <DialogueNiveaux
        niveaux={niveaux}
        onValider={(o) => {
          poserBloc("niveaux", o, niveaux?.pos);
          setNiveaux(null);
        }}
        onFermer={() => setNiveaux(null)}
      />
      <DialogueQcm
        qcm={qcm}
        onValider={(q) => {
          poserBloc("qcm", q, qcm?.pos);
          setQcm(null);
        }}
        onFermer={() => setQcm(null)}
      />
      <DialogueTrous
        trous={trous}
        onValider={(t) => {
          poserBloc("trous", t, trous?.pos);
          setTrous(null);
        }}
        onFermer={() => setTrous(null)}
      />
      <DialogueOrdonnancement
        ordo={ordo}
        onValider={(o) => {
          poserBloc("ordonnancement", o, ordo?.pos);
          setOrdo(null);
        }}
        onFermer={() => setOrdo(null)}
      />
      <DialogueGrapheTheorie
        graphe={grapheT}
        onValider={(g) => {
          poserBloc("graphe", g, grapheT?.pos);
          setGrapheT(null);
        }}
        onFermer={() => setGrapheT(null)}
      />
      <DialogueProba
        proba={proba}
        onValider={(a) => {
          poserBloc("probabilites", a, proba?.pos);
          setProba(null);
        }}
        onFermer={() => setProba(null)}
      />
      <DialogueAvancement
        avancement={avancement}
        onValider={(t) => {
          poserBloc("avancement", t, avancement?.pos);
          setAvancement(null);
        }}
        onFermer={() => setAvancement(null)}
      />
    </SeriesEditeur.Provider>
  );
}

/* ---------- Barre d'outils ---------- */

function Outil({
  actif,
  onClick,
  titre,
  children,
  desactive,
}: {
  actif?: boolean;
  onClick: () => void;
  titre: string;
  children: ReactNode;
  desactive?: boolean;
}) {
  return (
    <button
      type="button"
      title={titre}
      aria-label={titre}
      aria-pressed={actif === undefined ? undefined : actif}
      disabled={desactive}
      onMouseDown={(e) => e.preventDefault()} // garde la sélection dans l'éditeur
      onClick={onClick}
      className={`inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full px-2.5 text-sm disabled:opacity-35 ${
        actif ? "bg-ink text-white" : "hover:bg-soft"
      }`}
    >
      {children}
    </button>
  );
}

const Separateur = () => <span aria-hidden="true" className="mx-1 h-6 w-0.5 shrink-0 bg-line" />;

function BarreOutils({
  editor,
  outils,
  onFormule,
  panneau,
  onPanneau,
}: {
  editor: Editor;
  outils: OutilId[];
  onFormule: (bloc: boolean, chimie: boolean) => void;
  panneau: boolean;
  onPanneau: () => void;
}) {
  const etat = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      gras: e.isActive("bold"),
      italique: e.isActive("italic"),
      souligne: e.isActive("underline"),
      exposant: e.isActive("superscript"),
      indice: e.isActive("subscript"),
      puces: e.isActive("bulletList"),
      numeros: e.isActive("orderedList"),
      titre: e.isActive("heading", { level: 2 }),
      sousTitre: e.isActive("heading", { level: 3 }),
      tableau: e.isActive("table"),
      annuler: e.can().undo(),
      retablir: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  return (
    <div
      role="toolbar"
      aria-label="Mise en forme"
      className="sticky top-0 z-10 flex flex-col gap-1 rounded-t-3xl border-b-2 border-line bg-surface px-2 py-1.5"
    >
      <div className="flex items-center gap-0.5 overflow-x-auto">
        <Outil titre="Annuler" desactive={!etat.annuler} onClick={() => c().undo().run()}>
          ↶
        </Outil>
        <Outil titre="Rétablir" desactive={!etat.retablir} onClick={() => c().redo().run()}>
          ↷
        </Outil>
        <Separateur />
        <Outil titre="Titre" actif={etat.titre} onClick={() => c().toggleHeading({ level: 2 }).run()}>
          <span className="font-extrabold">T</span>
        </Outil>
        <Outil titre="Sous-titre" actif={etat.sousTitre} onClick={() => c().toggleHeading({ level: 3 }).run()}>
          <span className="font-bold">t</span>
        </Outil>
        <Outil titre="Gras" actif={etat.gras} onClick={() => c().toggleBold().run()}>
          <span className="font-extrabold">G</span>
        </Outil>
        <Outil titre="Italique" actif={etat.italique} onClick={() => c().toggleItalic().run()}>
          <span className="font-serif italic">I</span>
        </Outil>
        <Outil titre="Souligné" actif={etat.souligne} onClick={() => c().toggleUnderline().run()}>
          <span className="underline underline-offset-2">S</span>
        </Outil>
        <Outil titre="Exposant" actif={etat.exposant} onClick={() => c().toggleSuperscript().run()}>
          x²
        </Outil>
        <Outil titre="Indice" actif={etat.indice} onClick={() => c().toggleSubscript().run()}>
          x₂
        </Outil>
        <Separateur />
        <Outil titre="Liste à puces" actif={etat.puces} onClick={() => c().toggleBulletList().run()}>
          • —
        </Outil>
        <Outil titre="Liste numérotée" actif={etat.numeros} onClick={() => c().toggleOrderedList().run()}>
          1. —
        </Outil>
        <Outil
          titre="Tableau"
          actif={etat.tableau}
          onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          ▦
        </Outil>
      </div>

      <div className="flex items-center gap-0.5 overflow-x-auto">
        <Outil titre="Formule dans le texte" onClick={() => onFormule(false, false)}>
          <span className="font-serif italic">f(x)</span>
        </Outil>
        <Outil titre="Formule centrée" onClick={() => onFormule(true, false)}>
          <span className="font-serif">∑</span>
        </Outil>
        {outils.includes("chimie") ? (
          <Outil titre="Formule chimique" onClick={() => onFormule(false, true)}>
            H₂O
          </Outil>
        ) : null}
        <Separateur />
        <Outil titre="Ajouter un exercice" onClick={() => insererExercice(editor)}>
          + Exercice
        </Outil>
        <Outil titre="Ajouter une question" onClick={() => insererQuestion(editor)}>
          + Question
        </Outil>
        <Outil titre="Ajouter une sous-question" onClick={() => insererSousQuestion(editor)}>
          + Sous-question
        </Outil>
        <Separateur />
        <button
          type="button"
          aria-expanded={panneau}
          aria-haspopup="listbox"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onPanneau}
          className={`inline-flex min-h-10 shrink-0 items-center rounded-full border-2 px-3.5 text-sm font-bold ${
            panneau ? "border-ink bg-soft" : "border-line hover:border-control"
          }`}
        >
          Insérer…
        </button>
      </div>

      {etat.tableau ? (
        <div className="flex items-center gap-0.5 overflow-x-auto text-xs">
          <Outil titre="Ajouter une ligne" onClick={() => c().addRowAfter().run()}>
            + Ligne
          </Outil>
          <Outil titre="Ajouter une colonne" onClick={() => c().addColumnAfter().run()}>
            + Colonne
          </Outil>
          <Outil titre="Supprimer la ligne" onClick={() => c().deleteRow().run()}>
            − Ligne
          </Outil>
          <Outil titre="Supprimer la colonne" onClick={() => c().deleteColumn().run()}>
            − Colonne
          </Outil>
          <Outil titre="Fusionner ou séparer les cellules" onClick={() => c().mergeOrSplit().run()}>
            Fusionner
          </Outil>
          <Outil titre="Ligne d'en-tête" onClick={() => c().toggleHeaderRow().run()}>
            En-tête
          </Outil>
          <Outil titre="Supprimer le tableau" onClick={() => c().deleteTable().run()}>
            Supprimer
          </Outil>
        </div>
      ) : null}
    </div>
  );
}
