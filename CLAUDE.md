# CLAUDE.md

Guide pour travailler sur Mah.ai v2. Langue de travail : **français**.

- Le produit, les choix et le découpage en vagues : `docs/brief.md`.
- L'identité visuelle « Mosaïque » et ses règles : `DESIGN.md`.

## Commandes

Gestionnaire de paquets : **pnpm** (pas npm ni yarn).

```bash
pnpm dev         # serveur de dev (Vite + runtime Workers local, bindings simulés)
pnpm typecheck   # wrangler types + react-router typegen + tsc
pnpm test        # tests unitaires (Vitest)
pnpm build       # build de production
pnpm run deploy  # build + wrangler deploy en production (pas `pnpm deploy`, commande interne de pnpm)
pnpm run deploy:preprod  # build + déploiement sur mahai-preprod.tenasoa.workers.dev

pnpm db:generate         # génère une migration SQL dans drizzle/ depuis app/db/schema.ts
pnpm db:migrate:local    # applique les migrations à la base locale (.wrangler/)
pnpm db:migrate:preprod  # … à la base D1 mahai-preprod
pnpm db:migrate:prod     # … à la base D1 mahai (production)
```

Sous Windows, lancer `wrangler` depuis PowerShell : c'est là que la connexion OAuth est lue.

Environnements : la racine de `wrangler.jsonc` est la production, `env.preprod` la préprod.
Toujours tester en préprod (migrations puis déploiement) avant la production.

## Base de données et comptes

- **D1** (SQLite) avec **Drizzle ORM**. Schéma dans `app/db/schema.ts` ; ne jamais modifier une
  migration déjà appliquée, en générer une nouvelle.
- **Better Auth** : configuration dans `app/lib/auth/auth.server.ts`, routes HTTP sous
  `/api/auth/*`. Les écrans `connexion` / `inscription` appellent l'API côté serveur et recopient
  les cookies (`redirectAvecCookies`).
- Mots de passe hachés en PBKDF2-SHA256 natif (`app/lib/auth/password.ts`) : le scrypt par défaut
  est trop coûteux en CPU pour un Worker.
- `getSession(request)` / `requireSession(request)` dans `app/lib/auth/session.server.ts` pour
  protéger une route.
- Le rôle (`eleve`, `contributeur`, `etablissement`, `moderateur`, `admin`) n'est jamais modifiable
  par l'utilisateur ; une contrainte CHECK le protège aussi en base.
- Secret `BETTER_AUTH_SECRET` : `.dev.vars` en local, `wrangler secret put` ailleurs.
- Connexion Google facultative : active seulement si `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`
  sont posés (`googleActif()`). Mise en place : `docs/google-oauth.md`.
- Emails (mot de passe oublié, confirmation d'email) envoyés par l'API Gmail d'un compte dédié,
  en arrière-plan (`envoyerEnFond`, `app/lib/email/`). Actifs seulement si les 4 secrets
  `GMAIL_*` sont posés (`emailActif()`). Mise en place : `docs/gmail-envoi.md`.
- Limitation des tentatives stockée en base (table `rate_limit`). Les formulaires appellent
  Better Auth via `appelerAuth()` (handler HTTP) et non `auth.api.*`, qui contourne la limite.

## Catalogue et éditeur de sujets

- Sujets : table `sujet` (énoncé et corrigé en **JSON TipTap**), séries et coefficients dans
  `sujet_serie`. Accès dans `app/lib/catalogue/` ; formulaire vérifié par `lireFormulaireSujet`.
- Examens (`app/lib/catalogue/examens.ts`) : l'accueil et les filtres listent les examens
  nationaux un par un, puis deux rubriques d'une seule entrée chacune (`choixExamen`,
  `OptionsExamens`) : « Examens des établissements » (examens dont `examen.categorie` vaut
  `etablissement`, réglée dans `/admin/listes`) et « Sujets libres » (sujets de source
  `contributeur`). Elles passent dans le paramètre `examen` (`?examen=etablissements|libres`,
  filtre `rubrique`) ; ces deux identifiants sont refusés comme nom d'examen.
