import { useEffect, useRef, useState } from "react";

import { QcmLecture, TrousLecture } from "~/components/document/Qcm";
import {
  LIMITES_QCM,
  LIMITES_TROUS,
  QCM_DEFAUT,
  TROUS_DEFAUT,
  erreurQcm,
  erreurTrous,
  estMultiple,
  morceauxTrous,
  normaliserQcm,
  normaliserTrous,
  repere,
  type Numerotation,
  type Qcm,
  type Trous,
} from "~/lib/document/qcm";
import { BoutonModele, DialogueDessin } from "./DialogueDessin";
import { Section, Supprimer, champ, ligne, petit } from "./DialogueGraphique";

/** Éditeurs d'un QCM (choix, bonnes réponses, explication) et d'un texte à trous. */

export type QcmEnCours = { attrs: Record<string, unknown> | null; pos?: number };
export type TrousEnCours = QcmEnCours;

const zone = "min-h-20 rounded-xl border-2 border-line bg-surface px-2 py-1.5 text-sm focus:border-ink";
const AIDE_FORMULES = "Formules entre dollars : $x^2$.";

const MODELES_QCM: { nom: string; q: Partial<Qcm> }[] = [
  { nom: "Quatre choix", q: { choix: QCM_DEFAUT.choix, enLigne: false } },
  {
    nom: "Vrai ou faux",
    q: {
      choix: [
        { texte: "Vrai", juste: true },
        { texte: "Faux", juste: false },
      ],
      enLigne: true,
    },
  },
];

export function DialogueQcm({
  qcm,
  onValider,
  onFermer,
}: {
  qcm: QcmEnCours | null;
  onValider: (q: Qcm) => void;
  onFermer: () => void;
}) {
  const [q, setQ] = useState<Qcm>(QCM_DEFAUT);
  const [essai, setEssai] = useState(false);
  useEffect(() => {
    if (!qcm) return;
    setQ(qcm.attrs ? normaliserQcm(qcm.attrs, true) : QCM_DEFAUT);
    setEssai(false);
  }, [qcm]);

  const maj = (p: Partial<Qcm>) => setQ((x) => ({ ...x, ...p }));
  const majChoix = (i: number, p: Partial<Qcm["choix"][number]>) =>
    setQ((x) => ({ ...x, choix: x.choix.map((c, k) => (k === i ? { ...c, ...p } : c)) }));
  const erreur = erreurQcm(q);
  const multiple = estMultiple(q);

  return (
    <DialogueDessin
      ouvert={Boolean(qcm)}
      titre={qcm?.pos === undefined ? "Nouveau QCM" : "Modifier le QCM"}
      nouveau={qcm?.pos === undefined}
      modeles={MODELES_QCM.map((m) => (
        <BoutonModele key={m.nom} onClick={() => setQ({ ...q, ...m.q })}>
          {m.nom}
        </BoutonModele>
      ))}
      formulaire={
        <>
          <p className="text-sm text-ink-2">
            Écrivez la question dans le sujet, juste au-dessus de ce bloc : ici, seulement les choix.
          </p>
          <Section titre="Choix" ajouter={q.choix.length < LIMITES_QCM.choix ? () => maj({ choix: [...q.choix, { texte: "", juste: false }] }) : undefined}>
            <p className="text-xs text-muted">
              Cochez la ou les bonnes réponses : {multiple ? "plusieurs cochées, l'élève coche des cases" : "une seule cochée, l'élève choisit un seul choix"}. {AIDE_FORMULES}
            </p>
            {q.choix.map((c, i) => (
              <div key={i} className={ligne}>
                <label className="flex min-h-10 items-center gap-1.5 text-sm font-bold" title="Bonne réponse">
                  <input
                    type="checkbox"
                    checked={c.juste}
                    onChange={(e) => majChoix(i, { juste: e.target.checked })}
                    aria-label={`Bonne réponse : choix ${repere(i, q.numerotation)}`}
                    className="size-5"
                  />
                  <span className="w-5 text-center">{repere(i, q.numerotation)}</span>
                </label>
                <input
                  value={c.texte}
                  onChange={(e) => majChoix(i, { texte: e.target.value })}
                  maxLength={LIMITES_QCM.texte}
                  aria-label={`Texte du choix ${repere(i, q.numerotation)}`}
                  className={`${champ} flex-1`}
                />
                {q.choix.length > 2 ? (
                  <Supprimer onClick={() => maj({ choix: q.choix.filter((_, k) => k !== i) })} quoi={`le choix ${repere(i, q.numerotation)}`} />
                ) : null}
              </div>
            ))}
          </Section>

          <fieldset className="flex flex-col gap-2 rounded-2xl border-2 border-line p-3">
            <legend className="px-1 text-sm font-bold">Présentation</legend>
            <div className={ligne}>
              <span className="text-sm font-medium">Numérotation</span>
              <select value={q.numerotation} onChange={(e) => maj({ numerotation: e.target.value as Numerotation })} aria-label="Numérotation des choix" className={champ}>
                <option value="A">A, B, C</option>
                <option value="a">a, b, c</option>
                <option value="1">1, 2, 3</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={q.enLigne} onChange={(e) => maj({ enLigne: e.target.checked })} className="size-5" />
              Choix côte à côte (réponses courtes)
            </label>
          </fieldset>

          <label className="flex flex-col gap-1 text-sm font-bold">
            Explication, montrée après la vérification
            <textarea
              value={q.explication}
              onChange={(e) => maj({ explication: e.target.value })}
              maxLength={LIMITES_QCM.explication}
              placeholder="Facultatif. Pourquoi c'est la bonne réponse."
              className={`${zone} font-normal`}
            />
          </label>
        </>
      }
      apercu={
        <div className="contenu">
          <QcmLecture q={normaliserQcm(q)} examen revele />
        </div>
      }
      erreur={essai ? erreur : null}
      onValider={() => {
        if (erreur) return setEssai(true);
        onValider(normaliserQcm(q));
      }}
      onFermer={onFermer}
    />
  );
}

