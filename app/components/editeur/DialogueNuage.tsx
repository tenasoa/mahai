import { useEffect, useState } from "react";

import { SvgNuage } from "~/components/document/SvgNuage";
import { FormError } from "~/components/ui/Field";
import {
  LIMITES_NUAGE,
  NUAGE_DEFAUT,
  calculer,
  ecrireSerie,
  equationDroite,
  lireSerie,
  nombreFr,
  normaliserNuage,
  type Ajustement,
  type Nuage,
} from "~/lib/document/nuage";
import { BoutonModele, DialogueDessin } from "./DialogueDessin";
import { Nombre, Section, champ, ligne } from "./DialogueGraphique";

/** Éditeur d'un nuage de points : série double, ajustement, options ; aperçu et calculs pour le corrigé. */

export type NuageEnCours = { attrs: Record<string, unknown> | null; pos?: number };

const serie = (xs: number[], ys: number[]) => xs.map((x, i) => ({ x, y: ys[i]! }));

const MODELES: { nom: string; o: Partial<Nuage> }[] = [
  { nom: "Nuage seul", o: { ajustement: "aucun", pointMoyen: false, equation: false } },
  { nom: "Méthode de Mayer", o: { ajustement: "mayer", pointMoyen: true, equation: true } },
  { nom: "Moindres carrés", o: { ajustement: "moindres-carres", pointMoyen: true, equation: true } },
  {
    nom: "Années, origine imposée",
    o: {
      points: serie([2015, 2016, 2017, 2018, 2019, 2020], [52, 55, 59, 61, 66, 70]),
      nomX: "années",
      nomY: "y",
      ajustement: "moindres-carres",
      pointMoyen: true,
      equation: false,
      origineX: 2014,
      origineY: 50,
      pasX: 1,
      pasY: 5,
      lecture: 2024,
    },
  },
];

const AJUSTEMENTS: { id: Ajustement; nom: string }[] = [
  { id: "aucun", nom: "Aucune droite" },
  { id: "mayer", nom: "Droite de Mayer" },
  { id: "moindres-carres", nom: "Moindres carrés" },
];

/** Calculs pour le corrigé : moyennes, variances, covariance, r, points moyens et droite. */
function Resultats({ o }: { o: Nuage }) {
  const c = calculer(o);
  if (!c) return null;
  const n = (v: number) => nombreFr(v, 3);
  const point = (p: { x: number; y: number }) => `(${n(p.x)} ; ${n(p.y)})`;
  return (
    <div className="rounded-2xl bg-soft p-3 text-sm" aria-live="polite">
      <p className="font-bold">Calculs ({c.n} points)</p>
      <ul className="mt-1 flex flex-col gap-0.5 tabular-nums">
        <li>
          x̄ = {n(c.G.x)}, ȳ = {n(c.G.y)} ; G {point(c.G)}
        </li>
        <li>
          V(x) = {n(c.vx)}, V(y) = {n(c.vy)}, cov(x, y) = {n(c.cov)}
        </li>
        {c.r !== null ? <li>r = {nombreFr(c.r, 4)}</li> : null}
        {c.mayer ? (
          <li>
            G₁ {point(c.mayer.G1)} ({c.mayer.k} premiers points), G₂ {point(c.mayer.G2)} ({c.n - c.mayer.k} derniers)
          </li>
        ) : null}
        {c.droite ? <li className="font-bold">{equationDroite(c.droite, 4)}</li> : null}
        {c.droite && o.lecture !== null ? (
          <li>
            Pour x = {n(o.lecture)} : y ≈ {n(c.droite.a * o.lecture + c.droite.b)}
          </li>
        ) : null}
        {o.ajustement !== "aucun" && !c.droite ? <li>Pas de droite : les abscisses ne sont pas assez différentes.</li> : null}
      </ul>
    </div>
  );
}

