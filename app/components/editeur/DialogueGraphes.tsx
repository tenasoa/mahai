import { useEffect, useState } from "react";

import { SvgGraphe } from "~/components/document/SvgGraphe";
import { SvgOrdonnancement } from "~/components/document/SvgOrdonnancement";
import {
  GRAPHE_DEFAUT,
  LIMITES_GRAPHE,
  coloration,
  degres,
  euler,
  matrice,
  nombreGraphe,
  normaliserGraphe,
  plusCourtChemin,
  retirerSommet,
  type Graphe,
} from "~/lib/document/graphe";
import {
  LIMITES_ORDO,
  ORDO_DEFAUT,
  analyser,
  codeLibre,
  nombreFr,
  normaliserOrdo,
  type Ordonnancement,
  type Representation,
} from "~/lib/document/ordonnancement";
import { DialogueDessin } from "./DialogueDessin";
import { Nombre, Section, Supprimer, champ, ligne } from "./DialogueGraphique";

/** Éditeurs d'un réseau d'ordonnancement (MPM, PERT) et d'un graphe ; calculs pour le corrigé. */

export type OrdoEnCours = { attrs: Record<string, unknown> | null; pos?: number };
export type GrapheEnCours = OrdoEnCours;

const cellule = "border border-line px-2 py-1 text-right tabular-nums";
const entete = "border border-line bg-soft px-2 py-1 font-medium";

/* ---------- Ordonnancement ---------- */