/** Entoure la sélection du texte de [[ ]] (ou insère [[réponse]] au curseur). */
function faireUnTrou(zone: HTMLTextAreaElement, texte: string): { texte: string; debut: number; fin: number } {
  const { selectionStart: a, selectionEnd: b } = zone;
  const choisi = texte.slice(a, b).trim() || "réponse";
  const avant = texte.slice(0, a);
  const apres = texte.slice(b);
  // Un double-clic sélectionne parfois l'espace qui suit le mot : on le garde après le trou.
  const espaceApres = /\s$/.test(texte.slice(a, b));
  const trou = `[[${choisi}]]${espaceApres ? " " : ""}`;
  return { texte: avant + trou + apres, debut: a + 2, fin: a + 2 + choisi.length };
}

export function DialogueTrous({
  trous,
  onValider,
  onFermer,
}: {
  trous: TrousEnCours | null;
  onValider: (t: Trous) => void;
  onFermer: () => void;
}) {
  const [t, setT] = useState<Trous>(TROUS_DEFAUT);
  const [intrus, setIntrus] = useState("");
  const [essai, setEssai] = useState(false);
  const texte = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!trous) return;
    const x = trous.attrs ? normaliserTrous(trous.attrs) : TROUS_DEFAUT;
    setT(x);
    setIntrus(x.intrus.join(", "));
    setEssai(false);
  }, [trous]);

  const maj = (p: Partial<Trous>) => setT((x) => ({ ...x, ...p }));
  const complet = (): Trous => normaliserTrous({ ...t, intrus: intrus.split(/[,;\n]/) });
  const nombre = morceauxTrous(t.texte).filter((m) => m.trou).length;
  const erreur = erreurTrous(t);

  return (
    <DialogueDessin
      ouvert={Boolean(trous)}
      titre={trous?.pos === undefined ? "Nouveau texte à trous" : "Modifier le texte à trous"}
      nouveau={trous?.pos === undefined}
      formulaire={
        <>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="texte-trous" className="text-sm font-bold">
                Texte
              </label>
              <span className="text-xs text-muted">
                {nombre} {nombre > 1 ? "trous" : "trou"}
              </span>
              <span className="flex-1" />
              <button
                type="button"
                className={petit}
                onClick={() => {
                  const z = texte.current;
                  if (!z) return;
                  const r = faireUnTrou(z, t.texte);
                  maj({ texte: r.texte.slice(0, LIMITES_TROUS.texte) });
                  requestAnimationFrame(() => {
                    z.focus();
                    z.setSelectionRange(r.debut, r.fin);
                  });
                }}
              >
                Faire un trou de la sélection
              </button>
            </div>
            <textarea
              id="texte-trous"
              ref={texte}
              value={t.texte}
              onChange={(e) => maj({ texte: e.target.value })}
              maxLength={LIMITES_TROUS.texte}
              rows={8}
              placeholder="Le chat [[mange]] la souris."
              aria-describedby="aide-trous"
              className={`${zone} min-h-40 leading-relaxed`}
            />
            <p id="aide-trous" className="text-xs text-muted">
              Chaque réponse entre doubles crochets : [[mange]]. Autre réponse acceptée après une barre : [[clé|clef]]. Les majuscules et les
              espaces en trop ne comptent pas, les accents si. {AIDE_FORMULES}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2 rounded-2xl border-2 border-line p-3">
            <legend className="px-1 text-sm font-bold">Liste de mots</legend>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={t.banque} onChange={(e) => maj({ banque: e.target.checked })} className="size-5" />
              Donner la liste des mots à placer (par ordre alphabétique)
            </label>
            {t.banque ? (
              <label className="flex flex-col gap-1 text-sm font-medium">
                Mots en plus, pour piéger (séparés par des virgules)
                <input value={intrus} onChange={(e) => setIntrus(e.target.value)} placeholder="es, ont, sont" className={champ} />
              </label>
            ) : null}
          </fieldset>

          <label className="flex flex-col gap-1 text-sm font-bold">
            Explication, montrée après la vérification
            <textarea
              value={t.explication}
              onChange={(e) => maj({ explication: e.target.value })}
              maxLength={LIMITES_TROUS.explication}
              placeholder="Facultatif. La règle à retenir."
              className={`${zone} font-normal`}
            />
          </label>
        </>
      }
      apercu={
        <div className="contenu">
          <TrousLecture t={complet()} examen revele />
        </div>
      }
      erreur={essai ? erreur : null}
      onValider={() => {
        if (erreur) return setEssai(true);
        onValider(complet());
      }}
      onFermer={onFermer}
    />
  );
}
