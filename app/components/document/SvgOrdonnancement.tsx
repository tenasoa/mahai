import { useId } from "react";

import { analyser, disposer, nombreFr, reseauPert, type Ordonnancement } from "~/lib/document/ordonnancement";

/**
 * Réseau d'ordonnancement en SVG (serveur et éditeur), en colonnes par niveau :
 * - MPM : une case par tâche (code en haut ; date au plus tôt et au plus tard en bas), arcs
 *   portant la durée de la tâche de départ, sommets « Début » et « Fin » ;
 * - PERT : un cercle par événement (numéro ; dates au plus tôt et au plus tard), tâches sur les
 *   arcs (« A (3) »), tâches fictives en pointillés.
 * Chemin critique en trait épais. Styles : `.graphique` et `.ordonnancement` dans app.css.
 */

const COL = 100;
const LIGNE = 80;
const MARGE = 16;

function Vide({ texte, alt }: { texte: string; alt: string }) {
  return (
    <svg viewBox="0 0 540 80" className="graphique ordonnancement" role="img" aria-label={alt || texte}>
      <text x={270} y={44} textAnchor="middle" className="graduation">
        {texte}
      </text>
    </svg>
  );
}

/** Point du bord d'un rectangle (demi-largeur w, demi-hauteur h) dans la direction (dx, dy). */
function bordRect(dx: number, dy: number, w: number, h: number) {
  const t = Math.min(dx ? w / Math.abs(dx) : Infinity, dy ? h / Math.abs(dy) : Infinity);
  return { x: dx * t, y: dy * t };
}

type Point = { x: number; y: number };

/** Sur téléphone, un grand réseau défile en largeur plutôt que de devenir illisible. */
const largeurMin = (largeur: number) => `min(${Math.round(largeur * 0.72)}px, ${largeur}px)`;

/**
 * Tracé d'un arc : droit s'il ne passe sur aucun autre nœud, sinon courbé du côté qui en évite
 * le plus (de plus en plus fort). Extrémités au bord des nœuds, étiquette au milieu.
 */
function tracer(a: Point, b: Point, bord: (dx: number, dy: number) => Point, obstacles: Point[], rayon: number) {
  const autres = obstacles.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) > 1 && Math.hypot(o.x - b.x, o.y - b.y) > 1);
  const touche = (c: Point) => {
    let n = 0;
    for (let k = 1; k < 20; k++) {
      const t = k / 20;
      const x = (1 - t) * (1 - t) * a.x + 2 * t * (1 - t) * c.x + t * t * b.x;
      const y = (1 - t) * (1 - t) * a.y + 2 * t * (1 - t) * c.y + t * t * b.y;
      if (autres.some((o) => Math.hypot(o.x - x, o.y - y) < rayon)) n++;
    }
    return n;
  };
  const milieu = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const lg = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / lg;
  const ny = (b.x - a.x) / lg;
  let c = milieu;
  if (touche(c)) {
    let meilleur = Infinity;
    for (const force of [0.45, 0.8, 1.2]) {
      for (const signe of [-1, 1]) {
        const essai = { x: milieu.x + nx * signe * force * LIGNE, y: milieu.y + ny * signe * force * LIGNE };
        const n = touche(essai);
        if (n < meilleur) {
          meilleur = n;
          c = essai;
        }
      }
      if (meilleur === 0) break;
    }
  }
  const da = bord(c.x - a.x, c.y - a.y);
  const db = bord(c.x - b.x, c.y - b.y);
  const s = { x: a.x + da.x, y: a.y + da.y };
  const e = { x: b.x + db.x, y: b.y + db.y };
  const droit = c === milieu;
  return {
    d: droit ? `M${s.x} ${s.y}L${e.x} ${e.y}` : `M${s.x} ${s.y}Q${c.x} ${c.y} ${e.x} ${e.y}`,
    // Étiquette à côté du milieu de l'arc, du côté du haut (ou de la courbure).
    etiquette: (() => {
      const m = { x: 0.25 * s.x + 0.5 * c.x + 0.25 * e.x, y: 0.25 * s.y + 0.5 * c.y + 0.25 * e.y };
      const cote = droit ? (ny > 0 ? -1 : 1) : Math.sign((c.x - milieu.x) * nx + (c.y - milieu.y) * ny);
      return { x: m.x + nx * 9 * cote, y: m.y + ny * 9 * cote + 4 };
    })(),
  };
}

