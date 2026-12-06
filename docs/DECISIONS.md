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
