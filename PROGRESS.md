# Avancement — Notre patrimoine

_Dernière mise à jour : 2026-12-06_

## Où on en est
Étape 3 en cours : le tableau de bord fonctionne en local avec des données fictives (3a et 3b terminées). Reste 3c : le publier comme page d'aperçu privée.

| # | Étape | État |
|---|---|---|
| 1 | Test de partage (page privée Claude) | Validé par Elea selon Julien, mais **son enregistrement n'apparaît pas dans la base** (seul celui de Julien, le 2026-12-06) : à refaire avec une invitation « Éditeur » |
| 2 | Préparation du projet | Terminée |
| 3 | Tableau de bord façon Finary (données fictives) | 3a modèle et calculs : terminée · 3b écrans : terminée · 3c aperçu privé : à faire |
| 4 | Import de l'historique Excel | À faire ; nécessite l'enregistrement d'Elea (étape 1) |
| 5 | Bilan mensuel en 2 minutes | À faire |
| 6 | Budget modulaire | À faire |
| 7 | Objectifs et projections | À faire |
| 8 | Conseils | À faire |

## Ce qui fonctionne
- `npm run check` : types OK, 47 tests sur 47, build OK (avec un avertissement de taille, voir plus bas).
- Tableau de bord vérifié dans le navigateur de T3 Code le 2026-12-06 : téléphone (portrait et paysage) et ordinateur, thèmes clair et sombre, clavier, filtres « Nous deux / Alex / Sam » et « 1 an / Tout », tableau « Voir les chiffres ».
- États vérifiés avec `?demo=empty`, `?demo=error` (le bouton « Réessayer » relance le chargement) et `?demo=slow`.
- Page de test de partage : https://claude.ai/artifact/Vkrg4mhqu8Ei41Sqoymbrn

## Problèmes connus et points ouverts
- Écriture d'Elea dans la base non constatée (voir étape 1).
- Le fichier JavaScript du site pèse 642 kB (189 kB compressé) : Vite avertit au-delà de 500 kB. Acceptable pour un usage à deux ; à surveiller.
- Publication comme page Claude : la sortie du build doit être adaptée (étape 3c).

## Prochaine étape
Étape 3c : adapter le build au format des pages Claude et publier un aperçu privé avec les données fictives.
