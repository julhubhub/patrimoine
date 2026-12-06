# Notre patrimoine — règles du projet

> Complète les règles globales (`~/.claude/CLAUDE.md`). En cas de conflit, ce fichier l'emporte.

## Le projet
- Application web privée pour un couple de 26 ans (Julien et Elea) : suivre le patrimoine, le budget et des objectifs, avec des conseils adaptés à leur âge et à leur profil. Elle remplace un Excel rempli à la main chaque mois.
- MVP en 8 étapes, détaillées dans `PROGRESS.md` : tableau de bord façon Finary, import de l'historique Excel, bilan mensuel en 2 minutes, budget modulaire, objectifs et projections, conseils.
- Les conseils sont pédagogiques et ne sont jamais présentés comme un conseil financier réglementé.

## Hébergement
- Page privée hébergée par Claude (« artefact ») : https://claude.ai/artifact/Vkrg4mhqu8Ei41Sqoymbrn
- Données dans la base de l'artefact (capacité `db`), identité avec `user`, avis de Claude avec `sample`. Documentation : skill `artifact-capabilities`.
- Partage : invitation par e-mail au niveau « Éditeur », le seul qui permet à une personne extérieure d'écrire dans la base. Jamais « Toute personne disposant du lien ».
- Publier ou republier la page exige l'accord de Julien.

## Autorisations accordées par Julien
- Commit et envoi (push) sur GitHub (`origin`, branche `main`) autorisés à la fin d'une étape dont toutes les vérifications passent (accord du 2026-12-06). Le message de commit figure toujours dans le bilan.
- Toujours interdit sans nouvel accord : `push --force`, réécriture de l'historique, suppression de branche.

## Stack
- Vite 8 (assemblage du site), React 19 (interface), TypeScript 7 (typage), Vitest 5 (tests).
- CSS simple avec variables (`src/styles.css`), thèmes clair et sombre.
- Graphiques prévus avec Recharts : à installer à l'étape 3, avec accord.

## Commandes
- `npm run dev` : lance le site en local sur http://localhost:5173
- `npm run check` : types + tests + build. À lancer après chaque changement de code.
- `npm test`, `npm run typecheck`, `npm run build` séparément si besoin.
- Ajouter une dépendance (après accord) : `npm install <paquet> --before=<date d'il y a 2 semaines>`, pour écarter les versions publiées trop récemment.

## Structure
- `src/domain/` : calculs et règles métier, en fonctions pures, chacune testée dans un fichier `*.test.ts` voisin.
- `src/data/` : accès aux données (base de l'artefact, ou données fictives en local). À venir.
- `src/features/` : les écrans. À venir.
- `private/` : vraies données (exports de l'Excel…). Ignoré par Git, jamais publié.
- `docs/DECISIONS.md` : journal des décisions. `PROGRESS.md` : avancement.

## Conventions
- Code et noms en anglais ; commentaires, documentation et messages de commit en français.
- Montants en euros (nombres) ; affichage avec `formatEuro` (`src/domain/money.ts`).
- Les données lues dans la base sont du texte non fiable : affichage par React uniquement, jamais `dangerouslySetInnerHTML`.
- Développement et tests avec des données fictives uniquement.

## Pièges connus
- `Intl.NumberFormat` en `fr-FR` produit `-1 234 €` avec une espace fine insécable (U+202F) entre les milliers et une espace insécable (U+00A0) avant `€` : normaliser ces espaces dans les tests.
- `signDisplay: 'negative'` (pas de « -0 € ») exige `lib: ES2023` dans `tsconfig.json`.
- Une session T3 Code ouverte avant l'installation de Node ne le trouve pas : préfixer la commande par `$env:Path = "C:\Program Files\nodejs;" + $env:Path`, ou redémarrer T3 Code.