export function DialogueNuage({
  nuage,
  onValider,
  onFermer,
}: {
  nuage: NuageEnCours | null;
  onValider: (o: Nuage) => void;
  onFermer: () => void;
}) {
  const [o, setO] = useState<Nuage>(NUAGE_DEFAUT);
  const [texteX, setTexteX] = useState("");
  const [texteY, setTexteY] = useState("");

  const charger = (n: Nuage) => {
    setO(n);
    setTexteX(ecrireSerie(n.points.map((p) => p.x)));
    setTexteY(ecrireSerie(n.points.map((p) => p.y)));
  };
  useEffect(() => {
    if (nuage) charger(nuage.attrs ? normaliserNuage(nuage.attrs) : NUAGE_DEFAUT);
  }, [nuage]);

  // Les deux lignes du tableau : appliquées dès qu'elles ont autant de valeurs l'une que l'autre.
  const lx = lireSerie(texteX);
  const ly = lireSerie(texteY);
  const erreur =
    lx.erreur ??
    ly.erreur ??
    (lx.valeurs.length !== ly.valeurs.length
      ? `${lx.valeurs.length} valeurs de x pour ${ly.valeurs.length} valeurs de y.`
      : lx.valeurs.length > LIMITES_NUAGE.points
        ? `${LIMITES_NUAGE.points} points au plus.`
        : null);
  const majSerie = (tx: string, ty: string) => {
    setTexteX(tx);
    setTexteY(ty);
    const a = lireSerie(tx);
    const b = lireSerie(ty);
    if (!a.erreur && !b.erreur && a.valeurs.length === b.valeurs.length && a.valeurs.length <= LIMITES_NUAGE.points) {
      setO((x) => ({ ...x, points: serie(a.valeurs, b.valeurs) }));
    }
  };
  const maj = (p: Partial<Nuage>) => setO((x) => ({ ...x, ...p }));

  return (
    <DialogueDessin
      ouvert={Boolean(nuage)}
      titre={nuage?.pos === undefined ? "Nouveau nuage de points" : "Modifier le nuage de points"}
      nouveau={nuage?.pos === undefined}
      modeles={MODELES.map((m) => (
        <BoutonModele key={m.nom} onClick={() => charger({ ...o, ...m.o, alt: o.alt })}>
          {m.nom}
        </BoutonModele>
      ))}
      formulaire={
        <>
          <Section titre="Série statistique">
            <p className="text-xs text-muted">
              Une ligne par variable, comme dans le tableau de l'énoncé : valeurs séparées par des espaces ou des points-virgules,
              virgule ou point pour les décimales.
            </p>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Valeurs de x
              <input value={texteX} onChange={(e) => majSerie(e.target.value, texteY)} inputMode="decimal" className={champ} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Valeurs de y
              <input value={texteY} onChange={(e) => majSerie(texteX, e.target.value)} inputMode="decimal" className={champ} />
            </label>
            <FormError message={erreur ?? undefined} />
            <div className={ligne}>
              <span className="text-sm text-muted">Noms des axes</span>
              <input value={o.nomX} onChange={(e) => maj({ nomX: e.target.value })} maxLength={LIMITES_NUAGE.texte} aria-label="Nom de l'axe des abscisses" placeholder="x" className={`${champ} w-28`} />
              <input value={o.nomY} onChange={(e) => maj({ nomY: e.target.value })} maxLength={LIMITES_NUAGE.texte} aria-label="Nom de l'axe des ordonnées" placeholder="y" className={`${champ} w-28`} />
            </div>
          </Section>

          <Section titre="Ajustement affine">
            <div className={ligne}>
              <select value={o.ajustement} onChange={(e) => maj({ ajustement: e.target.value as Ajustement })} aria-label="Méthode d'ajustement" className={champ}>
                {AJUSTEMENTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nom}
                  </option>
                ))}
              </select>
              {o.ajustement === "mayer" ? (
                <>
                  <span className="text-sm text-muted">premier groupe : les</span>
                  <Nombre valeur={o.coupure || null} vide onChange={(n) => maj({ coupure: Math.max(0, Math.round(n ?? 0)) })} libelle="Nombre de points du premier groupe" />
                  <span className="text-sm text-muted">premiers points (vide : la moitié)</span>
                </>
              ) : null}
            </div>
            {o.ajustement !== "aucun" ? (
              <div className={ligne}>
                <span className="text-sm text-muted">Estimer y pour x =</span>
                <Nombre valeur={o.lecture} vide onChange={(n) => maj({ lecture: n })} libelle="Abscisse de l'estimation" className="w-24" />
                <span className="text-sm text-muted">(traits de lecture en pointillés)</span>
              </div>
            ) : null}
          </Section>

          <fieldset className="flex flex-col gap-2 rounded-2xl border-2 border-line p-3">
            <legend className="px-1 text-sm font-bold">Afficher</legend>
            {(
              [
                ["pointMoyen", o.ajustement === "mayer" ? "Points moyens G, G₁ et G₂" : "Point moyen G"],
                ["equation", "Équation de la droite sur le dessin"],
                ["grille", "Quadrillage"],
              ] as const
            ).map(([cle, texte]) => (
              <label key={cle} className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={o[cle]} onChange={(e) => maj({ [cle]: e.target.checked })} className="size-5" />
                {texte}
              </label>
            ))}
            <div className={ligne}>
              <span className="text-sm font-medium">Origine du repère</span>
              <Nombre valeur={o.origineX} vide onChange={(n) => maj({ origineX: n })} libelle="Abscisse de l'origine du repère" className="w-20" />
              <Nombre valeur={o.origineY} vide onChange={(n) => maj({ origineY: n })} libelle="Ordonnée de l'origine du repère" className="w-20" />
              <span className="text-sm text-muted">(vide : automatique)</span>
            </div>
            <div className={ligne}>
              <span className="text-sm font-medium">Graduations tous les</span>
              <Nombre valeur={o.pasX || null} vide onChange={(n) => maj({ pasX: Math.max(0, n ?? 0) })} libelle="Pas des graduations en x" />
              <span className="text-sm text-muted">en x,</span>
              <Nombre valeur={o.pasY || null} vide onChange={(n) => maj({ pasY: Math.max(0, n ?? 0) })} libelle="Pas des graduations en y" />
              <span className="text-sm text-muted">en y</span>
            </div>
          </fieldset>
          <Resultats o={o} />
        </>
      }
      apercu={<SvgNuage o={normaliserNuage(o)} />}
      alt={o.alt}
      onAlt={(alt) => setO((x) => ({ ...x, alt }))}
      exempleAlt="Nuage de 6 points et droite d'ajustement de Mayer passant par G₁ et G₂"
      onValider={() => onValider(normaliserNuage(o))}
      onFermer={onFermer}
    />
  );
}
