import { Fragment, useEffect, useId, useState } from "react";

import { Icon } from "~/components/ui/Icon";
import {
  bonnesReponses,
  corrigerQcm,
  decouperFormules,
  estMultiple,
  morceauxTrous,
  motsBanque,
  repere,
  trouJuste,
  type Qcm,
  type Trous,
} from "~/lib/document/qcm";
import { Tex } from "./Tex";

/** Texte avec formules entre dollars. */
export function TexteFormules({ texte }: { texte: string }) {
  return (
    <>
      {decouperFormules(texte).map((s, i) => (s.formule ? <Tex key={i} latex={s.t} /> : <Fragment key={i}>{s.t}</Fragment>))}
    </>
  );
}

/** Vrai une fois la page hydratée : sans JavaScript, pas de vérification (les choix restent lisibles). */
function useJs() {
  const [js, setJs] = useState(false);
  useEffect(() => setJs(true), []);
  return js;
}

const BOUTON =
  "inline-flex min-h-11 items-center rounded-full border-2 border-ink px-5 text-sm font-bold hover:bg-soft disabled:border-line disabled:text-muted disabled:hover:bg-transparent";
const LIEN = "min-h-11 rounded-full px-3 text-sm font-medium text-ink-2 underline underline-offset-4 hover:text-ink";

