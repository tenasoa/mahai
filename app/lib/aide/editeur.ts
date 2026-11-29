/**
 * Aide de l'éditeur de sujets (page /aide/editeur) : une fiche par outil, avec des exemples.
 *
 * Les exemples sont de petits documents TipTap passés par `nettoyerDocument` puis dessinés par
 * `RenduDocument`, comme un vrai sujet. Ce sont des démonstrations : jamais enregistrées dans le
 * catalogue, et présentées comme telles sur la page. Les valeurs chiffrées des statistiques sont
 * fictives et le disent.
 *
 * Ajouter un outil à `OUTILS` (ou une commande à `COMMANDES`) sans sa fiche fait échouer
 * `editeur.test.ts`.
 */

import { element, point } from "~/lib/document/geometrie";
import type { Noeud } from "~/lib/document/nettoyer";
import type { OutilId } from "~/lib/document/outils";

export const FAMILLES = [
  { id: "bases", nom: "Toujours disponibles" },
  { id: "documents", nom: "Textes et documents" },
  { id: "maths", nom: "Mathématiques" },
  { id: "physique", nom: "Physique-chimie" },
  { id: "technique", nom: "Informatique et électronique" },
  { id: "svt", nom: "SVT" },
  { id: "histoire", nom: "Histoire-géographie" },
] as const;

export type FamilleId = (typeof FAMILLES)[number]["id"];

export type ExempleAide = {
  titre: string;
  /** Ce que l'on tape ou choisit dans l'éditeur pour obtenir ce rendu. */
  saisie?: string[];
  doc: Noeud;
};

export type FicheOutil = {
  /** Ancre de la fiche (`#outil-<id>`) ; l'identifiant de l'outil quand il y en a un. */
  id: string;
  /** Outil du profil de matière, ou `null` : toujours disponible. */
  outil: OutilId | null;
  famille: FamilleId;
  titre: string;
  sert: string;
  /** Commandes du menu « / » et du bouton « Insérer… » : [identifiant, titre]. */
  commandes: [string, string][];
  /** Autres façons d'insérer (barre d'outils, bouton d'un bloc). */
  inserer?: string;
  champs: string[];
  pieges: string[];
  exemples: ExempleAide[];
};

/* ---------- Petits constructeurs de documents ---------- */

const t = (text: string, marks?: Noeud["marks"]): Noeud => (marks ? { type: "text", text, marks } : { type: "text", text });
const gras = (text: string) => t(text, [{ type: "bold" }]);
const p = (...contenu: (Noeud | string)[]): Noeud => {
  // Un texte vide n'existe pas dans TipTap (le nettoyage le retire) : paragraphe vide.
  const content = contenu.filter((c) => c !== "").map((c) => (typeof c === "string" ? t(c) : c));
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
};
const m = (latex: string): Noeud => ({ type: "inlineMath", attrs: { latex } });
const mb = (latex: string): Noeud => ({ type: "blockMath", attrs: { latex } });
const bloc = (type: string, attrs: Record<string, unknown>): Noeud => ({ type, attrs });
const doc = (...content: Noeud[]): Noeud => ({ type: "doc", content });
const cellule = (texte: string | Noeud, entete = false): Noeud => ({
  type: entete ? "tableHeader" : "tableCell",
  content: [typeof texte === "string" ? p(texte) : p(texte)],
});
const tableau = (lignes: (string | Noeud)[][], entete = true): Noeud => ({
  type: "table",
  content: lignes.map((l, i) => ({ type: "tableRow", content: l.map((c) => cellule(c, entete && i === 0)) })),
});
const code = (language: string, texte: string): Noeud => ({
  type: "codeBlock",
  attrs: { language, numeros: true },
  content: [t(texte)],
});

/**
 * Images de démonstration : clés au format de R2 (elles passent le nettoyage), servies depuis
 * `public/exemples/` par la page d'aide (`MEDIAS_DEMO`) au lieu de `/medias/…`.
 */
export const CLE_CELLULE = "m/00000000-0000-4000-8000-0000000000a1.png";
export const CLE_CIRCUIT = "m/00000000-0000-4000-8000-0000000000a2.png";
export const MEDIAS_DEMO: Record<string, string> = {
  [CLE_CELLULE]: "/exemples/cellule.svg",
  [CLE_CIRCUIT]: "/exemples/circuit.svg",
};

const imageCellule = (attrs: Record<string, unknown> = {}): Noeud =>
  bloc("image", { cle: CLE_CELLULE, alt: "Cellule végétale vue au microscope (dessin)", largeur: 480, hauteur: 320, ...attrs });

/* ---------- Fiches ---------- */