- Espace contributeur (`/contribuer`, `app/lib/catalogue/contribution*.ts`) : les rôles
  `contributeur` et `etablissement` (et modérateur, admin) écrivent leurs sujets avec le même
  éditeur que l'admin (`admin.sujet.tsx` sert aussi `/contribuer/nouveau` et `/contribuer/:id`,
  mode choisi par l'URL ; l'auteur n'ouvre que ses sujets). Source imposée (`sourceAuteur`).
  Le sujet reste `brouillon` ; `sujet.moderation` vaut `soumis` (attend un modérateur, plus
  modifiable par l'auteur, qui peut le « reprendre ») ou `renvoye` (avec `note_moderation`).
  Relecture dans `/admin/moderation` ; « Enregistrer et publier » efface la relecture. Les
  brouillons non soumis d'un contributeur n'apparaissent pas dans `/admin/sujets`. Devenir
  contributeur : demande depuis le profil (table `demande_contributeur`), acceptée ou refusée par
  un admin dans `/admin/contributeurs`, qui change aussi les rôles élève / contributeur /
  établissement (jamais modérateur ni admin). L'envoi d'images (`/admin/medias`) est ouvert aux
  auteurs.
- Tout document reçu passe par `nettoyerDocument` (`app/lib/document/nettoyer.ts`, liste blanche de
  nœuds, marques et attributs) avant l'enregistrement. Ajouter un nœud = l'ajouter là, dans
  `RenduDocument` (lecture élève, sans TipTap) et dans l'éditeur (`app/components/editeur/`).
- Barème : `points` commun, ou `pointsSeries` (identifiant de série → points) quand il diffère.
- Formules : KaTeX dessiné **côté navigateur** (trop coûteux en CPU pour un Worker), mhchem pour
  `\ce{…}` ; saisie visuelle MathLive chargée seulement dans le dialogue de l'admin.
- Admin sous `/admin` (rôles `admin` et `moderateur`, `requireEditeur`) ; les autres voient un 404.
  Sur ordinateur, ses pages s'élargissent (tableau des sujets filtrable par URL, listes et images
  en deux colonnes) ; l'éditeur de sujet prend toute la largeur (`handle.large`).
- Outils de l'éditeur (`app/lib/document/outils.ts`) : image, document numéroté, encadré, note,
  extrait, chimie, code, algorithme, diagramme, schéma, chronogramme, logique, graphique,
  géométrie, probabilités, avancement, optique, niveaux, variations, nuage, graphes, molécule, génétique, frise, statistique, carte. Profil par matière (`matiere.outils`, `null` = tous)
  réglé dans `/admin/listes` ; menu « / » et bouton « Insérer… » (`app/components/editeur/commandes.tsx`).
- Aide de l'éditeur (`/aide/editeur`, publique, lien « Aide » de l'admin et bas du panneau
  « Insérer… ») : une fiche par outil dans `app/lib/aide/editeur.ts` (usage, commandes, champs
  du dialogue, pièges, exemples), filtre `?matiere=` d'après le profil. Les exemples sont des
  documents TipTap passés par `nettoyerDocument` et dessinés par `RenduDocument`, présentés comme
  démonstrations (valeurs fictives dites telles) ; images de démonstration dans `public/exemples/`
  (clés factices au format R2, prop `medias` de `RenduDocument`). Ajouter un outil ou une commande
  = ajouter sa fiche, sinon `editeur.test.ts` échoue (titres des commandes vérifiés aussi).
- Images : bucket R2 `MEDIAS` (clés `m/<uuid>.<ext>`), envoi par `/admin/medias` (type vérifié par
  les premiers octets, 5 Mo max., compressées en WebP dans le navigateur), lecture par `/medias/*`.
  `/admin/images` repère les images citées par aucun sujet (brouillons compris) et les supprime
  (rôle admin, jamais celles envoyées depuis moins de 24 h) : `app/lib/medias/nettoyage*.ts`.
- Bibliothèques lourdes (Mermaid, highlight.js, MathLive, Excalidraw, WaveDrom, SmilesDrawer) : seulement dans
  `charger.client.ts`, chargées à la demande. Ne rien exécuter au chargement d'un module partagé
  avec le serveur.
- Électronique (`app/components/editeur/electronique.tsx`) : schémas Excalidraw enregistrés en PNG
  dans R2 avec la scène incluse (« Modifier » la relit depuis l'image), bibliothèques de symboles
  dans `app/lib/document/symboles.ts` (électricité et logique CEI, mécanique et champs ; choix
  retenu dans le navigateur) ; chronogrammes WaveDrom (SVG passé par DOMPurify, `<use>` limité
  aux références `#…`) ; tableaux de Karnaugh (`app/lib/document/karnaugh.ts`).
- Sciences (`app/components/editeur/sciences.tsx`) : graphiques dans un repère décrits par des
  données (`app/lib/document/graphique.ts`) et dessinés en SVG **sur le serveur**
  (`SvgGraphique`) ; les expressions passent par l'analyseur maison `expression.ts` (jamais
  `eval`). Tableaux de signes et de variations (`variations.ts`, textes en LaTeX). Molécules en
  SMILES dessinées dans le navigateur par SmilesDrawer (`dessinerMolecule`).
