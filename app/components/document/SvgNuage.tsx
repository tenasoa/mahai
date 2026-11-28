import { useId } from "react";

import { calculer, equationDroite, fenetre, nombreFr, type Nuage } from "~/lib/document/nuage";

/**
 * Nuage de points dessiné en SVG (sur le serveur et dans l'éditeur) : points en croix, point
 * moyen G (et G₁, G₂ pour Mayer), droite d'ajustement, lecture d'une estimation en pointillés.
 * Les axes partent du coin bas gauche de la fenêtre (l'origine imposée par l'énoncé, ou une
 * valeur ronde sous les données). Styles : `.graphique` et `.nuage` dans app.css.
 */

const LARGEUR = 520;
const HAUTEUR = 330;
const GAUCHE = 46;
const HAUT = 26;
const DROITE = 22;
const BAS = 34;

/** Une graduation sur `pas` reçoit un nombre, pour garder au moins `ecart` px entre deux nombres. */
const tousLes = (nb: number, longueur: number, ecart: number) => Math.max(1, Math.ceil(ecart / (longueur / Math.max(1, nb))));

export function SvgNuage({ o }: { o: Nuage }) {
  const id = `n${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const c = calculer(o);
  const f = fenetre(o, c);
  const X = (x: number) => GAUCHE + ((x - f.xmin) / (f.xmax - f.xmin)) * LARGEUR;
  const Y = (y: number) => HAUT + ((f.ymax - y) / (f.ymax - f.ymin)) * HAUTEUR;
  const droite = GAUCHE + LARGEUR;
  const bas = HAUT + HAUTEUR;

  const gx: number[] = [];
  for (let k = 0; f.xmin + k * f.pasX <= f.xmax + 1e-9; k++) gx.push(f.xmin + k * f.pasX);
  const gy: number[] = [];
  for (let k = 0; f.ymin + k * f.pasY <= f.ymax + 1e-9; k++) gy.push(f.ymin + k * f.pasY);
  const largeurNombre = Math.max(...gx.map((v) => nombreFr(v, 4).length)) * 7 + 8;
  const sautX = tousLes(gx.length - 1, LARGEUR, largeurNombre);
  const sautY = tousLes(gy.length - 1, HAUTEUR, 18);
  const origine = f.xmin === 0 && f.ymin === 0;

  const d = c?.droite ?? null;
  const yDe = (x: number) => (d ? d.a * x + d.b : 0);
  const estimation = d && o.lecture !== null ? { x: o.lecture, y: yDe(o.lecture) } : null;

  // Équation dans le coin haut que la droite laisse libre (gauche si elle monte, droite sinon),
  // sous la valeur lue sur l'axe si elle est tout en haut.
  const valeurEnHaut = estimation ? Y(estimation.y) < HAUT + 40 : false;
  const posEquation =
    d && o.equation
      ? d.a >= 0
        ? { x: GAUCHE + 12, y: HAUT + (valeurEnHaut ? 46 : 18), ancre: "start" as const }
        : { x: droite - 10, y: HAUT + 18, ancre: "end" as const }
      : null;

  const moyens = [
    ...(c && o.pointMoyen ? [{ nom: "G", p: c.G }] : []),
    ...(c?.mayer && o.pointMoyen ? [{ nom: "G₁", p: c.mayer.G1 }, { nom: "G₂", p: c.mayer.G2 }] : []),
  ];

  return (
    <svg viewBox={`0 0 ${GAUCHE + LARGEUR + DROITE} ${HAUT + HAUTEUR + BAS}`} className="graphique nuage" role="img" aria-label={o.alt || "Nuage de points"}>
      <defs>
        <clipPath id={`${id}-f`}>
          <rect x={GAUCHE} y={HAUT} width={LARGEUR} height={HAUTEUR} />
        </clipPath>
        <marker id={`${id}-p`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="pointe" />
        </marker>
      </defs>

      {o.grille ? (
        <g className="grille">
          {gx.map((v) => (
            <line key={`x${v}`} x1={X(v)} x2={X(v)} y1={HAUT} y2={bas} />
          ))}
          {gy.map((v) => (
            <line key={`y${v}`} x1={GAUCHE} x2={droite} y1={Y(v)} y2={Y(v)} />
          ))}
        </g>
      ) : null}

      <g className="axes">
        <line x1={GAUCHE} x2={droite + 12} y1={bas} y2={bas} markerEnd={`url(#${id}-p)`} />
        <line x1={GAUCHE} x2={GAUCHE} y1={bas} y2={HAUT - 12} markerEnd={`url(#${id}-p)`} />
        {gx.map((v, i) => (
          <g key={`x${v}`}>
            <line x1={X(v)} x2={X(v)} y1={bas - 3} y2={bas + 3} />
            {i % sautX || (origine && i === 0) ? null : (
              <text x={X(v)} y={bas + 16} textAnchor="middle" className="graduation">
                {nombreFr(v, 4)}
              </text>
            )}
          </g>
        ))}
        {gy.map((v, i) => (
          <g key={`y${v}`}>
            <line x1={GAUCHE - 3} x2={GAUCHE + 3} y1={Y(v)} y2={Y(v)} />
            {i % sautY || (origine && i === 0) ? null : (
              <text x={GAUCHE - 6} y={Y(v) + 4} textAnchor="end" className="graduation">
                {nombreFr(v, 4)}
              </text>
            )}
          </g>
        ))}
        {origine ? (
          <text x={GAUCHE - 6} y={bas + 16} textAnchor="end" className="graduation">
            O
          </text>
        ) : null}
        {o.nomX ? (
          <text x={droite + 10} y={bas - 8} textAnchor="end" className="etiquette">
            {o.nomX}
          </text>
        ) : null}
        {o.nomY ? (
          <text x={GAUCHE + 8} y={HAUT - 2} className="etiquette">
            {o.nomY}
          </text>
        ) : null}
      </g>

      <g clipPath={`url(#${id}-f)`}>
        {d ? <line x1={X(f.xmin)} y1={Y(yDe(f.xmin))} x2={X(f.xmax)} y2={Y(yDe(f.xmax))} className="trace trace-0" /> : null}
        {estimation ? (
          <path d={`M${X(estimation.x)} ${bas}V${Y(estimation.y)}H${GAUCHE}`} className="projection" />
        ) : null}
      </g>

      <g className="croix">
        {o.points.map((p, i) =>
          p.x < f.xmin || p.x > f.xmax || p.y < f.ymin || p.y > f.ymax ? null : (
            <path key={i} d={`M${X(p.x) - 4} ${Y(p.y) - 4}l8 8m0 -8l-8 8`} />
          ),
        )}
      </g>

      <g>
        {moyens.map((m) => (
          <g key={m.nom}>
            <circle cx={X(m.p.x)} cy={Y(m.p.y)} r="3.6" className={m.nom === "G" ? "point" : "point-creux"} />
            <text x={X(m.p.x) - 7} y={Y(m.p.y) - 7} textAnchor="end" className="etiquette">
              {m.nom}
            </text>
          </g>
        ))}
        {estimation && estimation.y >= f.ymin && estimation.y <= f.ymax ? (
          <text x={GAUCHE + 6} y={Y(estimation.y) - 6} className="etiquette lecture">
            {nombreFr(estimation.y, 2)}
          </text>
        ) : null}
        {posEquation && d ? (
          <text x={posEquation.x} y={posEquation.y} textAnchor={posEquation.ancre} className="etiquette equation">
            {equationDroite(d, 3)}
          </text>
        ) : null}
      </g>
    </svg>
  );
}
