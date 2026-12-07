# Avancement — Notre patrimoine

_Dernière mise à jour : 2026-12-07_

## Où on en est
Les étapes 5b, 5c, 4 et 6 sont terminées :
- l'application lit et écrit ses vraies données dans la base de la page ;
- le bilan du mois fonctionne ;
- l'historique Excel s'importe directement dans la page ;
- le budget modulaire fonctionne, avec le partage de chaque ligne commune.

Elle n'est pas encore en ligne, ce sera l'étape 5f.

Le 2026-12-06, Julien a validé toute la suite, dans cet ordre :
1. 5c, le bilan du mois ✓ ;
2. 4, l'import de l'Excel ✓ ;
3. 6, le budget ✓ ;
4. 5d, les conseils calculés ;
5. 7, les objectifs ;
6. 5e, l'analyse de Claude ;
7. 5f, la mise en ligne.

| # | Étape | État |
|---|---|---|
| 1 | Test de partage (page privée Claude) | Lecture validée par Elea. L'écriture reste à régler avec une invitation « Éditeur ». |
| 2 | Préparation du projet | Terminée |
| 3 | Tableau de bord façon Finary | Terminée |
| 4 | Import de l'historique Excel | Terminée. L'import du vrai fichier se fera dans la page, après la mise en ligne. |
| 5 | Bilan mensuel et conseils | 5a thèmes ✓ · 5b vraies données ✓ · 5c bilan du mois ✓ · 5d conseils calculés (**prochaine**) · 5e analyse de Claude · 5f mise en ligne sur la page Vkrg4mhqu8Ei41Sqoymbrn |
| 6 | Budget modulaire | Terminée |
| 7 | Objectifs et projections | À faire. L'onglet existe. |
| 8 | Conseils | Intégrés à l'étape 5 (5d et 5e) |

## Ce qui fonctionne
- `npm run check` : types OK, 235 tests sur 235, build OK.

**Données**
- Six collections dans la base de la page : réglages, comptes, mois, budget, objectifs, analyses.
- Chaque document est vérifié à la lecture. Les écritures se font une à une, avec un message en cas d'échec.
- La lecture seule est détectée et annoncée.

**Écrans**
- Onglets : Synthèse, Bilan, Budget, Objectifs, Conseils. Sur téléphone, ils forment une barre en bas de l'écran.
- Premier lancement : saisie des prénoms, ou import de l'Excel.
- Bilan du mois : mois proposé selon la règle du 25, comptes pré-remplis, placements à saisir, résultat en direct (variation, argent mis de côté, effet des marchés), rappel sur la Synthèse.
- Import de l'Excel (premier lancement et Réglages) : lecture dans le navigateur, aperçu avant toute écriture, aucun doublon en cas de réimport.
- Budget :
  - un mois type en trois cartes : revenus, dépenses, épargne prévue ; chaque ligne est ajoutée, modifiée ou supprimée sur place, avec des noms proposés (loyer, énergie, Internet, assurance habitation, mutuelle, abonnements, voiture…) ;
  - chaque ligne revient à une personne ou est commune ; une ligne commune se partage au prorata des revenus, moitié-moitié ou en parts choisies, et affiche la part de chacun au centime près ;
  - résumé en haut : reste libre du foyer, puis un tableau par personne et pour le foyer (revenus, dépenses communes et personnelles, épargne prévue, reste libre, taux d'épargne) ;
  - sans revenu saisi : pas de faux dépassement, une invitation à saisir les revenus, et le prorata devient un partage à parts égales, signalé.
- Réglages : comptes, import, personnes, profil pour les conseils, « Effacer toutes les données » (à confirmer en écrivant EFFACER).

**Vérifié dans le navigateur (budget, 2026-12-07)**
- Démo sur ordinateur et sur téléphone : chiffres du résumé recalculés à la main, aucun défilement horizontal de la page.
- Parcours : modifier une part (60 → 70 %), formulaire vide refusé avec un message par champ, ajout avec la touche Entrée, suppression avec confirmation (« Garder la ligne » ramène le clavier sur « Supprimer »), lecture seule sans aucun bouton, budget vide puis première dépense sans revenu (« — » au lieu d'un faux dépassement).
- Vraie version avec une fausse base Claude : ligne enregistrée puis relue après un vrai rechargement ; base en panne : message clair, saisie gardée.
- Étapes précédentes : premier lancement, rechargement, écriture refusée, bilan du mois, import (fichier fictif ; vrai fichier lu en local sans rien enregistrer).
- Le couple fictif ne figure pas dans la vraie version (contrôlé dans le fichier construit).

**Autres acquis**
- Apparence : 4 thèmes, chacun en clair et en sombre, retenus sur chaque appareil.

**Liens**
- Démonstration publiée (privée) : https://claude.ai/artifact/3rUbZGbrhk12bGVXYAkyRz
- Future vraie application : https://claude.ai/artifact/Vkrg4mhqu8Ei41Sqoymbrn

## Problèmes connus et points ouverts
- La vraie version n'a pas encore été essayée dans le vrai visualiseur Claude, impossible depuis la session. Ce sera fait à la mise en ligne (5f).
- Elea ne peut pas encore écrire : il faut lui envoyer une invitation « Éditeur ».
- La démonstration publiée ne montre pas encore les étapes 5b, 5c, 4 et 6. Elle sera republiée à la mise en ligne.
- Import, hypothèses à confirmer par Julien : la dernière colonne de l'Excel (« Capital décembre 2026 ») est lue comme le solde de fin novembre (modifiable dans l'aperçu) ; la caution, sans titulaire, est partagée en deux moitiés.
- Import, confort : sur téléphone, l'aperçu est long (un choix « Type » par compte).
- Budget, à confirmer par Julien : « parts choisies » fixe la part de la première personne des Réglages ; le prorata se calcule sur tous les revenus personnels saisis (primes comprises) ; le virement mensuel entre vous n'est pas calculé (il faudrait savoir qui paie chaque ligne).
- Le fichier JavaScript pèse 737 kB (218 kB compressé), et Vite avertit au-delà de 500 kB. C'est acceptable pour un usage à deux.
- Pendant le chargement, le texte « Chargement… » s'affiche avec le thème par défaut.

## Prochaine étape
Étape 5d, les conseils calculés : des règles simples et testées (épargne de précaution comparée aux dépenses du budget, taux d'épargne, place des actions de l'employeur, argent bloqué, absence de PEA), affichées dans l'onglet Conseils avec leur explication.
