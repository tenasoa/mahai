import { useId } from "react";

import { espacer, morceaux, nombreFr, texteFleche, type Niveaux } from "~/lib/document/niveaux";

/**
 * Diagramme des niveaux d'énergie dessiné en SVG (sur le serveur et dans l'éditeur) : axe des
 * énergies, un trait par niveau (nom à droite, valeur à gauche, écartés s'ils sont trop
 * proches), une flèche verticale par transition avec son texte ou la longueur d'onde calculée.
 * Styles : `.graphique` et `.niveaux` dans app.css.
 */

const LARGEUR = 540;
const HAUT = 34;
/** Hauteur du dessin pour beaucoup de niveaux ; moins quand il y en a peu. */
const HAUTEUR_MAX = 300;
const BAS = 14;
const AXE = 66;
const X0 = AXE + 14;
const X1 = 392;
/** Écart minimal entre deux étiquettes (les textes grossissent sur téléphone). */
const ECART = 18;

function Texte({ s, ...props }: { s: string } & React.SVGProps<SVGTextElement>) {
  let decalage = 0;
  return (
    <text {...props}>
      {morceaux(s).map((m, i) => {
        const vise = m.pos === "indice" ? 4 : m.pos === "exposant" ? -6 : 0;
        const dy = vise - decalage;
        decalage = vise;
        return (
          <tspan key={i} dy={dy || undefined} fontSize={m.pos === "normal" ? undefined : "75%"}>
            {m.t}
          </tspan>
        );
      })}
    </text>
  );
}

export function SvgNiveaux({ o }: { o: Niveaux }) {
  const id = `v${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  if (!o.niveaux.length) {
    return (
      <svg viewBox={`0 0 ${LARGEUR} 80`} className="graphique niveaux" role="img" aria-label={o.alt || "Niveaux d'énergie"}>
        <text x={LARGEUR / 2} y={44} textAnchor="middle" className="graduation">
          Aucun niveau
        </text>
      </svg>
    );
  }

  // Hauteur de chaque niveau : à l'échelle des énergies, ou par rang (niveaux également espacés).
  const energies = o.niveaux.map((n) => n.energie);
  const distinctes = [...new Set(energies)].sort((a, b) => a - b);
  const HAUTEUR = Math.max(150, Math.min(HAUTEUR_MAX, (distinctes.length - 1) * 75));
  const hauteurTotale = HAUT + HAUTEUR + BAS;
  const bas = HAUT + HAUTEUR;
  let Y: (i: number) => number;
  if (o.echelle === "reguliere") {
    const pas = HAUTEUR / Math.max(1, distinctes.length - 1);
    Y = (i) => bas - distinctes.indexOf(energies[i]!) * pas;
  } else {
    let min = Math.min(...energies);
    let max = Math.max(...energies);
    if (max - min < 1e-9) {
      min -= 1;
      max += 1;
    }
    Y = (i) => HAUT + ((max - energies[i]!) / (max - min)) * HAUTEUR;
  }
  const ys = o.niveaux.map((_, i) => Y(i));
  const etiquettes = espacer(ys, ECART);

  const n = o.transitions.length;
  const marge = 26;
  const pasT = (X1 - X0 - 2 * marge) / Math.max(1, n);
  const fleches = o.transitions.map((t, i) => {
    const x = X0 + marge + (i + 0.5) * pasT;
    const y1 = ys[t.de]!;
    const y2 = ys[t.vers]!;
    const texte = texteFleche(o, t);
    // Texte couché le long de la flèche quand il ne tient pas entre deux flèches.
    const couche = texte.length * 9 + 10 > pasT && Math.abs(y2 - y1) > texte.length * 6;
    // Texte au milieu du plus grand intervalle libre de la flèche, pas sur un niveau qu'elle traverse.
    const haut = Math.min(y1, y2);
    const basF = Math.max(y1, y2);
    const reperes = [haut, ...ys.filter((y) => y > haut + 0.5 && y < basF - 0.5), basF].sort((a, b) => a - b);
    let milieu = (y1 + y2) / 2;
    let plusGrand = -1;
    for (let k = 1; k < reperes.length; k++) {
      const ecart = reperes[k]! - reperes[k - 1]!;
      if (ecart > plusGrand) {
        plusGrand = ecart;
        milieu = (reperes[k]! + reperes[k - 1]!) / 2;
      }
    }
    return { x, y1, y2, texte, couche, milieu };
  });

  return (
    <svg viewBox={`0 0 ${LARGEUR} ${hauteurTotale}`} className="graphique niveaux" role="img" aria-label={o.alt || "Niveaux d'énergie"}>
      <defs>
        <marker id={`${id}-a`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="pointe" />
        </marker>
        <marker id={`${id}-t`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="pointe-transition" />
        </marker>
      </defs>

      <g className="axes">
        <line x1={AXE} x2={AXE} y1={bas + 8} y2={HAUT - 22} markerEnd={`url(#${id}-a)`} />
        <text x={AXE + 8} y={HAUT - 16} className="etiquette">
          E (eV)
        </text>
        {ys.map((y, i) => (
          <line key={i} x1={AXE - 3} x2={AXE + 3} y1={y} y2={y} />
        ))}
      </g>

      <g className="niveau">
        {ys.map((y, i) => (
          <line key={i} x1={X0} x2={X1} y1={y} y2={y} />
        ))}
      </g>

      <g>
        {o.niveaux.map((niv, i) => {
          const y = ys[i]!;
          const ye = etiquettes[i]!;
          const deplace = Math.abs(ye - y) > 0.5;
          return (
            <g key={i}>
              {niv.nom ? (
                <>
                  {deplace ? <path d={`M${X1 + 2} ${y}L${X1 + 12} ${ye}`} className="renvoi" /> : null}
                  <Texte s={niv.nom} x={X1 + 16} y={ye + 4} className="nom-niveau" />
                </>
              ) : null}
              {o.energies ? (
                <text x={AXE - 7} y={ye + 4} textAnchor="end" className="graduation">
                  {nombreFr(niv.energie)}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>

      <g>
        {fleches.map((f, i) => (
          <g key={i}>
            <line x1={f.x} x2={f.x} y1={f.y1} y2={f.y2} className="transition" markerEnd={`url(#${id}-t)`} />
            {f.texte ? (
              f.couche ? (
                <Texte s={f.texte} x={f.x - 6} y={f.milieu} textAnchor="middle" transform={`rotate(-90 ${f.x - 6} ${f.milieu})`} className="etiquette texte-transition" />
              ) : (
                <Texte s={f.texte} x={f.x + 6} y={f.milieu + 4} className="etiquette texte-transition" />
              )
            ) : null}
          </g>
        ))}
      </g>
    </svg>
  );
}
