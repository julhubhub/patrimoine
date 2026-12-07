# Avancement — Notre patrimoine

_Dernière mise à jour : 2026-12-07_

## Où on en est
Les étapes 5b, 5c et 4 sont terminées :
- l'application lit et écrit ses vraies données dans la base de la page ;
- le bilan du mois fonctionne ;
- l'historique Excel s'importe directement dans la page.

Elle n'est pas encore en ligne, ce sera l'étape 5f.

Le 2026-12-06, Julien a validé toute la suite, dans cet ordre :
1. 5c, le bilan du mois ✓ ;
2. 4, l'import de l'Excel ✓ ;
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
| 4 | Import de l'historique Excel | Terminée. L'import du vrai fichier se fera dans la page, après la mise en ligne. |
| 5 | Bilan mensuel et conseils | 5a thèmes ✓ · 5b vraies données ✓ · 5c bilan du mois ✓ · 5d conseils calculés · 5e analyse de Claude · 5f mise en ligne sur la page Vkrg4mhqu8Ei41Sqoymbrn |
| 6 | Budget modulaire | **Prochaine.** L'onglet existe et affiche « Bientôt ici ». |
| 7 | Objectifs et projections | À faire. L'onglet existe. |
| 8 | Conseils | Intégrés à l'étape 5 (5d et 5e) |

## Ce qui fonctionne
- `npm run check` : types OK, 196 tests sur 196, build OK.

**Données**
- Six collections dans la base de la page : réglages, comptes, mois, budget, objectifs, analyses.
- Chaque document est vérifié à la lecture. Les écritures se font une à une, avec un message en cas d'échec.
- La lecture seule est détectée et annoncée.

**Écrans**
- Onglets : Synthèse, Bilan, Budget, Objectifs, Conseils. Sur téléphone, ils forment une barre en bas de l'écran.
- Premier lancement : saisie des prénoms, ou import de l'Excel.
- Bilan du mois :
  - le mois proposé est le mois précédent jusqu'au 24, puis le mois en cours ;
  - les comptes et livrets sont pré-remplis ; les placements sont à saisir, et leur versement prévu s'ajoute alors tout seul ;
  - le résultat du mois se met à jour pendant la saisie : variation, argent mis de côté, effet des marchés ;
  - un rappel « Bilan à faire » s'affiche sur la Synthèse.
- Import de l'Excel (premier lancement et Réglages) :
  - le fichier est lu dans le navigateur ; seuls les comptes et les soldes sont écrits, dans la base de la page ;
  - un aperçu précède l'écriture : personnes, comptes avec leur type (modifiable) et leur date de déblocage, premier et dernier total, total de chaque mois, remarques (cases vides, colonnes ignorées) ;
  - réimporter le même fichier ne crée aucun doublon ; un import interrompu se termine en le relançant.
- Réglages :
  - les comptes de chaque personne : établissement, versement prévu, date de déblocage, actions de l'employeur, clôture ;
  - l'import de l'Excel ;
  - les personnes ;
  - le profil pour les conseils ;
  - « Effacer toutes les données », à confirmer en écrivant EFFACER.

**Vérifié**
- Vrai fichier Excel, lu en local par un script, sans rien enregistrer : personnes, comptes, mois, types et date de blocage reconnus ; les totaux du premier et du dernier mois correspondent à l'Excel.
- Navigateur, avec un fichier fictif (2026-12-07) :
  - premier lancement sur téléphone : aperçu, fichier invalide refusé avec un message, import puis Synthèse ;
  - Réglages : réimport sans doublon, effacement (mauvais mot refusé, puis retour à l'accueil) ;
  - démo sur ordinateur : comptes déjà présents reconnus, changement de personne qui recalcule l'aperçu ;
  - lecture seule : ni import ni effacement ;
  - vraie version avec une fausse base Claude : base en panne (message clair, ce qui est écrit est gardé), puis import réussi et données relues après un vrai rechargement.
- Étapes précédentes (2026-12-06 et 07) : démo sur téléphone et ordinateur dans tous les états, vraie version avec la fausse base (premier lancement, rechargement, écriture refusée), bilan du mois (variation en direct, montant illisible, versement manquant, lecture seule, nouveau foyer).
- Le couple fictif ne figure pas dans la vraie version (contrôlé dans le fichier construit).

**Autres acquis**
- Apparence : 4 thèmes, chacun en clair et en sombre, retenus sur chaque appareil.

**Liens**
- Démonstration publiée (privée) : https://claude.ai/artifact/3rUbZGbrhk12bGVXYAkyRz
- Future vraie application : https://claude.ai/artifact/Vkrg4mhqu8Ei41Sqoymbrn

## Problèmes connus et points ouverts
- La vraie version n'a pas encore été essayée dans le vrai visualiseur Claude, impossible depuis la session. Ce sera fait à la mise en ligne (5f).
- Elea ne peut pas encore écrire : il faut lui envoyer une invitation « Éditeur ».
- La démonstration publiée ne montre pas encore les étapes 5b, 5c et 4. Elle sera republiée avec les étapes suivantes.
- Import, hypothèses à confirmer par Julien :
  - la dernière colonne de l'Excel (« Capital décembre 2026 ») est lue comme le solde de fin novembre, car décembre n'est pas terminé. Le choix se change dans l'aperçu ;
  - la caution, sans titulaire, est partagée en deux moitiés.
- Import, confort : sur téléphone, l'aperçu est long (un choix « Type » par compte). Piste : replier les comptes dont le type est sûr. Le format du champ « Bloqué jusqu'au » suit la langue du navigateur.
- Le fichier JavaScript pèse 722 kB (214 kB compressé), et Vite avertit au-delà de 500 kB. C'est acceptable pour un usage à deux.
- Pendant le chargement, le texte « Chargement… » s'affiche avec le thème par défaut.

## Prochaine étape
Étape 6, le budget modulaire : des lignes de revenus, de charges et d'enveloppes, chacune avec sa règle de partage (moitié-moitié, au prorata des revenus ou une seule personne).
