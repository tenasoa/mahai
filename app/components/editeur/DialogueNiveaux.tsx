import { useEffect, useState } from "react";

import { SvgNiveaux } from "~/components/document/SvgNiveaux";
import {
  CONSTANTES,
  LIMITES_NIVEAUX,
  NIVEAUX_DEFAUT,
  longueurOnde,
  niveauxHydrogene,
  nombreFr,
  nomSimple,
  normaliserNiveaux,
  photon,
  retirerNiveau,
  scientifique,
  type Echelle,
  type Niveaux,
  type Transition,
} from "~/lib/document/niveaux";
import { BoutonModele, DialogueDessin } from "./DialogueDessin";
import { Nombre, Section, Supprimer, champ, ligne } from "./DialogueGraphique";

/** Éditeur d'un diagramme des niveaux d'énergie : niveaux, transitions, constantes ; aperçu et calculs pour le corrigé. */

export type NiveauxEnCours = { attrs: Record<string, unknown> | null; pos?: number };

/** Transitions de tous les niveaux de `depart` à `fin` (indices) vers le niveau `arrivee`. */
const serie = (arrivee: number, depart: number, fin: number): Transition[] =>
  Array.from({ length: fin - depart + 1 }, (_, k) => ({ de: depart + k, vers: arrivee, texte: "" }));

const MODELES: { nom: string; o: Partial<Niveaux> }[] = [
  { nom: "Hydrogène", o: { niveaux: niveauxHydrogene(), transitions: [], echelle: "proportionnelle" } },
  { nom: "Série de Lyman", o: { niveaux: niveauxHydrogene(), transitions: serie(0, 1, 4), echelle: "proportionnelle" } },
  { nom: "Série de Balmer", o: { niveaux: niveauxHydrogene(), transitions: serie(1, 2, 5), echelle: "proportionnelle" } },
];

const DOMAINES = { UV: "ultraviolet", visible: "visible", IR: "infrarouge" } as const;