- Géométrie (nœud `geometrie`, logique dans `app/lib/document/geometrie.ts`, dessin `SvgFigure`
  sur le serveur, dialogue `DialogueFigure`) : points placés ou construits (milieu, projeté,
  intersection, symétrique ; un point ne cite que des points définis avant lui), désignés par leur
  nom (« A », « B1 », « A' ») ; segments, droites, demi-droites, vecteurs, polygones, cercles et
  angles avec le codage (traits, arcs, angle droit). Le cadre suit la figure ; dans le dialogue,
  on fait glisser un point et on double-clique pour en ajouter un.
- Arbre de probabilités (nœud `probabilites`, `app/lib/document/probabilites.ts`, dessin
  `ArbreProbabilites`) : branches imbriquées (4 niveaux), noms et probabilités en LaTeX posés en
  HTML sur des traits SVG ; probabilité des issues calculée en option, en fractions exactes.
- Optique (nœud `optique`, `app/lib/document/optique.ts`, dessin `SvgOptique` sur le serveur) :
  lentilles minces (f' > 0 convergente), objet AB ou à l'infini ; images par la relation de
  conjugaison, en chaîne d'une lentille à l'autre ; rayons de construction suivis à travers
  toutes les lentilles, prolongements virtuels en pointillés. Le dialogue affiche OA', γ et la
  nature de l'image pour le corrigé.
- Nuage de points (nœud `nuage`, `app/lib/document/nuage.ts`, dessin `SvgNuage` sur le serveur,
  dialogue `DialogueNuage`) : série double saisie comme le tableau de l'énoncé, point moyen G,
  droite de Mayer (G₁, G₂ : groupes dans l'ordre du tableau, la moitié par défaut) ou des moindres
  carrés (variances divisées par n), estimation lue en pointillés, origine du repère imposée. Le
  dialogue affiche moyennes, variances, covariance, r et l'équation pour le corrigé.
- Niveaux d'énergie (nœud `niveaux`, `app/lib/document/niveaux.ts`, dessin `SvgNiveaux` sur le
  serveur, dialogue `DialogueNiveaux`) : niveaux En en eV (noms avec indices « E_1 »), échelle
  proportionnelle ou niveaux également espacés, étiquettes écartées quand les niveaux sont
  proches ; transitions fléchées (émission vers le bas, absorption vers le haut) portant leur
  texte ou λ = hc / ΔE, calculée avec les constantes h, c et 1 eV de l'énoncé. Le dialogue
  donne ΔE, λ, ν et le domaine (UV, visible, IR) pour le corrigé.
- Disposition des figures (`app/lib/document/miseEnPage.ts`) : attributs `taille` (% de la
  colonne) et `position` (centrée, gauche, droite, texte autour à gauche ou à droite) communs aux
  images et aux blocs dessinés (`BLOCS_DISPOSABLES`), gardés par `nettoyerDocument` seulement
  quand ils changent quelque chose. Éditeur : extension `DispositionFigures` (attributs globaux
  et décoration) et bouton « Disposition » dans l'en-tête du bloc (`disposition.tsx`). Lecture :
  `RenduDocument` enveloppe la figure dans `.disposee` ; requête de conteneur sur
  `.rendu-document` : sous 30rem, pas de texte autour et les dessins en pleine largeur.
- QCM et textes à trous (nœuds `qcm` et `trous`, `app/lib/document/qcm.ts`, lecture `Qcm.tsx`,
  dialogues `DialogueQcm.tsx`) : toujours disponibles, sans profil de matière. La question
  s'écrit dans le sujet ; le bloc porte les choix (cochés justes, radio si un seul juste, cases
  sinon) ou le texte avec ses trous `[[réponse|variante]]` (majuscules et espaces ignorés, pas
  les accents), liste de mots facultative avec intrus, explication. Les réponses sont dans
  l'énoncé (le corrigé est public de toute façon) : l'élève coche puis « Vérifier » après
  hydratation, jamais en mode examen (`RenduDocument examen`). Formules entre dollars dans les
  textes (`decouperFormules`). L'éditeur montre les bonnes réponses (`revele`).
- Ordonnancement (nœud `ordonnancement`, `app/lib/document/ordonnancement.ts`, dessin
  `SvgOrdonnancement`, dialogue `DialogueOrdonnancement` dans `DialogueGraphes.tsx`) : tâches
  (code, durée, antérieures cochées) ; dates au plus tôt et au plus tard, marges totale et libre,
  chemins critiques ; circuit signalé et refusé. Réseau MPM (cases Début/tâches/Fin, arcs portant
  la durée de la tâche de départ) ou PERT (`reseauPert` : un événement par ensemble d'antérieures,
  tâches fictives seulement si nécessaires). Colonnes par niveau, ordre par barycentre (`disposer`),
  arcs courbés quand ils passeraient sur un nœud ; sur téléphone, défilement horizontal.
- Graphe (nœud `graphe`, `app/lib/document/graphe.ts`, `SvgGraphe`, `DialogueGrapheTheorie`) :
  sommets en cercle ou par coordonnées (0 à 10), arêtes ou arcs, boucles, arêtes multiples
  courbées, poids ; plus court chemin surligné (Dijkstra, refusé si poids négatif). Le dialogue
  donne ordre, taille, degrés, Euler, coloration de Welsh-Powell et matrice d'adjacence. Outil
  « graphes » du profil de matière (à cocher dans `/admin/listes` pour les matières déjà réglées).
- Tableau d'avancement (nœud `avancement`, `app/lib/document/avancement.ts`, `TableauAvancement`) :
  équation en mhchem, quantités initiales saisies (nombre, notation scientifique, symbole,
  « excès », vide) ; lignes « en cours » et « état final », x_max et réactif limitant déduits,
  écrits dans la notation et avec les chiffres significatifs de l'énoncé.
- Histoire-géo (`app/components/editeur/histoire.tsx`, dialogues sur le cadre commun
  `DialogueDessin`) : frise chronologique (nœud `frise`, `app/lib/document/frise.ts`, dessin
  `SvgFrise` ; périodes en bandes, événements rangés en lignes sans chevauchement, années avant
  notre ère négatives) et diagramme statistique (nœud `statistique`,
  `app/lib/document/statistique.ts`, dessin `SvgStatistique` : barres, courbe, secteurs, pyramide
  des âges, ombrothermique avec P = 2T). Données saisies ou collées depuis un tableur ; les modèles
  ne donnent que la structure (mois, tranches d'âge), jamais de valeurs. Carte à légender (nœud
  `carte`, `app/lib/document/carte.ts`, dessin `CarteDessin`) : fond de carte envoyé dans R2 (ou
  fond blanc), chaque ligne de la légende définit un figuré (zone, ligne, flèche, point ; titres
  de parties) que l'on pose en cliquant sur la carte ; noms de lieux en HTML, coordonnées en
  fraction du fond.
- Insérer un bloc alors qu'un autre est sélectionné l'ajoute après lui, sans le remplacer.
- SVT (`app/components/editeur/genetique.tsx`, logique dans `app/lib/document/genetique.ts`) :
  arbre généalogique (individus rangés par génération, unions « au suivant », parent repéré par
  son indice dans la génération précédente ; SVG dessiné sur le serveur) et échiquier de
  croisement (génotype déduit des gamètes, « A//a » = chromosomes homologues, « ; » sépare les
  gènes). Repères sur une image (`reperes` du nœud `image`, coordonnées en fraction, bouton
  « Repères ») pour les schémas à annoter.
- Export PDF filigrané : « Enregistrer en PDF » (`sujets.$slug.tsx`) poste `intent=pdf`
  (connexion obligatoire) ; l'action crée une ligne `telechargement` avec un code de 8 signes
  sans 0/O/1/I (`app/lib/telechargement/code.ts`), puis la page lance `window.print()`. À
  l'impression : filigrane diagonal gris clair sur chaque page, mention en tête et pied de page
  `@page` (Chrome/Edge) avec prénom, date et code, jamais l'e-mail. Sans code (Ctrl+P), seul un
  message s'imprime. `/admin/telechargements` retrouve un code (e-mail visible du seul rôle
  admin). Dissuasif et traçable, pas inviolable : on peut retirer le filigrane en modifiant la
  page ou le PDF.