export const FICHES: FicheOutil[] = [
  /* ----- Toujours disponibles ----- */
  {
    id: "structure",
    outil: null,
    famille: "bases",
    titre: "Exercices, questions et barème",
    sert: "Découper le sujet en exercices numérotés, questions 1., 2., sous-questions a), b), avec les points de chaque partie.",
    commandes: [
      ["exercice", "Exercice"],
      ["question", "Question"],
      ["sous-question", "Sous-question"],
      ["titre", "Titre"],
      ["sous-titre", "Sous-titre"],
      ["liste", "Liste à puces"],
      ["liste-numerotee", "Liste numérotée"],
    ],
    inserer: "Boutons « Ajouter un exercice », « Ajouter une question » et « Ajouter une sous-question » de la barre d'outils.",
    champs: [
      "Titre de l'exercice (facultatif) : « Exercice 1 — Mécanique ».",
      "Points : un barème commun, ou un barème par série quand il diffère (A, C, D…).",
      "La poignée à gauche d'un exercice ou d'une question le déplace par glisser-déposer.",
    ],
    pieges: [
      "Ne tapez pas les numéros « 1. », « a) » : ils sont calculés et suivent les déplacements.",
      "Mettez les points sur l'exercice ou sur ses questions, pas les deux : le total compte l'exercice et ignore alors ses questions.",
      "Une sous-question se crée dans une question ; hors d'une question, c'est une question.",
    ],
    exemples: [
      {
        titre: "Un exercice de mécanique noté sur 5 points",
        saisie: ["/exercice, titre « Chute libre », 5 points", "/question deux fois, puis /sous-question dans la seconde"],
        doc: doc({
          type: "exercice",
          attrs: { titre: "Chute libre", points: 5 },
          content: [
            p("Une bille est lâchée sans vitesse initiale d'une hauteur ", m("h = 20\\ \\text{m}"), "."),
            { type: "question", attrs: { points: 2 }, content: [p("Établir l'expression de la vitesse ", m("v(t)"), ".")] },
            {
              type: "question",
              attrs: { points: 3 },
              content: [
                p("Durée de la chute."),
                { type: "question", attrs: { points: 1.5 }, content: [p("Donner l'expression littérale de la durée ", m("t_c"), ".")] },
                { type: "question", attrs: { points: 1.5 }, content: [p("Calculer ", m("t_c"), " avec ", m("g = 9{,}8\\ \\text{m·s}^{-2}"), ".")] },
              ],
            },
          ],
        }),
      },
    ],
  },
  {
    id: "formule",
    outil: null,
    famille: "bases",
    titre: "Formules mathématiques",
    sert: "Écrire une formule dans la phrase ou centrée sur sa ligne : fractions, racines, intégrales, matrices.",
    commandes: [
      ["formule", "Formule"],
      ["formule-centree", "Formule centrée"],
    ],
    inserer: "Boutons « Formule dans le texte » et « Formule centrée » de la barre d'outils. Le dialogue propose une saisie visuelle et le LaTeX, avec un aperçu.",
    champs: ["Maths ou Chimie : le même dialogue sert aux formules chimiques.", "Saisie visuelle (clavier mathématique) ou texte LaTeX, au choix."],
    pieges: [
      "Virgule décimale : écrire 9{,}8 et non 9,8, sinon LaTeX ajoute une espace après la virgule.",
      "Les unités s'écrivent avec \\text{…} : 20\\ \\text{m}.",
      "Une formule centrée ne se met pas au milieu d'une phrase : utilisez « Formule » dans le texte.",
    ],
    exemples: [
      {
        titre: "Formule dans le texte et formule centrée",
        saisie: ["f(x) = \\frac{2x+1}{x-1}", "\\int_0^1 x^2\\,\\mathrm{d}x = \\frac{1}{3}"],
        doc: doc(
          p("Soit la fonction ", m("f(x) = \\dfrac{2x+1}{x-1}"), " définie sur ", m("\\mathbb{R} \\setminus \\{1\\}"), "."),
          p("Montrer que :"),
          mb("\\int_0^1 x^2\\,\\mathrm{d}x = \\frac{1}{3}"),
        ),
      },
    ],
  },
  {
    id: "tableau",
    outil: null,
    famille: "bases",
    titre: "Tableaux",
    sert: "Données d'un énoncé, tableau de valeurs, table de conjugaison, résultats d'une expérience.",
    commandes: [["tableau", "Tableau"]],
    inserer: "Bouton « Tableau » de la barre d'outils ; dans un tableau, la barre propose d'ajouter ou supprimer lignes et colonnes, de fusionner des cellules et de choisir la ligne d'en-tête.",
    champs: ["Le tableau commence en 3 × 3 avec une ligne d'en-tête.", "Les cellules acceptent formules, gras, exposants."],
    pieges: [
      "Sur téléphone, un tableau large défile horizontalement : préférez plusieurs petits tableaux à un très large.",
      "Pour un tableau de signes ou de variations, utilisez l'outil dédié, pas un tableau.",
    ],
    exemples: [
      {
        titre: "Tableau de valeurs",
        doc: doc(
          p("Compléter le tableau de valeurs de ", m("f(x) = 2x + 1"), " :"),
          tableau([
            [m("x"), "0", "1", "2", "3"],
            [m("f(x)"), "1", "3", "", ""],
          ]),
        ),
      },
    ],
  },
  {
    id: "qcm",
    outil: null,
    famille: "bases",
    titre: "QCM et vrai/faux",
    sert: "Question à choix que l'élève coche puis vérifie seul (jamais en mode examen). Pour toutes les matières, du CEPE au BAC.",
    commandes: [["qcm", "QCM"]],
    champs: [
      "Choix : le texte de chaque réponse, avec la case « Bonne réponse » cochée pour les justes.",
      "Une seule bonne réponse : boutons radio ; plusieurs : cases à cocher.",
      "Présentation : choix l'un sous l'autre ou côte à côte (réponses courtes).",
      "Numérotation : A, B, C ; a, b, c ; ou 1, 2, 3.",
      "Explication (facultative) : montrée après « Vérifier ».",
    ],
    pieges: [
      "La question s'écrit dans le sujet, juste au-dessus du bloc : le bloc ne porte que les choix.",
      "Les formules dans les choix s'écrivent entre dollars : $\\sqrt{2}$.",
      "Les réponses sont lisibles dans la page : n'utilisez pas un QCM pour une évaluation secrète.",
    ],
    exemples: [
      {
        titre: "Une seule bonne réponse",
        doc: doc(
          p("Quelle est la capitale de Madagascar ?"),
          bloc("qcm", {
            choix: [
              { texte: "Toamasina", juste: false },
              { texte: "Antananarivo", juste: true },
              { texte: "Mahajanga", juste: false },
              { texte: "Fianarantsoa", juste: false },
            ],
            explication: "Antananarivo est la capitale politique et administrative.",
            numerotation: "A",
            enLigne: false,
          }),
        ),
      },
      {
        titre: "Vrai ou faux, avec une formule",
        saisie: ["Choix « Vrai » et « Faux », présentation côte à côte"],
        doc: doc(
          p("Le nombre ", m("\\sqrt{2}"), " est un nombre rationnel."),
          bloc("qcm", {
            choix: [
              { texte: "Vrai", juste: false },
              { texte: "Faux", juste: true },
            ],
            explication: "$\\sqrt{2}$ ne s'écrit pas sous la forme $\\frac{p}{q}$ avec $p$ et $q$ entiers : il est irrationnel.",
            numerotation: "a",
            enLigne: true,
          }),
        ),
      },
    ],
  },
  {
    id: "trous",
    outil: null,
    famille: "bases",
    titre: "Textes à trous",
    sert: "Phrases à compléter : conjugaison, grammaire, vocabulaire, définitions. L'élève remplit puis vérifie seul.",
    commandes: [["trous", "Texte à trous"]],
    champs: [
      "Texte : chaque trou s'écrit [[réponse]] ; [[réponse|variante]] accepte aussi la variante.",
      "Liste de mots : propose les réponses rangées par ordre alphabétique, avec des intrus facultatifs (séparés par des virgules).",
      "Explication (facultative) : la règle à retenir, montrée après « Vérifier ».",
    ],
    pieges: [
      "Majuscules et espaces sont ignorés, pas les accents : « a » et « à » sont deux réponses différentes.",
      "Ajoutez une variante quand deux réponses sont justes, sinon l'élève est compté faux.",
    ],
    exemples: [
      {
        titre: "Conjugaison au passé composé",
        saisie: ["Hier, nous [[avons]] mangé du riz et ils [[sont|étaient]] partis tôt.", "Liste de mots cochée, intrus : ont, es"],
        doc: doc(
          p("Complète avec l'auxiliaire qui convient."),
          bloc("trous", {
            texte: "Hier, nous [[avons]] mangé du riz et ils [[sont|étaient]] partis tôt.",
            banque: true,
            intrus: ["ont", "es"],
            explication: "« Partir » se conjugue avec l'auxiliaire être.",
          }),
        ),
      },
    ],
  },
  {
    id: "disposition",
    outil: null,
    famille: "bases",
    titre: "Disposition des figures",
    sert: "Choisir la largeur d'une image ou d'un dessin et sa place : centrée, à gauche, à droite, ou avec le texte qui coule autour.",
    commandes: [],
    inserer: "Bouton « Disposition » dans l'en-tête de chaque image ou bloc dessiné (graphique, figure, frise, document numéroté…).",
    champs: ["Taille : de 20 à 100 % de la colonne de texte.", "Position : centrée, à gauche, à droite, à gauche ou à droite avec le texte autour."],
    pieges: [
      "Sur téléphone, le texte ne coule jamais autour : la figure passe au-dessus, en pleine largeur.",
      "En petite largeur, vérifiez dans l'aperçu que les textes du dessin restent lisibles.",
    ],
    exemples: [
      {
        titre: "Image à droite, texte autour, 40 %",
        doc: doc(
          imageCellule({ position: "texte-droite", taille: 40 }),
          p("La cellule végétale est entourée d'une paroi rigide, doublée par la membrane plasmique."),
          p("Le cytoplasme contient le noyau et une grande vacuole qui occupe la plus grande partie de la cellule."),
          p("Sur un écran étroit, l'image passe au-dessus du texte."),
        ),
      },
    ],
  },

  /* ----- Textes et documents ----- */
  {
    id: "image",
    outil: "image",
    famille: "documents",
    titre: "Image et repères à annoter",
    sert: "Photo, schéma scanné, carte. Les repères posent des numéros reliés à un point de l'image : « Annotez le document ».",
    commandes: [["image", "Image"]],
    inserer: "Choisissez un fichier (5 Mo au plus) : il est réduit dans le navigateur puis envoyé. Le bouton « Repères » de l'image ouvre la pose des repères.",
    champs: [
      "Description (pour l'accessibilité) : ce que montre l'image, lue par les lecteurs d'écran.",
      "Repères : cliquez sur l'image pour poser un point ; son étiquette (numéro ou nom) se déplace à part.",
    ],
    pieges: [
      "Une image prise au téléphone doit être bien droite et nette : recadrez-la avant l'envoi.",
      "Une image envoyée mais retirée du sujet est supprimée plus tard par le nettoyage des images.",
      "Les noms des repères sont visibles par l'élève : pour un exercice d'annotation, mettez des numéros.",
    ],
    exemples: [
      {
        titre: "Schéma à annoter (repères numérotés)",
        saisie: ["Image envoyée, puis « Repères » : trois clics sur la paroi, le noyau et la vacuole"],
        doc: doc(
          p("Annotez le document en nommant les éléments 1, 2 et 3."),
          imageCellule({
            reperes: [
              { x: 0.065, y: 0.5, tx: 0.03, ty: 0.12, texte: "1" },
              { x: 0.33, y: 0.38, tx: 0.33, ty: 0.06, texte: "2" },
              { x: 0.62, y: 0.55, tx: 0.95, ty: 0.86, texte: "3" },
            ],
          }),
        ),
      },
    ],
  },
  {
    id: "document",
    outil: "document",
    famille: "documents",
    titre: "Document numéroté",
    sert: "Encadrer une image, un texte ou un tableau sous « Document 1 », « Document 2 »… avec sa légende, comme dans les sujets de SVT et d'histoire-géo.",
    commandes: [["document", "Document numéroté"]],
    champs: ["Légende (facultative) : écrite après « Document N — ».", "Contenu : texte, image, tableau, formule, au choix."],
    pieges: ["Le numéro suit l'ordre des documents dans le sujet : ne l'écrivez pas dans la légende."],
    exemples: [
      {
        titre: "Deux documents numérotés automatiquement",
        doc: doc(
          { type: "documentNumerote", attrs: { legende: "Cellule de l'épiderme d'oignon (dessin d'observation)" }, content: [imageCellule()] },
          {
            type: "documentNumerote",
            attrs: { legende: "Protocole" },
            content: [p("On dépose un fragment d'épiderme sur une lame, on ajoute une goutte d'eau iodée puis on observe au grossissement × 400.")],
          },
        ),
      },
    ],
  },
  {
    id: "encadre",
    outil: "encadre",
    famille: "documents",
    titre: "Encadré",
    sert: "Mettre à part les données, un rappel de cours, une définition, une remarque, une mise en garde ou la consigne.",
    commandes: [["encadre", "Encadré"]],
    champs: ["Type d'encadré : On donne, Rappel, Définition, Remarque, Attention, Consigne (titre écrit tout seul)."],
    pieges: ["Un encadré par usage : n'y mettez pas tout l'énoncé, il perd son rôle de repère."],
    exemples: [
      {
        titre: "« On donne » et « Attention »",
        doc: doc(
          { type: "encadre", attrs: { genre: "donnees" }, content: [p(m("g = 9{,}8\\ \\text{N·kg}^{-1}"), " ; masse de la bille ", m("m = 50\\ \\text{g}"), ".")] },
          { type: "encadre", attrs: { genre: "attention" }, content: [p("Les résultats seront donnés avec deux chiffres significatifs.")] },
        ),
      },
    ],
  },
  {
    id: "note",
    outil: "note",
    famille: "documents",
    titre: "Note de bas de page",
    sert: "Expliquer un mot ou donner une source sans couper le texte. Les notes sont numérotées et listées sous le document.",
    commandes: [["note", "Note de bas de page"]],
    champs: ["Texte de la note : une phrase courte. L'appel (1, 2…) se place là où était le curseur."],
    pieges: ["Placez le curseur juste après le mot à expliquer avant d'insérer la note."],
    exemples: [
      {
        titre: "Une note dans un texte d'histoire",
        doc: doc(
          p(
            "À la fin du XVIIIe siècle, Andrianampoinimerina",
            bloc("note", { texte: "Roi de l'Imerina, il règne d'environ 1787 à 1810." }),
            " entreprend l'unification de l'Imerina.",
          ),
        ),
      },
    ],
  },
  {
    id: "extrait",
    outil: "extrait",
    famille: "documents",
    titre: "Extrait à lignes numérotées",
    sert: "Texte, poème ou article dont les lignes sont numérotées de 5 en 5, pour les questions « ligne 7 » en français, malagasy, anglais, philosophie.",
    commandes: [["extrait", "Extrait à lignes numérotées"]],
    champs: ["Une ligne par ligne du texte (Entrée passe à la ligne suivante).", "Source : auteur, œuvre, année."],
    pieges: [
      "Respectez les retours à la ligne du sujet d'origine : les numéros des questions en dépendent.",
      "Un texte protégé par le droit d'auteur se cite avec sa source, en extrait court.",
    ],
    exemples: [
      {
        titre: "Extrait de six lignes (texte de démonstration)",
        doc: doc({
          type: "extrait",
          attrs: { source: "Texte écrit pour la démonstration" },
          content: [
            "La pluie est arrivée un matin de novembre.",
            "Dans les rizières, l'eau a recouvert la terre sèche,",
            "et les enfants couraient pieds nus sur les diguettes.",
            "Le grand-père regardait le ciel sans rien dire ;",
            "il savait que la saison serait longue.",
            "Le soir, tout le village parlait de la récolte.",
          ].map((ligne) => ({ type: "ligne", content: [t(ligne)] })),
        }),
      },
    ],
  },

  /* ----- Mathématiques ----- */
  {
    id: "graphique",
    outil: "graphique",
    famille: "maths",
    titre: "Graphique dans un repère",
    sert: "Courbes de fonctions, points, segments, vecteurs, cercles, asymptotes et aires dans un repère gradué. Dessiné sur le serveur, net à l'impression.",
    commandes: [["graphique", "Graphique"]],
    champs: [
      "Modèles : parabole, fonction rationnelle, exponentielle et logarithme, aire sous la courbe, points et vecteurs, cercle trigonométrique.",
      "Fenêtre : x min, x max, y min, y max, pas des graduations, grille, repère orthonormé, noms des axes.",
      "Courbes : expression (x^2 - 1, e^x, ln(x), sqrt(x)…), nom (C_f), couleur, intervalle, pointillés.",
      "Points (avec projections sur les axes), segments et vecteurs, cercles, asymptotes, aires entre une courbe et l'axe ou deux courbes.",
      "Description : ce que montre le graphique, pour l'accessibilité.",
    ],
    pieges: [
      "Les expressions utilisent le point décimal (0.5x) et * est facultatif : 2x, 3(x+1).",
      "Choisissez une fenêtre qui montre les points remarquables : une courbe hors de la fenêtre n'est pas dessinée.",
    ],
    exemples: [
      {
        titre: "Parabole et ses points remarquables",
        saisie: ["Modèle « Parabole », courbe x^2 - 2x - 3", "Points A(−1 ; 0), B(3 ; 0) et S(1 ; −4) avec projections"],
        doc: doc(
          bloc("graphique", {
            xmin: -3,
            xmax: 5,
            ymin: -5,
            ymax: 6,
            pasX: 1,
            pasY: 1,
            grille: true,
            orthonorme: true,
            nomX: "x",
            nomY: "y",
            alt: "Parabole de sommet S(1 ; −4) qui coupe l'axe des abscisses en −1 et 3",
            courbes: [{ f: "x^2 - 2x - 3", nom: "C_f", min: null, max: null, couleur: 0, pointille: false }],
            points: [
              { x: -1, y: 0, nom: "A", projections: false },
              { x: 3, y: 0, nom: "B", projections: false },
              { x: 1, y: -4, nom: "S", projections: true },
            ],
          }),
        ),
      },
    ],
  },
  {
    id: "geometrie",
    outil: "geometrie",
    famille: "maths",
    titre: "Figure de géométrie",
    sert: "Triangles, cercles, constructions (milieu, projeté, intersection, symétrique) et codage (longueurs égales, angles, angle droit).",
    commandes: [["geometrie", "Figure de géométrie"]],
    champs: [
      "Modèles : triangle, triangle rectangle, isocèle, hauteur et médiane, parallélogramme, Thalès, cercle et tangente.",
      "Points : libres (coordonnées) ou construits ; dans l'aperçu, faites glisser un point, double-cliquez pour en ajouter un.",
      "Tracés et codage : segment, droite, demi-droite, vecteur, polygone, cercle, angle ; texte affiché (« 4 cm », « (d) », « 60° »), traits d'égalité, arcs, angle droit, pointillés, couleur.",
    ],
    pieges: [
      "Un point construit ne cite que des points définis avant lui : créez A, B, C avant le milieu I de [BC].",
      "Noms des points : une lettre, éventuellement suivie de chiffres et d'apostrophes (A, B1, A').",
      "La figure n'est pas à l'échelle du papier : écrivez les longueurs utiles en texte.",
    ],
    exemples: [
      {
        titre: "Triangle rectangle et milieu de l'hypoténuse",
        saisie: ["Modèle « Triangle rectangle », point I « milieu » de B et C", "Segments [BI] et [IC] codés /, angle droit en A"],
        doc: doc(
          bloc("geometrie", {
            quadrillage: false,
            alt: "Triangle ABC rectangle en A, I milieu de [BC]",
            points: [point("A", 0, 0), point("B", 4, 0), point("C", 0, 3), point("I", 0, 0, { type: "milieu", refs: ["B", "C"] })],
            elements: [
              element("polygone", ["A", "B", "C"]),
              element("angle", ["B", "A", "C"], { droit: true }),
              element("segment", ["A", "B"], { texte: "4 cm" }),
              element("segment", ["A", "C"], { texte: "3 cm" }),
              element("segment", ["B", "I"], { codage: 1 }),
              element("segment", ["I", "C"], { codage: 1 }),
              element("segment", ["A", "I"], { pointille: true, couleur: 1 }),
            ],
          }),
        ),
      },
    ],
  },
  {
    id: "variations",
    outil: "variations",
    famille: "maths",
    titre: "Tableaux de signes et de variations",
    sert: "Signe de f′(x) et variations de f, signe d'un produit ou d'un quotient, valeurs interdites.",
    commandes: [
      ["variations", "Tableau de variations"],
      ["signes", "Tableau de signes"],
    ],
    inserer: "Le tableau se remplit directement dans le bloc : valeurs de x, puis chaque ligne.",
    champs: [
      "Valeurs de x en LaTeX (-\\infty, \\frac{1}{2}) ; + entre deux valeurs pour en ajouter une.",
      "Ligne de signes : aux points rien, 0, trait ou double barre (valeur interdite) ; entre les points +, − ou rien.",
      "Ligne de variations : une valeur par x, en haut, au milieu ou en bas ; les flèches se déduisent des positions.",
    ],
    pieges: [
      "Une valeur interdite a deux limites, à gauche et à droite : remplissez les deux.",
      "Pour un tableau à compléter par l'élève, laissez les cases vides plutôt que d'écrire « ? ».",
    ],
    exemples: [
      {
        titre: "Variations de f(x) = x² − 2x − 1",
        doc: doc(
          p("Tableau de variations de ", m("f(x) = x^2 - 2x - 1"), " sur ", m("\\mathbb{R}"), " :"),
          bloc("variations", {
            nomX: "x",
            x: ["-\\infty", "1", "+\\infty"],
            lignes: [
              { type: "signe", nom: "f'(x)", cases: ["", "-", "0", "+", ""] },
              {
                type: "variation",
                nom: "f",
                cases: [
                  { v: "+\\infty", p: "h", barre: false, v2: "", p2: "h" },
                  { v: "-2", p: "b", barre: false, v2: "", p2: "b" },
                  { v: "+\\infty", p: "h", barre: false, v2: "", p2: "h" },
                ],
              },
            ],
          }),
        ),
      },
    ],
  },
  {
    id: "probabilites",
    outil: "probabilites",
    famille: "maths",
    titre: "Arbre de probabilités",
    sert: "Épreuves successives (jusqu'à 4 niveaux), probabilités sur les branches et, au choix, probabilité de chaque issue calculée en fractions exactes.",
    commandes: [["probabilites", "Arbre de probabilités"]],
    champs: [
      "Branches : nom de l'événement en LaTeX (A, \\overline{A}) et probabilité (0,3 ; 1/3 ; \\frac{1}{3}) ou vide « à trouver ».",
      "« + » après une branche ajoute l'épreuve suivante.",
      "Probabilité des issues : calculée au bout de chaque chemin.",
    ],
    pieges: [
      "Les issues ne sont calculées que si toutes les probabilités du chemin sont des nombres.",
      "Pour un arbre à compléter, laissez les probabilités cherchées vides et décochez le calcul des issues.",
    ],
    exemples: [
      {
        titre: "Deux épreuves, issues calculées",
        doc: doc(
          bloc("probabilites", {
            issues: true,
            alt: "Arbre : A puis B",
            branches: [
              {
                nom: "A",
                p: "0,3",
                enfants: [
                  { nom: "B", p: "0,6", enfants: [] },
                  { nom: "\\overline{B}", p: "0,4", enfants: [] },
                ],
              },
              {
                nom: "\\overline{A}",
                p: "0,7",
                enfants: [
                  { nom: "B", p: "0,2", enfants: [] },
                  { nom: "\\overline{B}", p: "0,8", enfants: [] },
                ],
              },
            ],
          }),
        ),
      },
    ],
  },
  {
    id: "nuage",
    outil: "nuage",
    famille: "maths",
    titre: "Nuage de points",
    sert: "Série statistique double : nuage, point moyen G, droite de Mayer ou des moindres carrés, estimation lue sur la droite.",
    commandes: [["nuage", "Nuage de points"]],
    champs: [
      "Série statistique : les couples (x ; y) saisis comme le tableau de l'énoncé.",
      "Ajustement affine : aucun, Mayer (taille du premier groupe, vide = la moitié) ou moindres carrés ; équation affichée.",
      "Estimation : abscisse où lire la valeur, avec traits de lecture en pointillés.",
      "Origine du repère imposée par l'énoncé, graduations, grille.",
      "Le dialogue affiche moyennes, variances, covariance, r et l'équation : de quoi écrire le corrigé.",
    ],
    pieges: [
      "Mayer découpe la série dans l'ordre du tableau, pas dans l'ordre des x : gardez l'ordre de l'énoncé.",
      "Les variances sont divisées par n, comme au programme.",
    ],
    exemples: [
      {
        titre: "Droite de Mayer et estimation pour x = 8 (valeurs fictives)",
        doc: doc(
          bloc("nuage", {
            points: [
              { x: 1, y: 12 },
              { x: 2, y: 15 },
              { x: 3, y: 19 },
              { x: 4, y: 21 },
              { x: 5, y: 25 },
              { x: 6, y: 28 },
            ],
            nomX: "rang de l'année",
            nomY: "effectif",
            ajustement: "mayer",
            coupure: 0,
            pointMoyen: true,
            equation: true,
            lecture: 8,
            pasX: 1,
            pasY: 5,
            grille: true,
            alt: "Nuage de six points et droite de Mayer",
          }),
        ),
      },
    ],
  },
  {
    id: "graphes",
    outil: "graphes",
    famille: "maths",
    titre: "Graphes et ordonnancement",
    sert: "Théorie des graphes (degrés, Euler, plus court chemin) et ordonnancement de projet en réseau MPM ou PERT, avec dates et chemin critique.",
    commandes: [
      ["graphe", "Graphe"],
      ["ordonnancement", "Ordonnancement (MPM, PERT)"],
    ],
    champs: [
      "Graphe — sommets (en cercle ou par coordonnées de 0 à 10), arêtes ou arcs (orienté), poids facultatif, plus court chemin à surligner entre deux sommets.",
      "Graphe — le dialogue donne ordre, taille, degrés, chaîne ou cycle eulérien, coloration de Welsh-Powell et matrice d'adjacence.",
      "Ordonnancement — tâches : code, libellé facultatif, durée, antérieures cochées ; unité (jours, semaines, h).",
      "Ordonnancement — représentation MPM (tâches sur les sommets) ou PERT (tâches sur les arcs), dates au plus tôt et au plus tard, chemin critique en gras.",
    ],
    pieges: [
      "Le plus court chemin est refusé si un poids est négatif (Dijkstra).",
      "Un circuit dans les antériorités (A avant B, B avant A) est signalé et le réseau n'est pas dessiné.",
      "Décochez les dates pour un réseau que l'élève doit compléter.",
    ],
    exemples: [
      {
        titre: "Graphe pondéré et plus court chemin de A à D",
        doc: doc(
          bloc("graphe", {
            oriente: false,
            disposition: "libre",
            sommets: [
              { nom: "A", x: 1, y: 5 },
              { nom: "B", x: 4, y: 8 },
              { nom: "C", x: 4, y: 2 },
              { nom: "D", x: 8, y: 5 },
            ],
            aretes: [
              { de: 0, vers: 1, poids: 4 },
              { de: 0, vers: 2, poids: 2 },
              { de: 2, vers: 1, poids: 1 },
              { de: 1, vers: 3, poids: 5 },
              { de: 2, vers: 3, poids: 8 },
            ],
            chemin: { de: 0, vers: 3 },
            alt: "Graphe à quatre sommets, plus court chemin A, C, B, D",
          }),
        ),
      },
      {
        titre: "Réseau MPM avec dates et chemin critique",
        doc: doc(
          bloc("ordonnancement", {
            representation: "mpm",
            dates: true,
            critique: true,
            unite: "jours",
            taches: [
              { code: "A", libelle: "Terrassement", duree: 3, avant: [] },
              { code: "B", libelle: "Achat du matériel", duree: 2, avant: [] },
              { code: "C", libelle: "Fondations", duree: 4, avant: ["A"] },
              { code: "D", libelle: "Murs", duree: 2, avant: ["A", "B"] },
              { code: "E", libelle: "Toiture", duree: 3, avant: ["C", "D"] },
            ],
            alt: "Réseau MPM de cinq tâches",
          }),
        ),
      },
    ],
  },

  /* ----- Physique-chimie ----- */
  {
    id: "chimie",
    outil: "chimie",
    famille: "physique",
    titre: "Formule chimique",
    sert: "Équations de réaction, ions, isotopes, états physiques, écrits avec la notation mhchem.",
    commandes: [["chimie", "Formule chimique"]],
    inserer: "Bouton « Formule chimique » de la barre d'outils, ou « Chimie » dans le dialogue des formules.",
    champs: ["Formule en mhchem : CH4 + 2O2 -> CO2 + 2H2O ; ions Cu^2+, SO4^2- ; isotopes ^{14}_{6}C."],
    pieges: [
      "Les indices se tapent sans _ : H2O, et non H_2O.",
      "Flèche simple -> ; équilibre <=> ; au-dessus de la flèche ->[\\Delta].",
    ],
    exemples: [
      {
        titre: "Équation, ion et isotope",
        saisie: ["CH4 + 2O2 -> CO2 + 2H2O", "Cu^2+", "^{14}_{6}C"],
        doc: doc(
          p("Combustion complète du méthane :"),
          mb("\\ce{CH4 + 2O2 -> CO2 + 2H2O}"),
          p("L'ion cuivre ", m("\\ce{Cu^2+}"), " colore la solution en bleu ; le carbone ", m("\\ce{^{14}_{6}C}"), " est radioactif."),
        ),
      },
    ],
  },
  {
    id: "avancement",
    outil: "avancement",
    famille: "physique",
    titre: "Tableau d'avancement",
    sert: "Tableau état initial, en cours, état final d'une réaction ; x max et réactif limitant déduits des quantités initiales.",
    commandes: [["avancement", "Tableau d'avancement"]],
    champs: [
      "Espèces : formule (mhchem), coefficient, réactif ou produit, quantité initiale (0,10 ; 2,0e-3 ; 2{,}0 \\times 10^{-2} ; n_1 ; « excès » ; vide).",
      "Unité : mol, mmol, µmol.",
      "Remplir la ligne « en cours » et l'état final, ou les laisser à compléter par l'élève.",
    ],
    pieges: [
      "Les résultats gardent les chiffres significatifs des quantités saisies : tapez 0,10 et non 0,1 si l'énoncé donne deux chiffres.",
      "Une quantité symbolique (n_1) empêche le calcul de x max : c'est voulu pour un tableau littéral.",
    ],
    exemples: [
      {
        titre: "Combustion du méthane",
        doc: doc(
          bloc("avancement", {
            especes: [
              { formule: "CH4", coef: 1, reactif: true, initial: "0,10" },
              { formule: "O2", coef: 2, reactif: true, initial: "0,30" },
              { formule: "CO2", coef: 1, reactif: false, initial: "0" },
              { formule: "H2O", coef: 2, reactif: false, initial: "0" },
            ],
            unite: "mol",
            enCours: true,
            final: true,
            alt: "Tableau d'avancement de la combustion du méthane",
          }),
        ),
      },
    ],
  },
  {
    id: "molecule",
    outil: "molecule",
    famille: "physique",
    titre: "Molécule",
    sert: "Formule topologique d'une molécule organique, dessinée à partir de son écriture SMILES.",
    commandes: [["molecule", "Molécule"]],
    inserer: "La formule se saisit dans le bloc ; « Modèles… » propose des molécules courantes.",
    champs: ["SMILES : CCO (éthanol), CC(=O)O (acide éthanoïque), c1ccccc1 (benzène).", "Nom ou légende.", "Afficher les carbones (option)."],
    pieges: ["Une SMILES invalide n'est pas dessinée : vérifiez l'aperçu avant d'enregistrer."],
    exemples: [
      {
        titre: "Acide éthanoïque",
        saisie: ["CC(=O)O"],
        doc: doc(bloc("molecule", { smiles: "CC(=O)O", nom: "Acide éthanoïque", carbones: false })),
      },
    ],
  },
  {
    id: "optique",
    outil: "optique",
    famille: "physique",
    titre: "Optique : lentilles minces",
    sert: "Banc d'optique avec une à trois lentilles, objet AB ou à l'infini ; image et rayons de construction calculés.",
    commandes: [["optique", "Optique"]],
    champs: [
      "Lentilles : position et distance focale f′ (positive : convergente ; négative : divergente).",
      "Objet : aucun, réel (position et hauteur AB) ou à l'infini (inclinaison des rayons).",
      "Afficher les foyers, les rayons, l'image ; graduations de l'axe.",
      "Le dialogue donne OA′, le grandissement γ et la nature de l'image pour le corrigé.",
    ],
    pieges: ["Les prolongements virtuels sont en pointillés : une image virtuelle n'est pas une erreur de dessin."],
    exemples: [
      {
        titre: "Lentille convergente, objet réel",
        doc: doc(
          bloc("optique", {
            lentilles: [{ x: 0, f: 10 }],
            objet: { genre: "reel", x: -25, h: 4, angle: 10 },
            foyers: true,
            rayons: true,
            image: true,
            graduation: 5,
            alt: "Objet AB à 25 cm d'une lentille convergente de distance focale 10 cm",
          }),
        ),
      },
    ],
  },
  {
    id: "niveaux",
    outil: "niveaux",
    famille: "physique",
    titre: "Niveaux d'énergie",
    sert: "Diagramme des niveaux d'un atome et transitions d'émission ou d'absorption, avec λ = hc / ΔE calculée.",
    commandes: [["niveaux", "Niveaux d'énergie"]],
    champs: [
      "Niveaux : nom (E_1 s'écrit avec indice) et énergie en eV.",
      "Transitions : niveau de départ, d'arrivée et texte facultatif (sinon λ calculée).",
      "Échelle proportionnelle aux énergies ou niveaux également espacés.",
      "Constantes de l'énoncé : h, c et 1 eV (6,62e-34 pour 6,62·10⁻³⁴).",
    ],
    pieges: ["Utilisez les constantes données par le sujet : λ change au troisième chiffre."],
    exemples: [
      {
        titre: "Hydrogène : transition de E₃ vers E₂",
        doc: doc(
          bloc("niveaux", {
            niveaux: [
              { nom: "E_1", energie: -13.6 },
              { nom: "E_2", energie: -3.4 },
              { nom: "E_3", energie: -1.51 },
              { nom: "E_4", energie: -0.85 },
              { nom: "E_∞", energie: 0 },
            ],
            transitions: [{ de: 2, vers: 1, texte: "" }],
            echelle: "proportionnelle",
            energies: true,
            longueurs: true,
            h: 6.62e-34,
            c: 3e8,
            ev: 1.6e-19,
            alt: "Niveaux d'énergie de l'atome d'hydrogène et émission de E3 vers E2",
          }),
        ),
      },
    ],
  },

  /* ----- Informatique et électronique ----- */
  {
    id: "code",
    outil: "code",
    famille: "technique",
    titre: "Code",
    sert: "Programme en Python, C, Java, SQL, PHP… avec coloration et numéros de lignes.",
    commandes: [["code", "Code"]],
    champs: ["Langage : liste de l'en-tête du bloc.", "Le texte se tape ou se colle tel quel ; l'indentation est conservée."],
    pieges: ["Collez le code sans mise en forme (Ctrl+Maj+V) pour éviter les guillemets typographiques."],
    exemples: [
      {
        titre: "Fonction Python",
        doc: doc(code("python", "def somme(n):\n    s = 0\n    for i in range(1, n + 1):\n        s = s + i\n    return s\n\nprint(somme(10))")),
      },
    ],
  },
  {
    id: "algo",
    outil: "algo",
    famille: "technique",
    titre: "Algorithme",
    sert: "Pseudo-code en français (Algorithme, Variables, Début, Pour, Si…), numéroté.",
    commandes: [["algo", "Algorithme"]],
    champs: ["Bloc de code au langage « Algorithme (pseudo-code) »."],
    pieges: ["Le symbole d'affectation ← se tape tel quel (ou copiez-le depuis cet exemple)."],
    exemples: [
      {
        titre: "Somme des n premiers entiers",
        doc: doc(
          code(
            "algo",
            "Algorithme Somme\nVariables n, i, s : entiers\nDébut\n  Lire(n)\n  s ← 0\n  Pour i de 1 à n faire\n    s ← s + i\n  FinPour\n  Écrire(s)\nFin",
          ),
        ),
      },
    ],
  },
  {
    id: "diagramme",
    outil: "diagramme",
    famille: "technique",
    titre: "Diagramme",
    sert: "Organigramme, diagramme de séquence, classes UML, automate, entité-association, graphe, décrits en texte (Mermaid).",
    commandes: [["diagramme", "Diagramme"]],
    champs: ["Modèles : organigramme, séquence, classes UML, automate / états, entité-association, graphe.", "Source Mermaid, avec aperçu."],
    pieges: ["Les textes avec parenthèses ou guillemets se mettent entre crochets : B[\"Lire n (entier)\"]."],
    exemples: [
      {
        titre: "Organigramme d'un algorithme",
        doc: doc(
          bloc("diagramme", {
            source:
              "flowchart TD\n  A([Début]) --> B[/Lire n/]\n  B --> C{n > 0 ?}\n  C -- Oui --> D[s ← s + n]\n  C -- Non --> E[/Afficher s/]\n  D --> B\n  E --> F([Fin])",
          }),
        ),
      },
    ],
  },
  {
    id: "schema",
    outil: "schema",
    famille: "technique",
    titre: "Schéma (électricité, mécanique)",
    sert: "Circuits, portes logiques, forces, ressorts, poulies, champs, dessinés avec des bibliothèques de symboles normalisés.",
    commandes: [["schema", "Schéma (électricité, mécanique)"]],
    inserer: "Le dialogue ouvre un éditeur de dessin avec les symboles ; « Modifier » rouvre le schéma pour le corriger.",
    champs: [
      "Bibliothèques : électricité et logique CEI, mécanique et champs (le choix est retenu).",
      "Description (pour l'accessibilité).",
    ],
    pieges: [
      "Le schéma est enregistré comme une image : un texte dans le schéma n'est pas trouvé par la recherche, mettez l'essentiel dans la description.",
      "Alignez les fils sur la grille : un schéma de travers se lit mal une fois réduit sur téléphone.",
    ],
    exemples: [
      {
        titre: "Circuit série (image de démonstration)",
        doc: doc(bloc("schema", { cle: CLE_CIRCUIT, alt: "Générateur, interrupteur, résistance et lampe en série", largeur: 480, hauteur: 300 })),
      },
    ],
  },
  {
    id: "chronogramme",
    outil: "chronogramme",
    famille: "technique",
    titre: "Chronogramme",
    sert: "Signaux logiques, horloge, bus de données, bascules, décrits en texte (WaveDrom).",
    commandes: [["chronogramme", "Chronogramme"]],
    champs: ["Modèles : horloge et bascule D, compteur 2 bits, bus de données, logigramme, registre.", "Source WaveJSON, avec aperçu."],
    pieges: ["Chaque lettre de wave est une période : tous les signaux doivent avoir la même longueur."],
    exemples: [
      {
        titre: "Horloge et bascule D",
        saisie: ['{ name: "H", wave: "p......." }'],
        doc: doc(
          bloc("chronogramme", {
            source: '{ signal: [\n  { name: "H", wave: "p......." },\n  { name: "D", wave: "0.1..0.1" },\n  { name: "Q", wave: "0..1..0." }\n]}',
          }),
        ),
      },
    ],
  },
  {
    id: "logique",
    outil: "logique",
    famille: "technique",
    titre: "Logique combinatoire",
    sert: "Tableau de Karnaugh de 2 à 4 variables et table de vérité de toutes les combinaisons des entrées.",
    commandes: [
      ["karnaugh", "Tableau de Karnaugh"],
      ["table-verite", "Table de vérité"],
    ],
    champs: [
      "Karnaugh : nombre de variables, noms, sortie ; un clic sur une case la fait passer de vide à 0, 1, puis X (indifférent).",
      "Table de vérité : un tableau ordinaire pré-rempli avec les combinaisons, à compléter.",
    ],
    pieges: ["Les lignes et colonnes de Karnaugh suivent le code de Gray (00, 01, 11, 10) : ne les réordonnez pas."],
    exemples: [
      {
        titre: "Fonction majorité à trois entrées",
        doc: doc(
          bloc("karnaugh", { variables: ["A", "B", "C"], sortie: "S", valeurs: "00010111" }),
          tableau([
            ["A", "B", "S = A·B"],
            ["0", "0", "0"],
            ["0", "1", "0"],
            ["1", "0", "0"],
            ["1", "1", "1"],
          ]),
        ),
      },
    ],
  },

  /* ----- SVT ----- */
  {
    id: "genetique",
    outil: "genetique",
    famille: "svt",
    titre: "Génétique",
    sert: "Arbre généalogique (individus sains, atteints, hétérozygotes, conductrices) et échiquier de croisement.",
    commandes: [
      ["arbre", "Arbre généalogique"],
      ["echiquier", "Échiquier de croisement"],
    ],
    inserer: "Les deux tableaux se remplissent directement dans le bloc.",
    champs: [
      "Arbre — générations I, II, III… ; pour chaque individu : sexe, état, décédé, union avec le suivant (double trait si apparentés), parent dans la génération précédente, texte (génotype, prénom).",
      "Arbre — numérotation par génération (II-3), continue, ou sans numéros ; légende.",
      "Échiquier — gamètes des colonnes et des lignes avec leur fréquence ; le génotype de chaque case se déduit tout seul, le phénotype se tape entre crochets.",
    ],
    pieges: [
      "« A//a » note deux chromosomes homologues, « ; » sépare deux gènes indépendants.",
      "Un enfant se rattache à un seul parent du couple : l'autre est celui qui lui est uni.",
    ],
    exemples: [
      {
        titre: "Arbre sur deux générations",
        doc: doc(
          bloc("arbre", {
            numerotation: "generation",
            legende: true,
            generations: [
              [
                { sexe: "m", etat: "heterozygote", uni: true, parent: null, nom: "" },
                { sexe: "f", etat: "heterozygote", parent: null, nom: "" },
              ],
              [
                { sexe: "m", etat: "sain", parent: 0, nom: "" },
                { sexe: "f", etat: "atteint", parent: 0, nom: "a//a" },
                { sexe: "m", etat: "sain", parent: 0, nom: "" },
              ],
            ],
          }),
        ),
      },
      {
        titre: "Croisement Aa × Aa",
        doc: doc(
          bloc("echiquier", {
            nomColonnes: "Gamètes ♂",
            nomLignes: "Gamètes ♀",
            colonnes: [
              { g: "A", f: "1/2" },
              { g: "a", f: "1/2" },
            ],
            lignes: [
              { g: "A", f: "1/2" },
              { g: "a", f: "1/2" },
            ],
            cases: [
              [
                { geno: "", pheno: "[A]" },
                { geno: "", pheno: "[A]" },
              ],
              [
                { geno: "", pheno: "[A]" },
                { geno: "", pheno: "[a]" },
              ],
            ],
          }),
        ),
      },
    ],
  },

  /* ----- Histoire-géographie ----- */
  {
    id: "frise",
    outil: "frise",
    famille: "histoire",
    titre: "Frise chronologique",
    sert: "Périodes en bandes de couleur et événements datés, rangés sans se chevaucher.",
    commandes: [["frise", "Frise chronologique"]],
    champs: [
      "Échelle : début, fin, graduée tous les N ans.",
      "Périodes : début, fin, nom, couleur.",
      "Événements : date et texte.",
    ],
    pieges: [
      "Avant notre ère, l'année est négative : −52 s'affiche « 52 av. J.-C. ».",
      "Ce qui sort de l'échelle n'est pas dessiné : élargissez le début ou la fin.",
    ],
    exemples: [
      {
        titre: "Madagascar, de la colonisation à l'indépendance",
        doc: doc(
          bloc("frise", {
            debut: 1890,
            fin: 1970,
            pas: 10,
            periodes: [{ debut: 1896, fin: 1960, texte: "Colonie française", couleur: 0 }],
            evenements: [
              { date: 1896, texte: "Loi d'annexion" },
              { date: 1947, texte: "Insurrection" },
              { date: 1960, texte: "Indépendance" },
            ],
            alt: "Frise de 1890 à 1970",
          }),
        ),
      },
    ],
  },
  {
    id: "statistique",
    outil: "statistique",
    famille: "histoire",
    titre: "Diagramme statistique",
    sert: "Barres, courbe, secteurs, pyramide des âges, diagramme ombrothermique (P = 2T), à partir de données saisies ou collées d'un tableur.",
    commandes: [["statistique", "Diagramme statistique"]],
    champs: [
      "Genre : barres, courbe, secteurs, pyramide des âges, ombrothermique (modèles avec les mois ou les tranches d'âge, sans valeurs).",
      "Données : catégories et séries ; « Coller depuis un tableur » reprend un tableau copié.",
      "Unité des valeurs (et des températures pour l'ombrothermique) ; valeurs écrites sur le dessin.",
    ],
    pieges: [
      "Secteurs : une seule série ; pyramide et ombrothermique : exactement deux.",
      "Recopiez les valeurs du sujet : n'arrondissez pas, l'élève doit retrouver les chiffres de l'énoncé.",
    ],
    exemples: [
      {
        titre: "Barres (valeurs fictives)",
        doc: doc(
          bloc("statistique", {
            genre: "barres",
            categories: ["6e", "5e", "4e", "3e"],
            series: [{ nom: "Effectif (fictif)", valeurs: [120, 110, 95, 80] }],
            unite: "élèves",
            unite2: "",
            valeurs: true,
            alt: "Effectifs fictifs d'un collège par niveau",
          }),
        ),
      },
    ],
  },
  {
    id: "carte",
    outil: "carte",
    famille: "histoire",
    titre: "Carte à légender",
    sert: "Croquis de géographie : zones, lignes, flèches, points et noms de lieux posés sur un fond de carte, avec sa légende organisée.",
    commandes: [["carte", "Carte à légender"]],
    champs: [
      "Fond de carte : image envoyée, ou fond blanc.",
      "Légende : chaque ligne définit un figuré (zone, ligne, flèche, point) avec son motif et sa couleur, ou un titre de partie ; « Dessiner ce figuré » le pose en cliquant sur la carte.",
      "Noms de lieux : texte et style (lieu, région ou pays, mer ou océan), placés d'un clic.",
    ],
    pieges: [
      "Construisez la légende d'abord, puis posez les figurés : un figuré sans ligne de légende n'existe pas.",
      "Une zone demande au moins trois clics, une ligne ou une flèche deux.",
    ],
    exemples: [
      {
        titre: "Croquis de démonstration sur fond blanc",
        doc: doc(
          bloc("carte", {
            cle: null,
            titre: "Croquis de démonstration",
            legende: [
              { genre: "titre", motif: "", couleur: 0, texte: "Les activités" },
              { genre: "zone", motif: "hachures", couleur: 2, texte: "Zone agricole" },
              { genre: "fleche", motif: "epaisse", couleur: 1, texte: "Flux de marchandises" },
              { genre: "point", motif: "rond", couleur: 6, texte: "Ville principale" },
            ],
            traces: [
              { e: 1, pts: [0.15, 0.2, 0.5, 0.15, 0.55, 0.55, 0.2, 0.65] },
              { e: 2, pts: [0.4, 0.4, 0.82, 0.5] },
              { e: 3, pts: [0.4, 0.4] },
            ],
            noms: [
              { x: 0.4, y: 0.33, texte: "Ville A", style: "lieu" },
              { x: 0.88, y: 0.8, texte: "Océan", style: "mer" },
            ],
            alt: "Croquis : une zone agricole, une ville et un flux vers la côte",
          }),
        ),
      },
    ],
  },
];

/** Fiches d'une famille, dans l'ordre de la page. */
export const fichesDe = (famille: FamilleId, fiches: FicheOutil[] = FICHES) => fiches.filter((f) => f.famille === famille);

/** Fiches utiles pour une matière : celles de ses outils et celles toujours disponibles. */
export function fichesPour(outils: readonly string[] | null): FicheOutil[] {
  if (!outils) return FICHES;
  return FICHES.filter((f) => f.outil === null || outils.includes(f.outil));
}
