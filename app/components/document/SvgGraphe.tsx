import { useId } from "react";

import { nombreGraphe, plusCourtChemin, positions, type Graphe } from "~/lib/document/graphe";

/**
 * Graphe en SVG (serveur et éditeur) : sommets nommés, arêtes droites (courbées quand plusieurs
 * relient les deux mêmes sommets), boucles, flèches si le graphe est orienté, poids au milieu.
 * Plus court chemin demandé : arêtes et sommets en trait épais. Styles : `.graphe` dans app.css.
 */

const LARGEUR = 480;
const HAUTEUR = 340;
const MARGE = 34;
const ECART = 30;

export function SvgGraphe({ g }: { g: Graphe }) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const alt = g.alt || (g.oriente ? "Graphe orienté" : "Graphe");
  if (!g.sommets.length) {
    return (
      <svg viewBox={`0 0 ${LARGEUR} 80`} className="graphique graphe" role="img" aria-label={alt}>
        <text x={LARGEUR / 2} y={44} textAnchor="middle" className="graduation">
          Aucun sommet
        </text>
      </svg>
    );
  }

  const p = positions(g).map((q) => ({ x: MARGE + q.x * (LARGEUR - 2 * MARGE), y: MARGE + q.y * (HAUTEUR - 2 * MARGE) }));
  const rayon = g.sommets.map((s) => Math.max(15, s.nom.length * 4.2 + 7));
  const chemin = g.chemin ? plusCourtChemin(g, g.chemin.de, g.chemin.vers) : null;
  const surArete = new Set(chemin && typeof chemin === "object" ? chemin.aretes : []);
  const surSommet = new Set(chemin && typeof chemin === "object" ? chemin.sommets : []);

  // Arêtes parallèles (ou arcs dans les deux sens) : courbées de part et d'autre.
  const groupes = new Map<string, number[]>();
  g.aretes.forEach((x, k) => {
    const cle = x.de < x.vers ? `${x.de}-${x.vers}` : `${x.vers}-${x.de}`;
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle)!.push(k);
  });

  const traits = g.aretes.map((x, k) => {
    const a = p[x.de]!;
    const ra = rayon[x.de]!;
    const rb = rayon[x.vers]!;
    const classe = `arete${surArete.has(k) ? " chemin" : ""}`;
    const fin = g.oriente ? `url(#${id}-${surArete.has(k) ? "c" : "a"})` : undefined;
    const poids = x.poids !== null ? nombreGraphe(x.poids) : null;

    if (x.de === x.vers) {
      // Boucle au-dessus du sommet.
      const boucles = groupes.get(`${x.de}-${x.de}`)!;
      const h = 34 + boucles.indexOf(k) * 14;
      const d = `M${a.x - ra * 0.6} ${a.y - ra * 0.8} C${a.x - 26} ${a.y - ra - h} ${a.x + 26} ${a.y - ra - h} ${a.x + ra * 0.6} ${a.y - ra * 0.8}`;
      return (
        <g key={k} className={classe}>
          <path d={d} markerEnd={fin} />
          {poids !== null ? (
            <text x={a.x} y={a.y - ra - h * 0.75 - 4} textAnchor="middle" className="poids">
              {poids}
            </text>
          ) : null}
        </g>
      );
    }

    const b = p[x.vers]!;
    const groupe = groupes.get(x.de < x.vers ? `${x.de}-${x.vers}` : `${x.vers}-${x.de}`)!;
    // Normale orientée toujours du plus petit indice vers le plus grand : deux arcs opposés s'écartent.
    const [u, v] = x.de < x.vers ? [a, b] : [b, a];
    const lg = Math.hypot(v.x - u.x, v.y - u.y) || 1;
    const nx = -(v.y - u.y) / lg;
    const ny = (v.x - u.x) / lg;
    const decalage = (groupe.indexOf(k) - (groupe.length - 1) / 2) * ECART;
    const cx = (a.x + b.x) / 2 + nx * decalage;
    const cy = (a.y + b.y) / 2 + ny * decalage;
    // Extrémités au bord des cercles, dans la direction du point de contrôle.
    const vers = (q: { x: number; y: number }, r: number) => {
      const l = Math.hypot(cx - q.x, cy - q.y) || 1;
      return { x: q.x + ((cx - q.x) / l) * r, y: q.y + ((cy - q.y) / l) * r };
    };
    const s = vers(a, ra);
    const e = vers(b, rb + (g.oriente ? 1 : 0));
    const milieu = { x: 0.25 * s.x + 0.5 * cx + 0.25 * e.x, y: 0.25 * s.y + 0.5 * cy + 0.25 * e.y };
    // Poids décalé du trait, du côté de la courbure (au-dessus pour une arête droite).
    const cote = decalage === 0 ? (ny > 0 ? -1 : 1) : Math.sign(decalage);
    return (
      <g key={k} className={classe}>
        <path d={`M${s.x} ${s.y} Q${cx} ${cy} ${e.x} ${e.y}`} markerEnd={fin} />
        {poids !== null ? (
          <text x={milieu.x + nx * 11 * cote} y={milieu.y + ny * 11 * cote + 4} textAnchor="middle" className="poids">
            {poids}
          </text>
        ) : null}
      </g>
    );
  });

  const longueur = chemin && typeof chemin === "object" ? `, plus court chemin de longueur ${nombreGraphe(chemin.longueur)}` : "";
  return (
    <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} className="graphique graphe" role="img" aria-label={`${alt}${longueur}`}>
      <defs>
        <marker id={`${id}-a`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L10 5L0 10z" className="pointe" />
        </marker>
        <marker id={`${id}-c`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0L10 5L0 10z" className="pointe-chemin" />
        </marker>
      </defs>
      {traits}
      {g.sommets.map((s, i) => (
        <g key={i} className={`sommet${surSommet.has(i) ? " chemin" : ""}`}>
          <circle cx={p[i]!.x} cy={p[i]!.y} r={rayon[i]} />
          <text x={p[i]!.x} y={p[i]!.y + 5} textAnchor="middle">
            {s.nom}
          </text>
        </g>
      ))}
    </svg>
  );
}
