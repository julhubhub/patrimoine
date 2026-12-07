# Journal des décisions

> On n'y fait que des ajouts : une entrée par décision structurante, jamais de réécriture.

## 2026-12-06 — Hébergement : page privée hébergée par Claude (artefact)
- **Décision** : l'application est une page privée sur claude.ai (artefact) avec sa base de données intégrée, partagée avec Elea par invitation e-mail au niveau « Éditeur ».
- **Raison** : 0 €, accès par lien privé avec identifiants, base partagée entre les deux, appel à Claude depuis la page pour les conseils sans API payante.
- **Alternatives écartées** : Cloudflare (site + base + protection Access), gardé en repli ; Vercel + Supabase (base gratuite mise en pause après une semaine sans activité) ; outil de BI type Looker Studio (ni saisie, ni projections, ni conseils sur mesure).
- **Condition** : le test de partage (étape 1) doit confirmer qu'Elea, avec un compte Claude gratuit, peut ouvrir la page et y enregistrer des données.

## 2026-12-06 — Stack technique
- **Décision** : Vite + React + TypeScript, tests avec Vitest, CSS simple avec variables ; Recharts pour les graphiques à partir de l'étape 3.
- **Raison** : outils standards, très utilisés et maintenus ; code testable et portable vers un autre hébergeur si besoin.
- **Alternatives écartées** : Next.js (pensé pour un site avec serveur, inutile ici) ; HTML écrit à la main (ingérable à plusieurs écrans) ; Jest (plus lourd à configurer avec Vite) ; Tailwind (une dépendance de plus) ; Chart.js (moins pratique avec React).

## 2026-12-06 — Données réelles et confidentialité
- **Décision** : les vraies données ne vont jamais dans Git ni dans le code. Elles restent dans `private/` (ignoré par Git), puis dans la base privée de l'artefact. Développement et tests avec des données fictives. Aucun identifiant bancaire, jamais.
- **Raison** : données financières sensibles ; un dépôt GitHub serait une copie de plus à protéger.
- **Alternatives écartées** : versionner un export anonymisé (risque d'erreur d'anonymisation).

