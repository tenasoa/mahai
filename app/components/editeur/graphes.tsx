import { SvgGraphe } from "~/components/document/SvgGraphe";
import { SvgOrdonnancement } from "~/components/document/SvgOrdonnancement";
import { GRAPHE_DEFAUT, normaliserGraphe } from "~/lib/document/graphe";
import { ORDO_DEFAUT, normaliserOrdo } from "~/lib/document/ordonnancement";
import { noeudDessin } from "./histoire";

/** Réseau d'ordonnancement MPM ou PERT, modifié dans `DialogueOrdonnancement`. */
export const OrdonnancementSujet = noeudDessin({
  nom: "ordonnancement",
  titre: "Ordonnancement (MPM, PERT)",
  libelle: "le réseau",
  classe: "figure-ordonnancement",
  defaut: ORDO_DEFAUT,
  dessin: (attrs) => <SvgOrdonnancement o={normaliserOrdo(attrs)} />,
});

/** Graphe (sommets, arêtes ou arcs, poids), modifié dans `DialogueGrapheTheorie`. */
export const GrapheSujet = noeudDessin({
  nom: "graphe",
  titre: "Graphe",
  libelle: "le graphe",
  classe: "figure-graphe",
  defaut: GRAPHE_DEFAUT,
  dessin: (attrs) => <SvgGraphe g={normaliserGraphe(attrs)} />,
});