- Correction de copie par l'IA (`/corriger`, `app/lib/correction/`, Workflow `CorrectionCopie`
  dans `workers/correction.ts`, table `correction`) : l'élève connecté choisit un sujet publié
  qui a un corrigé (`?sujet=slug`, lien « Faire corriger ma copie » sur le sujet), sa série si
  le barème en dépend, et 1 à 6 photos (réduites en JPEG dans le navigateur par `ChoixPhotos`,
  le formulaire marche aussi sans JS). Photos dans R2 sous `copies/<userId>/`, servies au seul
  auteur par `/corriger/:id/page/:n`. Le Workflow lit chaque page avec Gemma 4 (Workers AI,
  `MODELE`, vision, réflexion coupée) puis corrige d'après l'énoncé et le corrigé en texte
  numéroté (`texteNumerote`, repères « 2.3 » comme `planDocument`) et le barème (`baremeSujet`),
  réponse en JSON imposé ; `normaliserResultat` borne les points (question, puis exercice) et
  complète les repères oubliés. La page de résultat se recharge (meta refresh) tant que ça
  tourne ; échec relançable. Limites (`LIMITES_CORRECTION`) : 3 copies par élève et 25 pour le
  site sur 24 h (quota gratuit de 10 000 neurones par jour), admin sans limite par élève. Le cron
  de 3 h (`scheduled` dans `workers/app.ts`) efface les photos de plus de 30 jours.
  En local, Workers AI est toujours distant : `pnpm dev` démarre hors ligne (la correction
  échoue proprement) ; pour l'essayer, lancer depuis PowerShell `$env:MAHAI_IA='1'; pnpm dev`
  (wrangler connecté, consomme le quota du compte).
