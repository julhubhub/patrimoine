# Avancement — Notre patrimoine

_Dernière mise à jour : 2026-12-07_

## Où on en est
L'étape 5b est terminée : l'application lit et écrit ses vraies données dans la base de la page. Elle n'est pas encore en ligne, ce sera l'étape 5f.

Le 2026-12-06, Julien a validé toute la suite, dans cet ordre :
1. 5c, le bilan du mois ;
2. 4, l'import de l'Excel ;
3. 6, le budget ;
4. 5d, les conseils calculés ;
5. 7, les objectifs ;
6. 5e, l'analyse de Claude ;
7. 5f, la mise en ligne.

| # | Étape | État |
|---|---|---|
| 1 | Test de partage (page privée Claude) | Lecture validée par Elea. L'écriture reste à régler avec une invitation « Éditeur ». |
| 2 | Préparation du projet | Terminée |
| 3 | Tableau de bord façon Finary | Terminée |
| 4 | Import de l'historique Excel | À faire, juste après 5c. L'import se fera dans la page, sans passer par GitHub. |
| 5 | Bilan mensuel et conseils | 5a thèmes ✓ · 5b vraies données ✓ · 5c bilan du mois · 5d conseils calculés · 5e analyse de Claude · 5f mise en ligne sur la page Vkrg4mhqu8Ei41Sqoymbrn |
| 6 | Budget modulaire | À faire. L'onglet existe et affiche « Bientôt ici ». |
| 7 | Objectifs et projections | À faire. L'onglet existe. |
| 8 | Conseils | Intégrés à l'étape 5 (5d et 5e) |

## Ce qui fonctionne
- `npm run check` : types OK, 126 tests sur 126, build OK.

**Données**
- Six collections dans la base de la page : réglages, comptes, mois, budget, objectifs, analyses.
- Chaque document est vérifié à la lecture. Les écritures se font une à une, avec un message en cas d'échec.
- La lecture seule est détectée et annoncée.

**Écrans**
- Onglets : Synthèse, Bilan, Budget, Objectifs, Conseils. Sur téléphone, ils forment une barre en bas de l'écran.
- Premier lancement : saisie des prénoms.
- Réglages :
  - les comptes de chaque personne : établissement, versement prévu, date de déblocage, actions de l'employeur, clôture ;
  - les personnes ;
  - le profil pour les conseils.

**Vérifié dans le navigateur (2026-12-06 et 07)**
- Démo, sur téléphone et sur ordinateur : premier lancement, aucun compte, lecture seule, erreur, chargement lent.
- Vraie version avec une fausse base Claude (`/fake-claude.html`) :
  - premier lancement et ajout d'un compte ;
  - rechargement : les données sont bien relues ;
  - écriture refusée : passage en lecture seule et bandeau mis en avant.
- Vraie version hors de Claude : un message clair s'affiche.
- Le couple fictif ne figure plus dans la vraie version (contrôlé dans le fichier construit).

**Autres acquis**
- Apparence : 4 thèmes, chacun en clair et en sombre, retenus sur chaque appareil.

**Liens**
- Démonstration publiée (privée) : https://claude.ai/artifact/3rUbZGbrhk12bGVXYAkyRz
- Future vraie application : https://claude.ai/artifact/Vkrg4mhqu8Ei41Sqoymbrn

## Problèmes connus et points ouverts
- La vraie version n'a pas encore été essayée dans le vrai visualiseur Claude, impossible depuis la session. Ce sera fait à la mise en ligne (5f).
- Elea ne peut pas encore écrire : il faut lui envoyer une invitation « Éditeur ».
- La démonstration publiée ne montre pas encore l'étape 5b. Elle sera republiée avec les étapes suivantes.
- Le fichier JavaScript pèse 666 kB (201 kB compressé), et Vite avertit au-delà de 500 kB. C'est acceptable pour un usage à deux.
- Pendant le chargement, le texte « Chargement… » s'affiche avec le thème par défaut.

## Prochaine étape
5c, le bilan du mois :
- soldes pré-remplis ;
- versements du mois ;
- part de l'effort d'épargne et part des marchés dans la variation.
