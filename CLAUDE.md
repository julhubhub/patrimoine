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
- Démonstration avec le couple fictif (privée) : https://claude.ai/artifact/3rUbZGbrhk12bGVXYAkyRz
- Publier : `npm run build:artifact` (vraie application, base de la page) écrit `dist-artifact/` ; `npm run build:artifact:demo` (démonstration) écrit `dist-artifact-demo/`. Pour un autre titre : construire, puis `node scripts/build-artifact.mjs [--demo] --title "…"`. Copier `index.html` et `assets/` dans le dossier de travail de Claude (l'outil de publication refuse les fichiers du dossier du projet) ; publier `index.html` avec le script en `files` et retirer l'ancien script (`null`) lors d'une mise à jour. Capacités de la vraie application : `{db:{}, user:{}, sample:{}}`. Avant : relire `index.html` en entier, inventorier les modules du script (build avec `--sourcemap` dans un dossier temporaire) et y chercher des données privées.

## Autorisations accordées par Julien
- Commit et envoi (push) sur GitHub (`origin`, branche `main`) autorisés à la fin d'une étape dont toutes les vérifications passent (accord du 2026-12-06). Le message de commit figure toujours dans le bilan.
- Toujours interdit sans nouvel accord : `push --force`, réécriture de l'historique, suppression de branche.

## Stack
- Vite 8 (assemblage du site), React 19 (interface), TypeScript 7 (typage), Vitest 5 (tests).
- CSS simple avec variables : 8 thèmes (4 sobres : Ardoise par défaut, Noir & or, Océan, Forêt ; 4 ambiances « jeu » avec une lueur en dégradé : Nuit d'aventure, Lagon, Aurore, Néon), chacun en clair et en sombre, dans `src/theme/themes.css`. Le choix est retenu dans le navigateur (localStorage), donc par appareil.
- Graphiques : Recharts 3.11 (installé le 2026-12-06 avec accord). Graphique adaptable avec la prop `responsive` et `width`/`height` à `"100%"`, dans un conteneur à hauteur fixe (`.chart`).

## Commandes
- `npm run dev` : lance le site en local sur http://localhost:5173
- États à vérifier dans le navigateur : ajouter à l'adresse `?demo=new` (premier lancement), `?demo=empty` (personnes seulement : ni compte ni budget), `?demo=readonly` (lecture seule), `?demo=error` (erreur de chargement) ou `?demo=slow` (chargement de 2 secondes). Les écrans : `#/bilan`, `#/budget`, `#/objectifs`, `#/conseils`, `#/reglages`.
- `npm run check` : types + tests + build. À lancer après chaque changement de code.
- `npm test`, `npm run typecheck`, `npm run build` séparément si besoin.
- `npm run build:artifact` : build puis page au format Claude dans `dist-artifact/` (recréé à chaque fois). Contrôle local : `npm run preview -- --outDir dist-artifact`, puis ouvrir `/local-check.html` (la page dans le squelette ajouté par Claude). Hors de Claude, cette version affiche « Cette page doit être ouverte depuis claude.ai… » : c'est normal. Pour l'essayer en local avec une fausse base (gardée dans le navigateur), ouvrir `/fake-claude.html` ; options `?access=read` (écritures refusées) et `?failWrites=unavailable` (base en panne). Faux Claude pour l'avis : il répond en 2 secondes un avis fictif ; `?sample=off` (indisponible), `?sample=garbage` (réponse illisible), `?sampleError=<code>` (ex. `rate_limited`, `not_granted`) ; la demande envoyée se lit dans `window.__fakeSampleInput`. Après l'essai, vider la clé `fake-claude-db` du localStorage.
- Essayer l'import dans un navigateur piloté : remplir le champ fichier avec un `DataTransfer`, puis envoyer l'événement `change` (`bubbles: true`). Fichier fictif uniquement.
- `npm run build:demo` / `npm run build:artifact:demo` : la même chose avec le couple fictif (`dist-demo/`, `dist-artifact-demo/`).
- Ajouter une dépendance (après accord) : `npm install <paquet> --before=<date d'il y a 2 semaines>`, pour écarter les versions publiées trop récemment.

## Structure
- `src/domain/` : calculs et règles métier, en fonctions pures, chacune testée dans un fichier `*.test.ts` voisin.
- `src/data/` : accès aux données. `source.ts` choisit la source (base de la page dans la version publiée, couple fictif ailleurs) ; `claudeStore.ts` lit et écrit la base de la page, `memoryStore.ts` la remplace en démonstration ; `codec.ts` vérifie chaque document lu ; `actions.ts` regroupe toutes les écritures ; `demoData.ts` décrit le couple fictif Alex et Sam.
- `src/import/` : import de l'historique Excel, en fonctions pures testées. `zip.ts` et `xlsx.ts` lisent le fichier sans bibliothèque ; `history.ts` repère la feuille d'historique, ses colonnes de mois et ses comptes ; `plan.ts` prépare l'aperçu et les écritures. `testing.ts` fabrique de petits classeurs pour les tests.
- `src/app/` : cadre de l'application (onglets, adresse `#/écran`, bandeaux, contexte partagé `useApp()`).
- `src/components/` : morceaux d'interface partagés (formulaires, icônes, choix en pastilles, états chargement / vide / erreur).
- Variations : toujours depuis le bilan précédent (`previousRecordedMonth` de `src/domain/networth.ts`), jamais depuis « le mois d'avant », qui peut ne pas avoir de bilan. Libellé avec `sinceText` (`src/domain/month.ts`). Le Bilan s'ouvre sur un mois précis avec `#/bilan/AAAA-MM`.
- Disponibilité d'un compte : toujours `liquidityOf` (`src/domain/networth.ts`) : date de déblocage à venir, sinon choix des Réglages (`liquidity`), sinon `DEFAULT_LIQUIDITY` du type. `isLocked` n'en est qu'un raccourci.
- Épargne prévue : une seule source, le `monthlyContribution` des comptes. Pour résumer le budget, toujours `budgetSummary(budgetLines(data, mois), personnes)`, jamais `data.budget` seul. Les lignes `kind: 'saving'` du budget sont d'anciennes lignes à régler (`legacySavings`).
- Avis de Claude : la consigne (« conseiller franc ») et la forme de réponse sont dans `src/domain/analysisPrompt.ts` ; tout nouveau champ de réponse est facultatif et vérifié dans `src/domain/analysis.ts`. Les réponses du foyer aux priorités (`responses`, même ordre que `result.actions`) se modifient avec `withResponse` (`src/features/advice/analysisText.ts`) et repartent vers Claude dans `suivi_des_conseils`.
- Montants masqués (bouton « œil ») : `formatEuro` et les autres fonctions de `src/domain/money.ts` renvoient « ••• € » après `setAmountsHidden(true)`. Tout montant affiché doit passer par ces fonctions (ou par `maskAmountsInText` pour un texte libre), jamais par `Intl.NumberFormat` directement. Le choix est retenu par `src/app/privacy.ts` ; la classe `amounts-hidden` de `<main>` brouille les champs `inputMode="decimal"` ou `"numeric"`.
- `src/theme/` : apparence. `themes.css` (couleurs des 8 thèmes, et `--glow`, la lueur du fond des ambiances « jeu »), `appearance.ts` (lecture, enregistrement et application du choix), `AppearanceMenu.tsx` (bouton « Apparence » de la barre du haut).
- `src/features/shop/` : boutique de l'avatar ; catalogue et règles dans `src/domain/shop.ts`, dessins dans `src/features/avatar/shopArt.tsx`.
- `src/features/<écran>/` : les écrans, avec leur CSS : `dashboard/` (Synthèse), `checkin/` (Bilan du mois), `budget/` (Budget : lignes du mois type et leur partage ; `budgetDraft.ts` lit et vérifie le formulaire), `goals/` (Objectifs : `goalDraft.ts` lit et vérifie le formulaire, `goalText.ts` écrit les phrases, `GoalChart.tsx` trace la projection), `advice/` (Conseils : `adviceText.ts` écrit les phrases des règles de `src/domain/advice.ts` ; `AnalysisSection.tsx` demande et affiche l'avis de Claude, dont la demande est construite par `src/domain/analysisPrompt.ts` et la réponse vérifiée par `src/domain/analysis.ts`), `onboarding/` (premier lancement), `settings/` (Réglages : comptes, import, personnes, profil, effacement), `import/` (panneau d'import, utilisé par le premier lancement et les Réglages).
- `scripts/` : outils de publication (`artifact-page.ts` transforme la page, testée ; `build-artifact.mjs` l'applique au build).
- `private/` : vraies données (exports de l'Excel…). Ignoré par Git, jamais publié.
- `docs/DECISIONS.md` : journal des décisions. `PROGRESS.md` : avancement.

## Conventions
- Code et noms en anglais ; commentaires, documentation et messages de commit en français.
- Montants en euros (nombres) ; affichage avec `formatEuro` (`src/domain/money.ts`), ou `formatEuroCents` quand les centimes comptent (budget : « 9,99 € »). Les sommes et partages du budget se calculent en centimes entiers (`src/domain/budget.ts`).
- Les données lues dans la base sont du texte non fiable : affichage par React uniquement, jamais `dangerouslySetInnerHTML`.
- Écritures : toujours par `useApp().actions`, avec `useSaveAction` et `SaveStatus` pour afficher l'échec (jamais d'échec silencieux). Sans droit d'écriture (`canWrite` faux), masquer les boutons et montrer une version en lecture.
- Formulaires : `Field` relie libellé, aide et erreur ; montants saisis lus avec `parseAmountInput` ; mois choisis avec `MonthSelect`.
- Un nouveau champ enregistré passe par `codec.ts` (lecture vérifiée et écriture), avec un test.
- Conseils : une règle = un constat chiffré dans `src/domain/advice.ts` (seuil dans `ADVICE_THRESHOLDS`, test dans `advice.test.ts`) + ses phrases dans `src/features/advice/adviceText.ts` + une ligne dans `ruleExplanations`. Jamais de taux (Livret A…) ni de chiffre de marché écrit en dur : ils changent, et la page n'a pas accès à Internet.
- Objectifs : toute projection passe par `src/domain/projection.ts` (`projectGoal`, `goalProjections`), pour l'écran Objectifs comme pour les conseils ; jamais un calcul à part. Elle part du dernier bilan, avec un taux mensuel équivalent au rendement annuel.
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
- Base de la page : `update` échoue sur un document qui n'existe pas encore ; on écrit toujours avec `set` (document complet). `claude.use(…)` ne répond jamais pendant le tout premier passage du script : prévoir l'attente.
- Les annotations `/* @__PURE__ */` de `demoData.ts` retirent le couple fictif de la version publiée : les garder sur tout nouvel appel en haut de ce fichier (contrôle : « Banque Bleue » absent de `dist/assets/*.js`).
- `<input type="month">` n'existe pas partout (Firefox, Safari sur ordinateur) : utiliser `MonthSelect`.
- La police Outfit (titres) dessine l'espace des milliers (U+202F) presque sans largeur (« 51351 € ») : les montants restent dans la police du texte (Inter).
- Écritures en série (import, effacement) : les réglages (`settings`) sont écrits en dernier et effacés en dernier, car leur présence fait passer de l'accueil à l'application. Écrits plus tôt, l'écran d'accueil disparaîtrait en plein import.
- Styles utilisés par plusieurs écrans (`.progress-block`, `.table-view`, `.data-table`) : dans `src/app/app.css`, pas dans le CSS d'un écran.
- Changer seulement l'ancre (`#/…`) ne recharge pas la page : pour vérifier que des données sont bien relues, recharger vraiment (`location.reload()`).
- Le CSS d'un écran peut être chargé avant `app.css` : à spécificité égale, la règle d'`app.css` l'emporte (ex. `.data-table`). Dans le CSS de l'écran, doubler la classe (`.data-table.budget-table`).
- Un fichier `.tsx` qui exporte autre chose que des composants empêche la mise à jour à chaud de Vite (la page entière se recharge) : mettre les fonctions utilitaires dans un `.ts` voisin (ex. `budgetDraft.ts`).
- Arrêter une tâche de fond `vite preview` ne tue pas toujours le processus Node : le port reste pris (« Port 4173 is already in use »). Le retrouver avec `netstat -ano | findstr :4173`, vérifier sa ligne de commande, puis l'arrêter.
- React : pour garder une fonction dans un état (ex. `sample` de Claude), écrire `setX(() => fn)`. `setX(fn)` appellerait `fn` comme une mise à jour.
- Recharts, `ReferenceLine` horizontale : la position `insideTopLeft` place l'étiquette sous la ligne, `insideBottomLeft` au-dessus, et elle peut chevaucher la courbe. Préférer une légende HTML au-dessus du graphique (voir `GoalChart.tsx`).
- Espaces insécables : une séquence d'échappement unicode tapée dans une commande Bash ou un paramètre d'outil peut arriver dans le fichier sous forme de vrai caractère, invisible dans le code. Pour écrire ce caractère, passer par un script Node (`.cjs`) avec `String.fromCharCode(0xa0)`. Avant un commit, chercher les espaces insécables brutes dans les fichiers modifiés (certaines sont voulues, comme avant « % » dans les textes des conseils).
- Navigateur piloté : nos champs texte n'ont pas d'attribut `type`, donc `input[type="text"]` ne les trouve pas ; les chercher par leur libellé (`label[for]`). Pour qu'un champ React prenne une valeur : setter natif de `HTMLInputElement.prototype.value`, puis un événement `input` (`bubbles: true`).