- Polices d'Excalidraw servies depuis `public/excalidraw/fonts` (copiées du paquet, sans la police
  chinoise de 13 Mo) : à recopier lors d'une mise à jour d'Excalidraw.

## Architecture

- **React Router 8** en mode framework, rendu serveur, sur **Cloudflare Workers** via
  `@cloudflare/vite-plugin`. Point d'entrée du Worker : `workers/app.ts`.
- Routes déclarées dans `app/routes.ts`. `routes/_app.tsx` est la coquille : en-tête et navigation
  du bas sur téléphone, barre du haut (`BarreHaute` : menu centré, récents et compte à droite) dès
  1024 px. Une route choisit sa largeur sur ordinateur par `export const handle: MiseEnPage =
  { large, pleine }` (`pleine` : éditeur de sujet, jusqu'à 120rem) ; le mobile ne change pas
  (les blocs propres à l'ordinateur sont en `hidden lg:…`). Les routes `api.*` sont des routes de
  ressource (JSON), par exemple `api/apercu/:slug` pour l'aperçu du catalogue.
- Plan d'un énoncé (`app/lib/document/plan.ts`) : sommaire de lecture, aperçu du catalogue et plan
  de l'éditeur ; `RenduDocument` pose les mêmes ancres avec `ancre="enonce"`.
- Préférences de lecture gardées dans le navigateur (`lireLocal` / `ecrireLocal`,
  `app/lib/clavier.ts`) : corrigé à côté, mode examen en cours, notes personnelles, sujets
  récents du menu « Récents » de la barre du haut (`app/lib/recents.ts`). Le profil les résume (« Sur cet appareil »)
  et permet de les effacer.
- Matières : couleur et pictogramme (`matiere.icone`, liste fermée `app/lib/pictogrammes.ts`,
  tracés dans `app/components/ui/Pictogramme.tsx`) ; `TuileMatiere` pour les petites tuiles.
- Variables et bindings Cloudflare : `import { env } from "cloudflare:workers"`. Après toute
  modification de `wrangler.jsonc`, relancer `pnpm cf-typegen`.
- Styles : Tailwind CSS 4, jetons dans `@theme` de `app/app.css`. Utiliser les jetons
  (`bg-ink`, `bg-maths`, `rounded-tile`…), jamais de couleur en dur.
- Composants d'interface dans `app/components/ui/`, mise en page dans `app/components/layout/`.

## Règles

- Une seule action principale (`variant="primary"`) par écran.
- Les formulaires doivent marcher sans JavaScript (`<Form method="get|post">`).
- Pas de fausses données dans l'application : un écran sans contenu affiche un `EmptyState`.
- Tout ce qui touche l'argent (solde, achats, recharges, retraits) est couvert par des tests
  avant d'être fusionné.
- Clés d'API et secrets : `wrangler secret put` en production, `.dev.vars` en local (jamais
  commités).