function ResultatsOrdo({ o }: { o: Ordonnancement }) {
  if (!o.taches.length) return null;
  const a = analyser(o);
  if (!a.ok) {
    return (
      <p role="alert" className="rounded-2xl bg-erreur p-3 text-sm font-medium">
        Circuit dans les antériorités : {a.cycle.join(" → ")} → {a.cycle[0]}. Le projet ne peut pas être ordonnancé.
      </p>
    );
  }
  const unite = o.unite ? ` ${o.unite}` : "";
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-soft p-3 text-sm" aria-live="polite">
      <p>
        <span className="font-bold">Durée minimale du projet : {nombreFr(a.duree)}{unite}.</span> Chemin critique :{" "}
        {a.chemins.map((c) => c.join(" → ")).join(" ; ") || "—"}
      </p>
      <div className="overflow-x-auto">
        <table className="border-collapse bg-surface text-xs">
          <thead>
            <tr>
              <th className={entete}>Tâche</th>
              <th className={entete}>Durée</th>
              <th className={entete}>Début au plus tôt</th>
              <th className={entete}>Début au plus tard</th>
              <th className={entete}>Marge totale</th>
              <th className={entete}>Marge libre</th>
            </tr>
          </thead>
          <tbody>
            {a.taches.map((d, i) => (
              <tr key={d.code} className={d.critique ? "font-bold" : undefined}>
                <th className={`${entete} text-left`}>{d.code}</th>
                <td className={cellule}>{nombreFr(o.taches[i]!.duree)}</td>
                <td className={cellule}>{nombreFr(d.tot)}</td>
                <td className={cellule}>{nombreFr(d.tard)}</td>
                <td className={cellule}>{nombreFr(d.margeTotale)}</td>
                <td className={cellule}>{nombreFr(d.margeLibre)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">En gras : tâches critiques (marge totale nulle).</p>
    </div>
  );
}

/** Tâche en cours de saisie : les antériorités suivent un identifiant, pas le code (qu'on peut retaper). */
type TacheSaisie = { id: number; code: string; libelle: string; duree: number; avant: number[] };
type OrdoSaisi = Omit<Ordonnancement, "taches"> & { taches: TacheSaisie[] };

function versSaisie(o: Ordonnancement): OrdoSaisi {
  const ids = new Map(o.taches.map((t, i) => [t.code, i]));
  return { ...o, taches: o.taches.map((t, i) => ({ ...t, id: i, avant: t.avant.map((c) => ids.get(c)!) })) };
}

function depuisSaisie(o: OrdoSaisi): Ordonnancement {
  const codes = new Map(o.taches.map((t) => [t.id, t.code.trim()]));
  return normaliserOrdo({
    ...o,
    taches: o.taches.map((t) => ({ ...t, code: t.code.trim(), avant: t.avant.flatMap((id) => (codes.has(id) ? [codes.get(id)!] : [])) })),
  });
}

export function DialogueOrdonnancement({
  ordo,
  onValider,
  onFermer,
}: {
  ordo: OrdoEnCours | null;
  onValider: (o: Ordonnancement) => void;
  onFermer: () => void;
}) {
  const [o, setO] = useState<OrdoSaisi>(() => versSaisie(ORDO_DEFAUT));
  useEffect(() => {
    if (ordo) setO(versSaisie(ordo.attrs ? normaliserOrdo(ordo.attrs) : ORDO_DEFAUT));
  }, [ordo]);

  const maj = (p: Partial<OrdoSaisi>) => setO((x) => ({ ...x, ...p }));
  const majTache = (i: number, p: Partial<TacheSaisie>) =>
    setO((x) => ({ ...x, taches: x.taches.map((t, k) => (k === i ? { ...t, ...p } : t)) }));
  const basculer = (i: number, id: number) =>
    setO((x) => ({
      ...x,
      taches: x.taches.map((t, k) => (k === i ? { ...t, avant: t.avant.includes(id) ? t.avant.filter((c) => c !== id) : [...t.avant, id] } : t)),
    }));
  const retirer = (id: number) =>
    setO((x) => ({ ...x, taches: x.taches.filter((t) => t.id !== id).map((t) => ({ ...t, avant: t.avant.filter((c) => c !== id) })) }));
  const ajouter = () =>
    setO((x) => ({
      ...x,
      taches: [...x.taches, { id: Math.max(-1, ...x.taches.map((t) => t.id)) + 1, code: codeLibre(depuisSaisie(x)), libelle: "", duree: 1, avant: [] }],
    }));
  const codes = o.taches.map((t) => t.code.trim());
  const doublon = (c: string) => codes.filter((x) => x === c.trim()).length > 1;
  const propre = depuisSaisie(o);
  const erreur = codes.some((c) => !c)
    ? "Chaque tâche a besoin d'un code."
    : codes.some(doublon)
      ? "Deux tâches ont le même code."
      : !analyser(propre).ok
        ? "Retirez le circuit dans les antériorités."
        : null;

  return (
    <DialogueDessin
      ouvert={Boolean(ordo)}
      titre={ordo?.pos === undefined ? "Nouveau réseau d'ordonnancement" : "Modifier le réseau d'ordonnancement"}
      nouveau={ordo?.pos === undefined}
      formulaire={
        <>
          <Section
            titre="Tâches"
            ajouter={
              o.taches.length < LIMITES_ORDO.taches
                ? ajouter
                : undefined
            }
          >
            <p className="text-xs text-muted">Code, durée, puis les tâches qui doivent être finies avant (antérieures).</p>
            {o.taches.map((t, i) => (
              <div key={t.id} className="flex flex-col gap-1.5 border-b-2 border-line pb-2 last:border-0 last:pb-0">
                <div className={ligne}>
                  <input
                    value={t.code}
                    onChange={(e) => majTache(i, { code: e.target.value.slice(0, LIMITES_ORDO.code) })}
                    aria-label={`Code de la tâche ${i + 1}`}
                    aria-invalid={!t.code.trim() || doublon(t.code) || undefined}
                    className={`${champ} w-14 font-bold ${!t.code.trim() || doublon(t.code) ? "border-erreur" : ""}`}
                  />
                  <input
                    value={t.libelle}
                    onChange={(e) => majTache(i, { libelle: e.target.value })}
                    maxLength={LIMITES_ORDO.libelle}
                    aria-label={`Libellé de la tâche ${t.code}`}
                    placeholder="Libellé (facultatif)"
                    className={`${champ} flex-1`}
                  />
                  <Nombre valeur={t.duree} onChange={(v) => majTache(i, { duree: Math.max(0, v ?? 0) })} libelle={`Durée de la tâche ${t.code}`} className="w-16" />
                  <Supprimer onClick={() => retirer(t.id)} quoi={`la tâche ${t.code}`} />
                </div>
                {o.taches.length > 1 ? (
                  <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Tâches antérieures à ${t.code}`}>
                    <span className="mr-1 text-xs text-muted">Après</span>
                    {o.taches
                      .filter((u) => u.id !== t.id && u.code.trim())
                      .map((u) => {
                        const oui = t.avant.includes(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            aria-pressed={oui}
                            onClick={() => basculer(i, u.id)}
                            className={`min-h-8 min-w-8 rounded-full border-2 px-2 text-xs font-bold ${oui ? "border-ink bg-ink text-white" : "border-line hover:border-control"}`}
                          >
                            {u.code}
                          </button>
                        );
                      })}
                  </div>
                ) : null}
              </div>
            ))}
          </Section>

          <fieldset className="flex flex-col gap-2 rounded-2xl border-2 border-line p-3">
            <legend className="px-1 text-sm font-bold">Dessin</legend>
            <div className={ligne}>
              <span className="text-sm font-medium">Représentation</span>
              <select value={o.representation} onChange={(e) => maj({ representation: e.target.value as Representation })} aria-label="Représentation" className={champ}>
                <option value="mpm">MPM (tâches sur les sommets)</option>
                <option value="pert">PERT (tâches sur les arcs)</option>
              </select>
            </div>
            <div className={ligne}>
              <label htmlFor="unite-ordo" className="text-sm font-medium">
                Unité de durée
              </label>
              <input id="unite-ordo" value={o.unite} onChange={(e) => maj({ unite: e.target.value })} maxLength={LIMITES_ORDO.unite} placeholder="jours" className={`${champ} w-28`} />
            </div>
            {(
              [
                ["dates", "Dates au plus tôt et au plus tard (sinon cases vides à remplir)"],
                ["critique", "Chemin critique en trait épais"],
              ] as const
            ).map(([cle, texte]) => (
              <label key={cle} className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={o[cle]} onChange={(e) => maj({ [cle]: e.target.checked })} className="size-5" />
                {texte}
              </label>
            ))}
          </fieldset>
          <ResultatsOrdo o={propre} />
        </>
      }
      apercu={<SvgOrdonnancement o={propre} />}
      alt={o.alt}
      onAlt={(alt) => maj({ alt })}
      exempleAlt="Graphe MPM du projet : 5 tâches, chemin critique A, C, E"
      erreur={erreur}
      onValider={() => {
        if (!erreur) onValider(propre);
      }}
      onFermer={onFermer}
    />
  );
}

/* ---------- Graphe ---------- */

function ResultatsGraphe({ g }: { g: Graphe }) {
  if (!g.sommets.length) return null;
  const d = degres(g);
  const m = matrice(g);
  const e = g.oriente ? null : euler(g);
  const couleurs = coloration(g);
  const nbCouleurs = new Set(couleurs).size;
  const nom = (i: number) => g.sommets[i]!.nom;
  const chemin = g.chemin ? plusCourtChemin(g, g.chemin.de, g.chemin.vers) : null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-soft p-3 text-sm" aria-live="polite">
      <p>
        <span className="font-bold">Ordre {g.sommets.length}, taille {g.aretes.length}.</span>{" "}
        {g.oriente
          ? `Degrés (entrant / sortant) : ${d.map((x, i) => `${nom(i)} ${x.entrant}/${x.sortant}`).join(", ")}.`
          : `Degrés : ${d.map((x, i) => `${nom(i)} ${x.degre}`).join(", ")} (somme ${2 * g.aretes.length}).`}
      </p>
      {e ? (
        <p>
          <span className="font-bold">Euler :</span>{" "}
          {e.genre === "cycle"
            ? "cycle eulérien"
            : e.genre === "chaine"
              ? `chaîne eulérienne entre ${nom(e.extremites[0]!)} et ${nom(e.extremites[1]!)}`
              : "ni chaîne ni cycle eulérien"}{" "}
          ({e.raison}).
        </p>
      ) : null}
      {g.chemin ? (
        <p>
          <span className="font-bold">
            Plus court chemin de {nom(g.chemin.de)} à {nom(g.chemin.vers)} :
          </span>{" "}
          {chemin === "negatif"
            ? "impossible avec Dijkstra (poids négatif)."
            : chemin
              ? `${chemin.sommets.map(nom).join(" → ")}, longueur ${nombreGraphe(chemin.longueur)}.`
              : "aucun chemin."}
        </p>
      ) : null}
      <p>
        <span className="font-bold">Coloration (Welsh-Powell) :</span> {nbCouleurs} couleur{nbCouleurs > 1 ? "s" : ""} :{" "}
        {Array.from({ length: nbCouleurs }, (_, c) => `{${couleurs.flatMap((x, i) => (x === c ? [nom(i)] : [])).join(", ")}}`).join(" ")}.
        Le nombre chromatique est au plus {nbCouleurs}.
      </p>
      <div className="overflow-x-auto">
        <table className="border-collapse bg-surface text-xs" aria-label="Matrice d'adjacence">
          <thead>
            <tr>
              <td className={entete} />
              {g.sommets.map((s, i) => (
                <th key={i} className={entete}>
                  {s.nom}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {m.map((r, i) => (
              <tr key={i}>
                <th className={entete}>{nom(i)}</th>
                {r.map((v, j) => (
                  <td key={j} className={cellule}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DialogueGrapheTheorie({
  graphe,
  onValider,
  onFermer,
}: {
  graphe: GrapheEnCours | null;
  onValider: (g: Graphe) => void;
  onFermer: () => void;
}) {
  const [g, setG] = useState<Graphe>(GRAPHE_DEFAUT);
  useEffect(() => {
    if (graphe) setG(graphe.attrs ? normaliserGraphe(graphe.attrs) : GRAPHE_DEFAUT);
  }, [graphe]);

  const maj = (p: Partial<Graphe>) => setG((x) => ({ ...x, ...p }));
  const majSommet = (i: number, p: Partial<Graphe["sommets"][number]>) =>
    setG((x) => ({ ...x, sommets: x.sommets.map((s, k) => (k === i ? { ...s, ...p } : s)) }));
  const majArete = (i: number, p: Partial<Graphe["aretes"][number]>) =>
    setG((x) => ({ ...x, aretes: x.aretes.map((a, k) => (k === i ? { ...a, ...p } : a)) }));
  const libre = g.disposition === "libre";
  const choix = g.sommets.map((s, i) => (
    <option key={i} value={i}>
      {s.nom || `Sommet ${i + 1}`}
    </option>
  ));
  const mot = g.oriente ? "Arcs" : "Arêtes";

  return (
    <DialogueDessin
      ouvert={Boolean(graphe)}
      titre={graphe?.pos === undefined ? "Nouveau graphe" : "Modifier le graphe"}
      nouveau={graphe?.pos === undefined}
      formulaire={
        <>
          <Section
            titre="Sommets"
            ajouter={
              g.sommets.length < LIMITES_GRAPHE.sommets
                ? () => maj({ sommets: [...g.sommets, { nom: String.fromCharCode(65 + (g.sommets.length % 26)), x: 5, y: 5 }] })
                : undefined
            }
          >
            {libre ? <p className="text-xs text-muted">Coordonnées de 0 à 10 (x vers la droite, y vers le haut).</p> : null}
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {g.sommets.map((s, i) => (
                <div key={i} className={ligne}>
                  <input
                    value={s.nom}
                    onChange={(e) => majSommet(i, { nom: e.target.value })}
                    maxLength={LIMITES_GRAPHE.nom}
                    aria-label={`Nom du sommet ${i + 1}`}
                    className={`${champ} w-16 font-bold`}
                  />
                  {libre ? (
                    <>
                      <Nombre valeur={s.x} onChange={(v) => majSommet(i, { x: v ?? 0 })} libelle={`Abscisse de ${s.nom}`} className="w-12" />
                      <Nombre valeur={s.y} onChange={(v) => majSommet(i, { y: v ?? 0 })} libelle={`Ordonnée de ${s.nom}`} className="w-12" />
                    </>
                  ) : null}
                  <Supprimer onClick={() => setG((x) => retirerSommet(x, i))} quoi={`le sommet ${s.nom}`} />
                </div>
              ))}
            </div>
          </Section>

          <Section
            titre={mot}
            ajouter={
              g.sommets.length && g.aretes.length < LIMITES_GRAPHE.aretes
                ? () => maj({ aretes: [...g.aretes, { de: 0, vers: Math.min(1, g.sommets.length - 1), poids: null }] })
                : undefined
            }
          >
            <p className="text-xs text-muted">Poids facultatif (distance, coût, durée). Une arête d'un sommet vers lui-même fait une boucle.</p>
            {g.aretes.map((a, i) => (
              <div key={i} className={ligne}>
                <select value={a.de} onChange={(e) => majArete(i, { de: Number(e.target.value) })} aria-label={`Origine ${i + 1}`} className={`${champ} max-w-28`}>
                  {choix}
                </select>
                <span aria-hidden="true">{g.oriente ? "→" : "–"}</span>
                <select value={a.vers} onChange={(e) => majArete(i, { vers: Number(e.target.value) })} aria-label={`Extrémité ${i + 1}`} className={`${champ} max-w-28`}>
                  {choix}
                </select>
                <Nombre valeur={a.poids} vide onChange={(v) => majArete(i, { poids: v })} libelle={`Poids ${i + 1}`} className="w-16" />
                <Supprimer onClick={() => maj({ aretes: g.aretes.filter((_, k) => k !== i) })} quoi={`${g.oriente ? "l'arc" : "l'arête"} ${i + 1}`} />
              </div>
            ))}
          </Section>

          <fieldset className="flex flex-col gap-2 rounded-2xl border-2 border-line p-3">
            <legend className="px-1 text-sm font-bold">Dessin</legend>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={g.oriente} onChange={(e) => maj({ oriente: e.target.checked })} className="size-5" />
              Graphe orienté (flèches)
            </label>
            <div className={ligne}>
              <span className="text-sm font-medium">Sommets</span>
              <select value={g.disposition} onChange={(e) => maj({ disposition: e.target.value === "libre" ? "libre" : "cercle" })} aria-label="Placement des sommets" className={champ}>
                <option value="cercle">En cercle</option>
                <option value="libre">Placés par coordonnées</option>
              </select>
            </div>
            <div className={ligne}>
              <span className="text-sm font-medium">Surligner le plus court chemin</span>
              <select
                value={g.chemin?.de ?? ""}
                onChange={(e) => {
                  const de = e.target.value === "" ? null : Number(e.target.value);
                  const vers = g.chemin?.vers ?? (de === 0 ? 1 : 0);
                  maj({ chemin: de === null || de === vers ? null : { de, vers } });
                }}
                aria-label="Départ du plus court chemin"
                className={`${champ} max-w-28`}
              >
                <option value="">Aucun</option>
                {choix}
              </select>
              {g.chemin ? (
                <>
                  <span aria-hidden="true">→</span>
                  <select
                    value={g.chemin.vers}
                    onChange={(e) => {
                      const vers = Number(e.target.value);
                      maj({ chemin: vers === g.chemin!.de ? null : { de: g.chemin!.de, vers } });
                    }}
                    aria-label="Arrivée du plus court chemin"
                    className={`${champ} max-w-28`}
                  >
                    {choix}
                  </select>
                </>
              ) : null}
            </div>
          </fieldset>
          <ResultatsGraphe g={normaliserGraphe(g)} />
        </>
      }
      apercu={<SvgGraphe g={normaliserGraphe(g)} />}
      alt={g.alt}
      onAlt={(alt) => maj({ alt })}
      exempleAlt="Graphe pondéré de 5 villes et des routes qui les relient"
      onValider={() => onValider(normaliserGraphe(g))}
      onFermer={onFermer}
    />
  );
}