function Verdict({ juste, children }: { juste: boolean; children: React.ReactNode }) {
  return (
    <p role="status" className={`inline-flex items-start gap-2 rounded-chip px-3 py-2 text-sm font-medium ${juste ? "bg-juste" : "bg-erreur"}`}>
      <Icon name={juste ? "juste" : "erreur"} size={18} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Explication({ texte }: { texte: string }) {
  if (!texte.trim()) return null;
  return (
    <div className="qcm-explication">
      <p className="text-sm font-bold">Explication</p>
      <p className="whitespace-pre-line">
        <TexteFormules texte={texte} />
      </p>
    </div>
  );
}

const ETIQUETTES = { bon: "Bonne réponse", oubli: "Bonne réponse oubliée", faux: "Mauvaise réponse" } as const;

/**
 * `examen` : pas de vérification. `revele` (aperçu de l'auteur dans l'éditeur) : bonnes réponses
 * cochées, rien à remplir.
 */
export function QcmLecture({ q, examen, revele = false }: { q: Qcm; examen: boolean; revele?: boolean }) {
  const id = useId();
  const js = useJs();
  const [coches, setCoches] = useState<number[]>([]);
  const [verifie, setVerifie] = useState(false);
  if (q.choix.length < 2) return revele ? <p className="text-sm text-muted">Remplissez au moins deux choix.</p> : null;
  const multiple = estMultiple(q);
  const justes = q.choix.flatMap((c, i) => (c.juste ? [i] : []));
  const resultat = revele ? corrigerQcm(q, justes) : verifie ? corrigerQcm(q, coches) : null;
  const peutVerifier = js && !examen && !revele;

  const cocher = (i: number, oui: boolean) =>
    setCoches((c) => (multiple ? (oui ? [...c, i] : c.filter((x) => x !== i)) : oui ? [i] : []));

  return (
    <fieldset className="qcm" data-en-ligne={q.enLigne ? "" : undefined}>
      <legend className="qcm-consigne">{multiple ? "Plusieurs réponses possibles" : "Une seule réponse"}</legend>
      <ul className="qcm-choix">
        {q.choix.map((c, i) => {
          const etat = resultat?.etats[i] ?? null;
          return (
            <li key={i} data-etat={etat ?? undefined}>
              <label>
                <input
                  type={multiple ? "checkbox" : "radio"}
                  name={`${id}-qcm`}
                  checked={(revele ? justes : coches).includes(i)}
                  disabled={verifie || revele}
                  onChange={(e) => cocher(i, e.currentTarget.checked)}
                />
                <span className="qcm-repere">{repere(i, q.numerotation)}</span>
                <span className="min-w-0">
                  <TexteFormules texte={c.texte} />
                </span>
              </label>
              {etat ? (
                <span className="qcm-etat">
                  <Icon name={etat === "faux" ? "erreur" : "juste"} size={16} />
                  {ETIQUETTES[etat]}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {peutVerifier ? (
        <div className="pas-imprime flex flex-wrap items-center gap-3">
          {resultat ? (
            <>
              <Verdict juste={resultat.juste}>
                {resultat.juste
                  ? "Bonne réponse."
                  : `Pas tout à fait : ${multiple ? "les bonnes réponses sont" : "la bonne réponse est"} ${bonnesReponses(q)}.`}
              </Verdict>
              <button
                type="button"
                className={LIEN}
                onClick={() => {
                  setVerifie(false);
                  setCoches([]);
                }}
              >
                Recommencer
              </button>
            </>
          ) : (
            <button type="button" className={BOUTON} disabled={!coches.length} onClick={() => setVerifie(true)}>
              Vérifier
            </button>
          )}
        </div>
      ) : null}
      {resultat ? <Explication texte={q.explication} /> : null}
    </fieldset>
  );
}

export function TrousLecture({ t, examen, revele = false }: { t: Trous; examen: boolean; revele?: boolean }) {
  const js = useJs();
  const morceaux = morceauxTrous(t.texte);
  const trous = morceaux.flatMap((m) => (m.trou ? [m] : []));
  const [saisies, setSaisies] = useState<string[]>(() => trous.map(() => ""));
  const [verifie, setVerifie] = useState(false);
  if (!trous.length) return revele ? <p className="text-sm text-muted">Aucun trou pour l’instant : écrivez [[réponse]] dans le texte.</p> : null;
  // Même largeur pour tous les trous : elle ne trahit pas la longueur de chaque réponse.
  const largeur = Math.min(24, Math.max(6, ...trous.flatMap((m) => m.reponses.map((r) => r.length))) + 2);
  const justes = revele ? trous.map(() => true) : verifie ? trous.map((m) => trouJuste(saisies[m.n] ?? "", m.reponses)) : null;
  const score = justes?.filter(Boolean).length ?? 0;
  const peutVerifier = js && !examen && !revele;

  return (
    <div className="trous">
      {t.banque ? (
        <div className="trous-banque">
          <p className="text-sm font-bold">Mots à placer</p>
          <ul>
            {motsBanque(t).map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="trous-texte">
        {morceaux.map((m, i) => {
          if (!m.trou) return <TexteFormules key={i} texte={m.t} />;
          const juste = justes?.[m.n];
          return (
            <span key={i} className="trou" data-etat={juste === undefined ? undefined : juste ? "bon" : "faux"}>
              <input
                type="text"
                aria-label={`Trou ${m.n + 1}`}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                style={{ width: `${largeur}ch` }}
                value={revele ? m.reponses.join(" / ") : (saisies[m.n] ?? "")}
                readOnly={verifie || revele}
                onChange={(e) => {
                  const v = e.currentTarget.value;
                  setSaisies((s) => s.map((x, k) => (k === m.n ? v : x)));
                }}
              />
              {juste === undefined ? null : juste ? (
                <Icon name="juste" size={16} className="trou-icone" />
              ) : (
                <span className="trou-correction">
                  <Icon name="erreur" size={16} className="trou-icone" />
                  <span className="sr-only">Réponse attendue :</span> {m.reponses[0]}
                </span>
              )}
            </span>
          );
        })}
      </p>
      {peutVerifier ? (
        <div className="pas-imprime flex flex-wrap items-center gap-3">
          {justes ? (
            <>
              <Verdict juste={score === trous.length}>
                {score === trous.length
                  ? trous.length === 1
                    ? "Bonne réponse."
                    : `Tout est juste : ${score} trous sur ${trous.length}.`
                  : `${score} ${score > 1 ? "trous justes" : "trou juste"} sur ${trous.length}. Les réponses attendues sont affichées.`}
              </Verdict>
              <button
                type="button"
                className={LIEN}
                onClick={() => {
                  setVerifie(false);
                  setSaisies(trous.map(() => ""));
                }}
              >
                Recommencer
              </button>
            </>
          ) : (
            <button type="button" className={BOUTON} disabled={!saisies.some((s) => s.trim())} onClick={() => setVerifie(true)}>
              Vérifier
            </button>
          )}
        </div>
      ) : null}
      {justes ? <Explication texte={t.explication} /> : null}
    </div>
  );
}
