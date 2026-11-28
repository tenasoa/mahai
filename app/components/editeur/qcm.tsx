import { QcmLecture, TrousLecture } from "~/components/document/Qcm";
import { QCM_DEFAUT, TROUS_DEFAUT, normaliserQcm, normaliserTrous } from "~/lib/document/qcm";
import { noeudDessin } from "./histoire";

/** QCM (choix, bonnes réponses cochées pour l'auteur), modifié dans `DialogueQcm`. */
export const QcmSujet = noeudDessin({
  nom: "qcm",
  titre: "QCM",
  libelle: "le QCM",
  classe: "bloc-qcm",
  defaut: QCM_DEFAUT,
  dessin: (attrs) => <QcmLecture q={normaliserQcm(attrs)} examen revele />,
});

/** Texte à trous (réponses affichées pour l'auteur), modifié dans `DialogueTrous`. */
export const TrousSujet = noeudDessin({
  nom: "trous",
  titre: "Texte à trous",
  libelle: "le texte à trous",
  classe: "bloc-trous",
  defaut: TROUS_DEFAUT,
  dessin: (attrs) => <TrousLecture t={normaliserTrous(attrs)} examen revele />,
});