## 2026-12-06 — Périmètre du MVP
- **Décision** : budget simple (lignes de revenus, de charges et d'enveloppes, chacune avec sa règle de partage), sans suivi des opérations bancaires ; pas de synchronisation bancaire ni de cours de bourse automatiques ; reprise de tout l'historique de l'Excel ; soldes saisis lors du bilan mensuel.
- **Raison** : budget souhaité « assez simple », budget de 0 €, sécurité des données.
- **Alternatives écartées** : agrégateur bancaire (service externe, contrat et coûts) ; import des relevés bancaires (envisageable plus tard).

## 2026-12-06 — Modèle de données du patrimoine
- **Décision** : trois listes. Les **personnes** (leur nom est une donnée, jamais écrit dans le code). Les **comptes** : nom, famille (livret, PEA, épargne salariale…), un seul titulaire, date de déblocage facultative. Les **relevés mensuels** : solde de chaque compte en fin de mois, mois au format AAAA-MM. Un compte sans relevé un mois donné garde son dernier solde connu, signalé « non mis à jour ». Totaux, variations et répartition sont toujours recalculés, jamais enregistrés.
- **Raison** : c'est la structure de l'Excel actuel (un solde par compte et par mois), ce qui simplifie la reprise de l'historique ; recalculer évite les totaux incohérents.
- **Alternatives écartées** : enregistrer les opérations bancaires (trop détaillé pour un budget voulu simple) ; enregistrer les totaux (risque d'incohérence) ; comptes communs (vous n'en avez pas, ajout possible plus tard) ; suivre dès maintenant les versements de chaque mois (utile pour séparer l'effort d'épargne des gains des marchés, à étudier avec le bilan mensuel, étape 5).

## 2026-12-06 — Publication de l'application comme page Claude
- **Décision** : le build de Vite est transformé par `scripts/build-artifact.mjs` en page « contenu seul » (Claude ajoute lui-même doctype, html, head et body). La feuille de style est intégrée dans la page ; le script de l'application, qui contient aussi React et Recharts, est publié comme fichier à côté de la page. Avant chaque publication : relecture complète de la page, inventaire des modules du script et recherche de données privées.
- **Raison** : c'est le format attendu par les pages Claude ; garder le script à part laisse la page courte et lisible (9 ko au lieu de 650 ko).
- **Alternatives écartées** : charger React et Recharts depuis un CDN (les pages Claude n'acceptent que des fichiers « UMD », que React 19 ne fournit plus) ; tout intégrer dans une seule page (650 ko, difficile à relire) ; le type de page « Data » de Claude (il remplacerait notre application, qui vit dans le dépôt et servira aussi à saisir des données).

## 2026-12-06 — Étape 5 : bilan mensuel, conseils et analyse de Claude, avant l'import de l'Excel
- **Décision** (validée par Julien) : l'étape 5 passe avant l'import de l'historique (étape 4) et intègre les conseils (prévus à l'étape 8). Ordre : 5a thèmes, 5b vraies données dans la base de la page, 5c bilan du mois, 5d conseils calculés par des règles testées, 5e analyse de Claude, 5f mise en ligne. L'analyse passe par la capacité `sample` de la page : Claude est appelé avec le compte de la personne qui clique et consomme son quota. La vraie application sera publiée sur la page de test déjà partagée avec Elea (Vkrg4mhqu8Ei41Sqoymbrn), pour garder le même lien.
- **Raison** : Julien veut au plus vite le bilan et les conseils, qui manquent aujourd'hui. `sample` ne demande ni clé secrète ni facture séparée.
- **Alternatives écartées** : l'API payante d'Anthropic (clé à protéger, facture séparée) ; une nouvelle page pour la vraie application (nouveau lien à partager) ; importer l'Excel d'abord (Julien préfère commencer par le bilan ; l'import pourra se faire plus tard directement dans la base, sans passer par GitHub).
- **Limites acceptées** : sur le compte gratuit d'Elea, l'analyse peut être plus limitée ou indisponible ; la page n'a pas accès à Internet (ni cours ni actualités) ; avis pédagogique, pas un conseil financier réglementé.

## 2026-12-06 — Étape 5b : les données dans la base de la page
- **Décision** : six collections dans la base de la page. `settings` (un seul document, `household` : personnes et profil pour les conseils), `accounts`, `months` (un document par mois, identifiant AAAA-MM, avec le solde et le versement de chaque compte), `budget`, `goals`, `analyses` (un document par mois). Chaque document est vérifié à la lecture (`src/data/codec.ts`) : un document mal formé est ignoré et signalé, jamais affiché tel quel. Écriture document par document, une à la fois, avec un message clair en cas d'échec ; un accès en lecture seule est détecté et annoncé. La version publiée (`vite build`) lit la base de la page ; le développement, les tests et la page de démonstration (`--mode demo`) utilisent le couple fictif.
- **Raison** : un document par mois reste petit (limite de 256 Kio par document) et se réécrit sans toucher au reste ; la vérification protège l'écran d'une donnée abîmée ; la démo reste publiable sans aucune vraie donnée.
- **Alternatives écartées** : un seul gros document (limite de taille, et vos deux enregistrements simultanés s'écraseraient) ; un document par solde (des milliers de documents, chargement plus lent) ; remplir la base depuis la conversation avec Claude (`ArtifactData`) : vos chiffres passeraient par la conversation, alors que l'import se fera dans la page.

## 2026-12-07 — Étape 5c : le bilan du mois
- **Décision** : le bilan propose le mois précédent jusqu'au 24, puis le mois en cours à partir du 25. Les comptes et livrets sont pré-remplis avec leur dernier solde. Les placements (PEA, assurance-vie, épargne salariale, crypto…) restent vides, avec leur valeur précédente comme repère ; leur versement prévu s'ajoute dès que leur solde est saisi. La variation du mois est séparée en « argent mis de côté » (variation des comptes et livrets + versements sur les placements) et « effet des marchés » (variation des placements − versements). Sans versement indiqué pour un placement mis à jour, la séparation n'est pas affichée, et le placement concerné est nommé.
- **Raison** : deux minutes par mois sans fausser les chiffres : un placement pré-rempli puis oublié ferait passer son versement pour une perte. La séparation répond à la question « est-ce nous qui épargnons, ou est-ce la bourse ? ».
- **Alternatives écartées** : tout pré-remplir (fausses pertes) ; ne rien pré-remplir (aussi fastidieux que l'Excel) ; saisir les opérations bancaires (trop détaillé, voir « Périmètre du MVP »).

## 2026-12-07 — Étape 4 : import de l'historique Excel dans la page
- **Décision** : le fichier `.xlsx` est lu dans le navigateur, depuis le premier lancement ou les Réglages, sans bibliothèque : décompression avec `DecompressionStream` (intégré au navigateur) et lecture du XML à la main (`src/import/`). Un aperçu précède toute écriture : personnes, comptes (type deviné d'après le nom, modifiable), dates de déblocage, totaux par mois, remarques. Quand la dernière colonne nomme un mois pas encore terminé (« Capital décembre 2026 » lu le 7 décembre ; même règle du 25 que le bilan), les colonnes sont lues par défaut comme des soldes de début de mois, donc de fin du mois précédent ; le choix reste modifiable. Une ligne sans titulaire (la caution) est partagée à parts égales entre les personnes. Les identifiants des comptes et des personnes importés sont calculés à partir de leur ligne : réimporter le même fichier n'écrit rien, et un import interrompu se termine en le relançant. Un mois déjà enregistré est complété, pas remplacé. Ordre d'écriture : comptes, mois, puis réglages ; les réglages font passer de l'accueil à l'application, ils arrivent donc en dernier (et sont effacés en dernier). Les Réglages gagnent « Effacer toutes les données », à confirmer en écrivant EFFACER.
- **Raison** : vos chiffres ne passent ni par GitHub ni par la conversation avec Claude ; aucune dépendance ajoutée ; un import peut être relancé sans risque de doublon.
- **Alternatives écartées** : une bibliothèque de lecture Excel (dépendance lourde pour lire un seul format) ; remplir la base depuis la conversation (`ArtifactData` : vos chiffres passeraient par Claude) ; demander un export CSV (une manipulation de plus, et les autres feuilles, avec les dates de blocage, seraient perdues) ; des identifiants tirés au hasard (un second import créerait des doublons).