/** Pour le corrigé : énergie, longueur d'onde et fréquence du photon de chaque transition. */
function Resultats({ o }: { o: Niveaux }) {
  if (!o.transitions.length) return null;
  const nom = (i: number) => nomSimple(o.niveaux[i]!.nom) || `niveau ${i + 1}`;
  return (
    <div className="rounded-2xl bg-soft p-3 text-sm" aria-live="polite">
      <p className="font-bold">Photons (λ = hc / ΔE)</p>
      <ul className="mt-1 flex flex-col gap-1.5 tabular-nums">
        {o.transitions.map((t, i) => {
          const p = photon(o, t);
          return (
            <li key={i}>
              <span className="font-medium">
                {nom(t.de)} → {nom(t.vers)}
              </span>{" "}
              ({p.emission ? "émission" : "absorption"}) : ΔE = {nombreFr(p.ev, 3)} eV = {scientifique(p.joules)} J
              {p.lambda !== null ? (
                <>
                  {" "}
                  ; λ = {scientifique(p.lambda)} m ≈ {longueurOnde(p.lambda)} ({DOMAINES[p.domaine!]}) ; ν = {scientifique(p.frequence)} Hz
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function DialogueNiveaux({
  niveaux,
  onValider,
  onFermer,
}: {
  niveaux: NiveauxEnCours | null;
  onValider: (o: Niveaux) => void;
  onFermer: () => void;
}) {
  const [o, setO] = useState<Niveaux>(NIVEAUX_DEFAUT);
  useEffect(() => {
    if (niveaux) setO(niveaux.attrs ? normaliserNiveaux(niveaux.attrs) : NIVEAUX_DEFAUT);
  }, [niveaux]);

  const maj = (p: Partial<Niveaux>) => setO((x) => ({ ...x, ...p }));
  const majNiveau = (i: number, p: Partial<Niveaux["niveaux"][number]>) =>
    setO((x) => ({ ...x, niveaux: x.niveaux.map((n, k) => (k === i ? { ...n, ...p } : n)) }));
  const majTransition = (i: number, p: Partial<Transition>) =>
    setO((x) => ({ ...x, transitions: x.transitions.map((t, k) => (k === i ? { ...t, ...p } : t)) }));
  const ajouterNiveau = () =>
    setO((x) => {
      const haut = x.niveaux.length ? Math.max(...x.niveaux.map((n) => n.energie)) : -10;
      return { ...x, niveaux: [...x.niveaux, { nom: `E_${x.niveaux.length + 1}`, energie: Math.min(0, haut + 1) }] };
    });
  const ajouterTransition = () =>
    setO((x) => ({ ...x, transitions: [...x.transitions, { de: Math.min(1, x.niveaux.length - 1), vers: 0, texte: "" }] }));

  const choixNiveaux = o.niveaux.map((n, i) => (
    <option key={i} value={i}>
      {nomSimple(n.nom) || `Niveau ${i + 1}`} ({nombreFr(n.energie)} eV)
    </option>
  ));

  return (
    <DialogueDessin
      ouvert={Boolean(niveaux)}
      titre={niveaux?.pos === undefined ? "Nouveau diagramme des niveaux d'énergie" : "Modifier les niveaux d'énergie"}
      nouveau={niveaux?.pos === undefined}
      modeles={MODELES.map((m) => (
        <BoutonModele key={m.nom} onClick={() => setO({ ...o, ...m.o })}>
          {m.nom}
        </BoutonModele>
      ))}
      formulaire={
        <>
          <Section titre="Niveaux (énergie en eV)" ajouter={o.niveaux.length < LIMITES_NIVEAUX.niveaux ? ajouterNiveau : undefined}>
            <p className="text-xs text-muted">« E_1 » s'écrit E₁, « E_{'{12}'} » E₁₂ ; « n = ∞ » pour l'état ionisé (0 eV).</p>
            {o.niveaux.map((n, i) => (
              <div key={i} className={ligne}>
                <input
                  value={n.nom}
                  onChange={(e) => majNiveau(i, { nom: e.target.value })}
                  maxLength={LIMITES_NIVEAUX.texte}
                  aria-label={`Nom du niveau ${i + 1}`}
                  placeholder="n = 1"
                  className={`${champ} w-28`}
                />
                <Nombre valeur={n.energie} onChange={(v) => majNiveau(i, { energie: v ?? 0 })} libelle={`Énergie du niveau ${i + 1} en eV`} className="w-24" />
                <span className="text-sm text-muted">eV</span>
                <Supprimer onClick={() => setO((x) => retirerNiveau(x, i))} quoi={`le niveau ${i + 1}`} />
              </div>
            ))}
          </Section>

          <Section
            titre="Transitions"
            ajouter={o.niveaux.length >= 2 && o.transitions.length < LIMITES_NIVEAUX.transitions ? ajouterTransition : undefined}
          >
            <p className="text-xs text-muted">Vers un niveau plus bas : émission ; plus haut : absorption. Sans texte, la flèche porte la longueur d'onde calculée.</p>
            {o.transitions.map((t, i) => (
              <div key={i} className={ligne}>
                <select value={t.de} onChange={(e) => majTransition(i, { de: Number(e.target.value) })} aria-label={`Niveau de départ de la transition ${i + 1}`} className={`${champ} max-w-40`}>
                  {choixNiveaux}
                </select>
                <span aria-hidden="true">→</span>
                <select value={t.vers} onChange={(e) => majTransition(i, { vers: Number(e.target.value) })} aria-label={`Niveau d'arrivée de la transition ${i + 1}`} className={`${champ} max-w-40`}>
                  {choixNiveaux}
                </select>
                <input
                  value={t.texte}
                  onChange={(e) => majTransition(i, { texte: e.target.value })}
                  maxLength={LIMITES_NIVEAUX.texte}
                  aria-label={`Texte de la flèche ${i + 1}`}
                  placeholder="λ_1"
                  className={`${champ} w-24`}
                />
                <Supprimer onClick={() => setO((x) => ({ ...x, transitions: x.transitions.filter((_, k) => k !== i) }))} quoi={`la transition ${i + 1}`} />
                {t.de === t.vers ? <span className="text-sm text-muted">(même niveau : ignorée)</span> : null}
              </div>
            ))}
          </Section>

          <fieldset className="flex flex-col gap-2 rounded-2xl border-2 border-line p-3">
            <legend className="px-1 text-sm font-bold">Dessin</legend>
            <div className={ligne}>
              <span className="text-sm font-medium">Échelle</span>
              <select value={o.echelle} onChange={(e) => maj({ echelle: e.target.value as Echelle })} aria-label="Échelle des énergies" className={champ}>
                <option value="proportionnelle">Proportionnelle aux énergies</option>
                <option value="reguliere">Niveaux également espacés</option>
              </select>
            </div>
            {(
              [
                ["energies", "Valeurs des énergies sur l'axe"],
                ["longueurs", "Longueur d'onde sur les flèches sans texte"],
              ] as const
            ).map(([cle, texte]) => (
              <label key={cle} className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={o[cle]} onChange={(e) => maj({ [cle]: e.target.checked })} className="size-5" />
                {texte}
              </label>
            ))}
          </fieldset>

          <Section titre="Constantes de l'énoncé">
            <div className={ligne}>
              <span className="text-sm">h =</span>
              <Nombre valeur={o.h} onChange={(v) => maj({ h: v && v > 0 ? v : CONSTANTES.h })} libelle="Constante de Planck h en J·s" className="w-28" />
              <span className="text-sm text-muted">J·s,</span>
              <span className="text-sm">c =</span>
              <Nombre valeur={o.c} onChange={(v) => maj({ c: v && v > 0 ? v : CONSTANTES.c })} libelle="Célérité de la lumière c en m/s" className="w-24" />
              <span className="text-sm text-muted">m/s</span>
            </div>
            <div className={ligne}>
              <span className="text-sm">1 eV =</span>
              <Nombre valeur={o.ev} onChange={(v) => maj({ ev: v && v > 0 ? v : CONSTANTES.ev })} libelle="Valeur de 1 eV en joules" className="w-28" />
              <span className="text-sm text-muted">J (écrire 6,62e-34 pour 6,62·10⁻³⁴)</span>
            </div>
          </Section>
          <Resultats o={normaliserNiveaux(o)} />
        </>
      }
      apercu={<SvgNiveaux o={normaliserNiveaux(o)} />}
      alt={o.alt}
      onAlt={(alt) => setO((x) => ({ ...x, alt }))}
      exempleAlt="Niveaux d'énergie de l'atome d'hydrogène et transition de n = 3 vers n = 2"
      onValider={() => onValider(normaliserNiveaux(o))}
      onFermer={onFermer}
    />
  );
}
