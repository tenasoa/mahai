import { SvgNuage } from "~/components/document/SvgNuage";
import { NUAGE_DEFAUT, normaliserNuage } from "~/lib/document/nuage";
import { noeudDessin } from "./histoire";

/** Nuage de points et droite d'ajustement (statistique à deux variables), modifié dans `DialogueNuage`. */
export const NuageSujet = noeudDessin({
  nom: "nuage",
  titre: "Nuage de points",
  libelle: "le nuage de points",
  classe: "figure-nuage",
  defaut: NUAGE_DEFAUT,
  dessin: (attrs) => <SvgNuage o={normaliserNuage(attrs)} />,
});
