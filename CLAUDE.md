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
- Aperçu du tableau de bord avec données fictives (privé) : https://claude.ai/artifact/3rUbZGbrhk12bGVXYAkyRz
- Publier : `npm run build:artifact` écrit `dist-artifact/` (pour un autre titre : `npm run build`, puis `node scripts/build-artifact.mjs --title "…"`) ; copier `index.html` et `assets/` dans le dossier de travail de Claude (l'outil de publication refuse les fichiers du dossier du projet) ; publier `index.html` avec le script en `files` et retirer l'ancien script (`null`) lors d'une mise à jour. Avant : relire `index.html` en entier, inventorier les modules du script (build avec `--sourcemap` dans un dossier temporaire) et y chercher des données privées.

## Autorisations accordées par Julien
- Commit et envoi (push) sur GitHub (`origin`, branche `main`) autorisés à la fin d'une étape dont toutes les vérifications passent (accord du 2026-12-06). Le message de commit figure toujours dans le bilan.
- Toujours interdit sans nouvel accord : `push --force`, réécriture de l'historique, suppression de branche.

## Stack
- Vite 8 (assemblage du site), React 19 (interface), TypeScript 7 (typage), Vitest 5 (tests).
- CSS simple avec variables : 4 thèmes (Ardoise par défaut, Noir & or, Océan, Forêt), chacun en clair et en sombre, dans `src/theme/themes.css`. Le choix est retenu dans le navigateur (localStorage), donc par appareil.
- Graphiques : Recharts 3.11 (installé le 2026-12-06 avec accord). Graphique adaptable avec la prop `responsive` et `width`/`height` à `"100%"`, dans un conteneur à hauteur fixe (`.chart`).

## Commandes
- `npm run dev` : lance le site en local sur http://localhost:5173
- États à vérifier dans le navigateur : ajouter `?demo=empty` (aucun compte), `?demo=error` (erreur de chargement) ou `?demo=slow` (chargement de 2 secondes) à l'adresse.
- `npm run check` : types + tests + build. À lancer après chaque changement de code.
- `npm test`, `npm run typecheck`, `npm run build` séparément si besoin.
- `npm run build:artifact` : build puis page au format Claude dans `dist-artifact/` (recréé à chaque fois). Contrôle local : `npm run preview -- --outDir dist-artifact`, puis ouvrir `/local-check.html` (la page dans le squelette ajouté par Claude).
- Ajouter une dépendance (après accord) : `npm install <paquet> --before=<date d'il y a 2 semaines>`, pour écarter les versions publiées trop récemment.

## Structure
- `src/domain/` : calculs et règles métier, en fonctions pures, chacune testée dans un fichier `*.test.ts` voisin.
- `src/data/` : accès aux données. `repository.ts` est le point d'entrée unique (aujourd'hui les données fictives, la base de l'artefact à l'étape 5b) ; `demoData.ts` décrit le couple fictif Alex et Sam.
- `src/components/` : morceaux d'interface partagés (choix en pastilles, états chargement / vide / erreur).
- `src/theme/` : apparence. `themes.css` (couleurs des 4 thèmes), `appearance.ts` (lecture, enregistrement et application du choix), `AppearanceMenu.tsx` (bouton « Apparence » de la barre du haut).
- `src/features/<écran>/` : les écrans, avec leur CSS. Aujourd'hui `dashboard/` (patrimoine, courbe, répartition, comptes).
- `scripts/` : outils de publication (`artifact-page.ts` transforme la page, testée ; `build-artifact.mjs` l'applique au build).
- `private/` : vraies données (exports de l'Excel…). Ignoré par Git, jamais publié.
- `docs/DECISIONS.md` : journal des décisions. `PROGRESS.md` : avancement.

## Conventions
- Code et noms en anglais ; commentaires, documentation et messages de commit en français.
- Montants en euros (nombres) ; affichage avec `formatEuro` (`src/domain/money.ts`).
- Les données lues dans la base sont du texte non fiable : affichage par React uniquement, jamais `dangerouslySetInnerHTML`.
- Développement et tests avec des données fictives uniquement.
- Couleurs : uniquement les variables de `src/theme/themes.css` (clair et sombre avec `light-dark()`). Toute nouvelle couleur de graphique passe d'abord le validateur du skill `dataviz`, avec les vraies paires de couleurs voisines et le fond de chaque thème (`--surface`).
- Nouveau thème : un bloc `[data-palette='…']` dans `themes.css` avec exactement les mêmes variables que les autres, et une entrée dans `PALETTES` (`appearance.ts`). `themes.test.ts` vérifie la présence du bloc, la liste des variables et les contrastes.
- Graphiques : une couleur par série, barres classées plutôt qu'anneau, un tableau « Voir les chiffres » par graphique, vert et rouge toujours avec un signe ou une flèche, texte jamais dans la couleur d'une série.

## Pièges connus
- `Intl.NumberFormat` en `fr-FR` produit `-1 234 €` avec une espace fine insécable (U+202F) entre les milliers et une espace insécable (U+00A0) avant `€` : normaliser ces espaces dans les tests.
- `signDisplay: 'negative'` (pas de « -0 € ») exige `lib: ES2023` dans `tsconfig.json`.
- Une session T3 Code ouverte avant l'installation de Node ne le trouve pas : préfixer la commande par `$env:Path = "C:\Program Files\nodejs;" + $env:Path`, ou redémarrer T3 Code.
- Mois en toutes lettres : éviter « de » devant le mois (« solde de octobre ») ; écrire « en octobre », « depuis octobre » ou « fin octobre ».
- `npm run build` avertit que le fichier JavaScript dépasse 500 kB : c'est connu (voir `PROGRESS.md`), ne pas masquer l'avertissement en relevant la limite.
- Au build, `light-dark()` est remplacé par des variables `--lightningcss-light` / `--lightningcss-dark` : vérifier les thèmes sur la page construite, pas seulement avec `npm run dev`.
- La page publiée ne maîtrise pas la balise `<html>` : la langue est portée par `<div id="root" lang="fr">` dans `index.html`.
- Sous Windows, `npm run <script> -- --option "texte avec espaces"` abîme le texte (cmd.exe y ajoute des `^`) : appeler `node` directement pour passer un texte.
- `data-theme` sur la racine appartient au visualiseur Claude (clair / sombre imposé). Nos réglages passent par `data-palette` et `data-mode` ; les règles `data-mode` restent après les règles `data-theme` dans `themes.css` pour l'emporter.
- Vitest remplace les fichiers CSS par du vide : pour lire un CSS dans un test, l'ajouter à `test.css.include` (`vite.config.ts`) et l'importer avec `?raw`.
- Le panneau « Apparence » se place par rapport à `.topbar .wrap` (en `position: relative`) : ne pas retirer cette propriété.
