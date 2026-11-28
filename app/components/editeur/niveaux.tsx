import { SvgNiveaux } from "~/components/document/SvgNiveaux";
import { NIVEAUX_DEFAUT, normaliserNiveaux } from "~/lib/document/niveaux";
import { noeudDessin } from "./histoire";

/** Diagramme des niveaux d'énergie d'un atome (physique), modifié dans `DialogueNiveaux`. */
export const NiveauxSujet = noeudDessin({
  nom: "niveaux",
  titre: "Niveaux d'énergie",
  libelle: "le diagramme des niveaux",
  classe: "figure-niveaux",
  defaut: NIVEAUX_DEFAUT,
  dessin: (attrs) => <SvgNiveaux o={normaliserNiveaux(attrs)} />,
});