function Fleche({
  a,
  b,
  texte,
  critique,
  fictive,
  marque,
  bord,
  obstacles,
  rayon,
}: {
  a: Point;
  b: Point;
  texte: string;
  critique: boolean;
  fictive?: boolean;
  marque: string;
  bord: (dx: number, dy: number) => Point;
  obstacles: Point[];
  rayon: number;
}) {
  const t = tracer(a, b, bord, obstacles, rayon);
  return (
    <g className={`arc${critique ? " critique" : ""}${fictive ? " fictive" : ""}`}>
      <path d={t.d} markerEnd={`url(#${marque})`} />
      {texte ? (
        <text x={t.etiquette.x} y={t.etiquette.y} textAnchor="middle" className="etiquette-arc">
          {texte}
        </text>
      ) : null}
    </g>
  );
}

export function SvgOrdonnancement({ o }: { o: Ordonnancement }) {
  const id = `o${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const alt = o.alt || (o.representation === "pert" ? "Graphe PERT" : "Graphe MPM");
  if (!o.taches.length) return <Vide texte="Aucune tâche" alt={alt} />;
  const a = analyser(o);
  if (!a.ok) return <Vide texte={`Circuit impossible : ${a.cycle.join(" → ")} → ${a.cycle[0]}`} alt={alt} />;
  const unite = o.unite ? ` ${o.unite}` : "";
  const marques = (
    <defs>
      {/* Taille fixe : la pointe ne grossit pas avec le trait épais du chemin critique. */}
      <marker id={`${id}-a`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M0 0L10 5L0 10z" className="pointe" />
      </marker>
    </defs>
  );

  if (o.representation === "pert") {
    const r = reseauPert(o)!;
    const R = 22;
    const { ligne, lignes } = disposer(
      r.evenements.map((e) => ({ id: e.id, rang: e.rang })),
      (i) => r.arcs.filter((x) => x.vers === i).map((x) => x.de),
    );
    const rangs = Math.max(...r.evenements.map((e) => e.rang));
    const largeur = 2 * MARGE + 2 * R + rangs * COL;
    const hauteur = 2 * MARGE + 2 * R + (lignes - 1) * LIGNE + 8;
    const pos = new Map(r.evenements.map((e) => [e.id, { x: MARGE + R + e.rang * COL, y: MARGE + R + 8 + ligne.get(e.id)! * LIGNE }]));
    const critEvt = (e: { tot: number; tard: number }) => o.critique && Math.abs(e.tot - e.tard) < 1e-9;
    const bord = (dx: number, dy: number) => {
      const l = Math.hypot(dx, dy) || 1;
      return { x: (dx / l) * R, y: (dy / l) * R };
    };
    return (
      <svg viewBox={`0 0 ${largeur} ${hauteur}`} style={{ minWidth: largeurMin(largeur) }} className="graphique ordonnancement" role="img" aria-label={`${alt}, durée minimale ${nombreFr(a.duree)}${unite}`}>
        {marques}
        {r.arcs.map((x, k) => {
          return (
            <Fleche
              key={k}
              a={pos.get(x.de)!}
              b={pos.get(x.vers)!}
              obstacles={[...pos.values()]}
              rayon={R + 6}
              texte={x.tache ? `${x.tache} (${nombreFr(x.duree)})` : ""}
              critique={o.critique && x.critique}
              fictive={!x.tache}
              marque={`${id}-a`}
              bord={bord}
            />
          );
        })}
        {r.evenements.map((e) => {
          const p = pos.get(e.id)!;
          return (
            <g key={e.id} className={`noeud${critEvt(e) ? " critique" : ""}`}>
              <circle cx={p.x} cy={p.y} r={R} />
              <line x1={p.x - R} x2={p.x + R} y1={p.y} y2={p.y} />
              <line x1={p.x} x2={p.x} y1={p.y} y2={p.y + R} />
              <text x={p.x} y={p.y - 7} textAnchor="middle" className="code">
                {e.numero}
              </text>
              {o.dates ? (
                <>
                  <text x={p.x - R / 2 + 1} y={p.y + 15} textAnchor="middle" className="date">
                    {nombreFr(e.tot)}
                  </text>
                  <text x={p.x + R / 2 - 1} y={p.y + 15} textAnchor="middle" className="date">
                    {nombreFr(e.tard)}
                  </text>
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
    );
  }

  // MPM : Début (rang 0), tâches (rang ≥ 1), Fin.
  const W = 30;
  const H = 21;
  const parCode = new Map(o.taches.map((t) => [t.code, t]));
  const dates = new Map(a.taches.map((d) => [d.code, d]));
  const rangFin = Math.max(...a.taches.map((d) => d.rang)) + 1;
  const DEBUT = "\u0000debut";
  const FIN = "\u0000fin";
  const noeuds = [
    { id: DEBUT, rang: 0 },
    ...a.taches.map((d) => ({ id: d.code, rang: d.rang })),
    { id: FIN, rang: rangFin },
  ];
  const preds = (c: string): string[] => {
    if (c === DEBUT) return [];
    if (c === FIN) return a.taches.filter((d) => !d.suivantes.length).map((d) => d.code);
    const t = parCode.get(c)!;
    return t.avant.length ? t.avant : [DEBUT];
  };
  const { ligne, lignes } = disposer(noeuds, preds);
  const largeur = 2 * MARGE + 2 * W + rangFin * COL;
  const hauteur = 2 * MARGE + 2 * H + (lignes - 1) * LIGNE + 8;
  const pos = new Map(noeuds.map((n) => [n.id, { x: MARGE + W + n.rang * COL, y: MARGE + H + 8 + ligne.get(n.id)! * LIGNE }]));
  const info = (c: string) =>
    c === DEBUT
      ? { nom: "Début", tot: 0, tard: 0, critique: true, duree: 0 }
      : c === FIN
        ? { nom: "Fin", tot: a.duree, tard: a.duree, critique: true, duree: 0 }
        : { nom: c, tot: dates.get(c)!.tot, tard: dates.get(c)!.tard, critique: dates.get(c)!.critique, duree: parCode.get(c)!.duree };
  const arcs = noeuds.flatMap((n) => preds(n.id).map((p) => ({ de: p, vers: n.id })));
  const bord = (dx: number, dy: number) => bordRect(dx, dy, W, H);

  return (
    <svg viewBox={`0 0 ${largeur} ${hauteur}`} style={{ minWidth: largeurMin(largeur) }} className="graphique ordonnancement" role="img" aria-label={`${alt}, durée minimale ${nombreFr(a.duree)}${unite}`}>
      {marques}
      {arcs.map((x, k) => {
        const de = info(x.de);
        const vers = info(x.vers);
        const critique = o.critique && de.critique && vers.critique && Math.abs(de.tot + de.duree - vers.tot) < 1e-9;
        return (
          <Fleche
            key={k}
            a={pos.get(x.de)!}
            b={pos.get(x.vers)!}
            obstacles={[...pos.values()]}
            rayon={W + 6}
            texte={nombreFr(de.duree)}
            critique={critique}
            marque={`${id}-a`}
            bord={bord}
          />
        );
      })}
      {noeuds.map((n) => {
        const p = pos.get(n.id)!;
        const d = info(n.id);
        return (
          <g key={n.id} className={`noeud${o.critique && d.critique ? " critique" : ""}`}>
            <rect x={p.x - W} y={p.y - H} width={2 * W} height={2 * H} rx={4} />
            <line x1={p.x - W} x2={p.x + W} y1={p.y} y2={p.y} />
            <line x1={p.x} x2={p.x} y1={p.y} y2={p.y + H} />
            <text x={p.x} y={p.y - 7} textAnchor="middle" className="code">
              {d.nom}
            </text>
            {o.dates ? (
              <>
                <text x={p.x - W / 2} y={p.y + 15} textAnchor="middle" className="date">
                  {nombreFr(d.tot)}
                </text>
                <text x={p.x + W / 2} y={p.y + 15} textAnchor="middle" className="date">
                  {nombreFr(d.tard)}
                </text>
              </>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
