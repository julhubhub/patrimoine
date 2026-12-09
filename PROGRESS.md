# Avancement — Notre patrimoine

_Dernière mise à jour : 2026-12-09_

## Où on en est
**Nouveau cap validé par Julien le 2026-12-08** (détail dans `docs/DECISIONS.md`, « Cap V2 ») :
1. Claude qui prend position ✓ (profil d'investisseur, conseiller franc, suivi « Fait / Plus tard / Pas pour nous ») ;
2. bases du jeu : lot 4 (« épargné / abondement / marchés ») et lien entre chaque compte claude.ai et sa personne ;
3. « Saison 1 » du jeu à deux, en ambiance « Aventure » (proposition validée le 2026-12-08) : partie 1 ✓ (cap de 2 M€ à 50 ans, XP, niveaux, séries, carte du mois, mode sobre) ; puis, validé le 2026-12-08 : a) le QG en page d'accueil ✓ (publié), b) le tableau des quêtes du mois, du trimestre et de la saison ✓ (publié), b2) XP séparée, deux espaces au QG, avatars ✓ (publié, version 8), b2bis) validé le 2026-12-08 : A — repartir au niveau 1 (Prologue) et Cap de l'année ✓ (publié, version 9), B — boutique d'avatar ✓ (publiée, version 10), C — ambiances de couleurs « jeu » (Nuit d'aventure, Lagon, Aurore, Néon) ✓ (publiées, version 11), b3) zone de texte pour expliquer une baisse (enregistrée, transmise à Claude) ✓ (pas encore publiée), c) le pass de saison avec récompenses choisies à deux ; enfin l'ambiance « Arène » au choix ;
4. dépenses déduites sans saisie, puis import du relevé et de l'export CSV Tricount (dépenses du couple) ;
5. plus tard : coffres, cagnotte plaisir, défis en duo, rétrospective de saison.

V1 : lots 1, 2 et 3 terminés. Vraie page en version 11 (2026-12-08) : lots 1 à 3, étape 1, Saison 1 partie 1, QG, tableau des quêtes, XP séparée, deux espaces, avatars, niveau 1, Cap de l'année, boutique et ambiances « jeu » publiés. Barème d'XP validé par Julien.

Les étapes 5b, 5c, 4, 6, 5d, 7 et 5e sont terminées :
- l'application lit et écrit ses vraies données dans la base de la page ;
- le bilan du mois fonctionne ;
- l'historique Excel s'importe directement dans la page ;
- le budget modulaire fonctionne, avec le partage de chaque ligne commune ;
- l'onglet Conseils donne des conseils calculés en direct, rappelés sur la Synthèse quand il y a quelque chose à faire ;
- l'onglet Objectifs suit chaque projet avec sa projection en direct, et les conseils en tiennent compte ;
- l'onglet Conseils propose l'avis de Claude, enregistré mois après mois ;
- un bouton en forme d'œil masque tous les montants, pour montrer l'écran à quelqu'un.

Elle est en ligne depuis le 2026-12-07 (étape 5f) : la vraie page démarre vide, et Julien y importe son Excel lui-même.

Le 2026-12-06, Julien a validé toute la suite, dans cet ordre :
1. 5c, le bilan du mois ✓ ;
2. 4, l'import de l'Excel ✓ ;
3. 6, le budget ✓ ;
4. 5d, les conseils calculés ✓ ;
5. 7, les objectifs ✓ ;
6. 5e, l'analyse de Claude ✓ ;
7. 5f, la mise en ligne ✓ (publiée ; reste l'essai réel par Julien et Elea).

| # | Étape | État |
|---|---|---|
| 1 | Test de partage (page privée Claude) | Lecture validée par Elea. L'écriture reste à régler avec une invitation « Éditeur ». |
| 2 | Préparation du projet | Terminée |
| 3 | Tableau de bord façon Finary | Terminée |
| 4 | Import de l'historique Excel | Terminée. L'import du vrai fichier se fera dans la page, après la mise en ligne. |
| 5 | Bilan mensuel et conseils | 5a thèmes ✓ · 5b vraies données ✓ · 5c bilan du mois ✓ · 5d conseils calculés ✓ · 5e avis de Claude ✓ · 5f mise en ligne ✓ (publiée le 2026-12-07) |
| 6 | Budget modulaire | Terminée |
| 7 | Objectifs et projections | Terminée |
| 8 | Conseils | Intégrés à l'étape 5 (5d et 5e) |

## Ce qui fonctionne
- `npm run check` : types OK, 526 tests sur 526, build OK.

**Données**
- Huit collections dans la base de la page : réglages, comptes, mois, budget, objectifs, analyses, garde-robes (boutique), explications des baisses (`notes`, une par mois).
- Chaque document est vérifié à la lecture. Les écritures se font une à une, avec un message en cas d'échec.
- La lecture seule est détectée et annoncée.

**Écrans**
- Onglets : QG, Patrimoine, Bilan, Budget, Objectifs, Conseils (en mode sobre : Synthèse, Bilan, Budget, Objectifs, Conseils). L'Aventure se rejoint depuis le QG.
- QG (page d'accueil avec le jeu) : un espace par personne (onglets avec avatar et ✓ ou ⏳ selon sa partie du bilan ; « Qui êtes-vous ? » relie le compte claude.ai à sa personne, puis son espace s'ouvre directement) ; carte du joueur (avatar, niveau, titre, série, combo duo, barre d'XP, prochain déblocage, « Modifier l'avatar ») ; Cap de l'année (épargne prévue × 12 ou cap choisi, avance ou retard sur le rythme et depuis quel mois, courbe, tableau mois par mois, ligne du foyer, « Ajuster le cap ») ; frise de saison lisible (« Mois 5 sur 6 : novembre », mois abrégés, ★ ✓ – 🎁 et légende) ; « Il vous reste N actions » : ce qui manque (comptes, versements, épargne prévue, année de naissance) et les quêtes Mois / Trimestre / Saison, chacune avec un bouton à droite vers le bon écran ; patrimoine du foyer en bref ; liens vers l'Aventure et le détail.
- XP séparée : chacun valide sa partie du bilan (écran Bilan, choix de la personne) et ne gagne l'XP du bilan, de l'épargne, de la série et des défis que pour sa partie ; « mois parfait à deux » quand les deux parties sont validées et les deux plans tenus ; les anciens bilans comptent comme faits par les deux.
- Avatars : atelier (silhouette, 6 coiffures, cheveux, peau, tenue, accessoire) avec aperçu ; tenue et cadre évoluent aux niveaux 3, 5 et 8 ; casque au niveau 6, couronne au niveau 10.
- Boutique (bouton sur la carte du joueur) : pièces (1 pour 10 XP, affichées à côté du niveau), 41 objets en 7 rayons (cadres, fonds, tenues, coiffes, compagnons, effets, titres), raretés, objets à niveau minimum, un cadeau par niveau de 2 à 10 (annoncé sous la barre d'XP), essayage en direct, achat, porter, retirer ; l'avatar équipé apparaît sur la carte et dans les onglets ; le titre s'affiche sous le prénom.
- Départ du jeu (Réglages › Le jeu) : « Repartir au niveau 1 » (avec confirmation) ; seuls les bilans depuis ce mois rapportent de l'XP ; Prologue jusqu'à la fin du semestre (sans défis de saison), puis Saison 1 ; « Compter de nouveau tout l'historique » pour revenir en arrière.
- Patrimoine (onglet, avec le jeu) : le tableau de bord du patrimoine, sorti du QG.
- Tableau des quêtes : quêtes du mois (bilan de chacun, plan de chacun, mois parfait à deux, quête tirée des conseils, priorités de Claude, sang-froid), boss du trimestre (l'objectif le plus proche, avec ses points de vie et les dégâts du trimestre), défis de saison de chacun ; les XP gagnées apparaissent sur la carte du mois et dans « Comment gagner de l'XP ». Sur téléphone, les onglets forment une barre en bas de l'écran.
- Premier lancement : saisie des prénoms, ou import de l'Excel.
- Bilan du mois : mois proposé selon la règle du 25, comptes pré-remplis, placements à saisir, résultat en direct (variation, argent mis de côté, effet des marchés), rappel sur la Synthèse.
- Import de l'Excel (premier lancement et Réglages) : lecture dans le navigateur, aperçu avant toute écriture, aucun doublon en cas de réimport.
- Budget :
  - un mois type en trois cartes : revenus, dépenses, épargne prévue ; chaque ligne est ajoutée, modifiée ou supprimée sur place, avec des noms proposés ;
  - chaque ligne revient à une personne ou est commune ; une ligne commune se partage au prorata des revenus, moitié-moitié ou en parts choisies, et affiche la part de chacun au centime près ;
  - résumé en haut : reste libre du foyer, puis un tableau par personne et pour le foyer.
- Objectifs :
  - chaque objectif : nom, montant visé, mois visé, comptes liés, argent déjà mis de côté ailleurs, versement mensuel, rendement supposé (0 % par défaut) ;
  - une carte par objectif : état (atteint, en bonne voie, en retard, date dépassée), avancement, montant prévu à la date, versement nécessaire pour tenir la date, courbe de projection et tableau des chiffres ;
  - le formulaire montre la projection en direct pendant la saisie, avec un bouton « Verser X € par mois » ;
  - vue d'ensemble : objectifs par état, et versements prévus comparés à l'épargne prévue au budget.
- Conseils :
  - neuf règles chiffrées : épargne de précaution, taux d'épargne prévu, épargne réelle des derniers bilans, argent qui dort sur un compte courant, PEA de chacun, actions de l'employeur, cryptomonnaies, avancement des objectifs, accord entre placement et date de chaque objectif (argent bloqué, bourse pour un projet à moins de 5 ans, uniquement des livrets pour un projet à 8 ans ou plus) ;
  - chaque conseil : un ton (« À faire », « À surveiller », « Au vert »), le constat, une piste, et un « Pourquoi ? » à déplier ;
  - les informations qui manquent sont listées avec un lien ; les règles et leurs seuils sont expliqués en bas de page ;
  - les conseils « à faire » sont rappelés sur la Synthèse.
- Avis de Claude (en haut des Conseils) :
  - un bouton envoie à Claude les chiffres du dernier bilan, le budget, les objectifs, les conseils calculés et l'avis précédent (prénoms et âges, sans nom de banque), sur le compte Claude de la personne qui clique ;
  - l'avis : un résumé, les priorités, les constats de Claude et un avis par placement (à garder, à renforcer, à surveiller, à alléger), avec un rappel que ce n'est pas un conseil réglementé ;
  - Claude prend position (consigne de « conseiller franc ») : sa conviction du mois en tête, et pour chaque priorité son degré de certitude et le principal risque ;
  - chaque priorité reçoit une réponse : « Fait », « Plus tard » ou « Pas pour nous » ; les priorités des 6 derniers avis et leurs réponses sont transmises à Claude au prochain avis ;
  - il est enregistré sous le mois du bilan ; les 6 avis précédents restent lisibles, avec vos réponses ;
  - attente avec bouton « Arrêter », message clair pour chaque échec (autorisation, limite d'utilisation, réponse illisible, connexion) ;
  - la démonstration montre deux avis fictifs écrits à l'avance.
- Montants masqués : bouton en forme d'œil dans la barre du haut ; les montants deviennent « ••• € » partout (graphiques et avis de Claude compris), les champs de saisie sont brouillés, les pourcentages restent visibles ; choix retenu sur chaque appareil ; demande d'avis de Claude bloquée tant que les montants sont masqués.
- Aventure (Saison 1, partie 1) :
  - le cap de 2 M€ à 50 ans : barre d'avancement, avance ou retard sur le chemin prévu, versement nécessaire, hypothèses, valeur en euros d'aujourd'hui ; les étapes de 10 k€ à 2 M€ ;
  - « Votre duo » : niveau, barre d'XP et série de chacun ; « Comment gagner de l'XP » explique le barème ;
  - l'album : une carte par mois, qui se rouvre ; après chaque bilan enregistré, la carte du mois s'ouvre (part de son plan atteinte, XP gagnée, détail) ;
  - l'XP se recalcule à partir des bilans, rien n'est stocké ; case « Mode sobre » dans les Réglages pour tout cacher (retenue sur chaque appareil).
- Réglages : comptes, import, personnes, profil d'investisseur (4 niveaux de risque dont « Offensif », horizon, réaction à une baisse de 30 %, place des cryptomonnaies, « 4/5 renseignés »), « Effacer toutes les données » (à confirmer en écrivant EFFACER).

**Vérifié dans le navigateur (boutique, 2026-12-08)**
- « Expliquer une baisse », vraie version avec une fausse base, à 360 px (patrimoine du foyer : 9 600 € fin octobre, 8 100 € fin novembre) : carte « Que s'est-il passé ce mois-ci ? » avec « baissé de 1 500 € » (recalculé à la main) ; explication de Sam enregistrée (`notes/2026-11`, espaces retirés), relue après un vrai rechargement ; QG de Sam : « Expliquer la baisse du mois » réussie, +200 XP ; modifiée depuis la partie d'Alex, elle reste signée de Sam ; base en panne : « La base ne répond pas… », rien d'écrit ; mode masqué : montant de la baisse en « ••• € » et texte flouté ; clair et sombre ; aucun défilement horizontal ; aucune erreur dans la console. Présence dans la demande à Claude vérifiée par test seulement.
- Ambiances « jeu », vraie version à 360 px : menu Apparence avec 8 choix en deux colonnes ; Nuit d'aventure en sombre et Lagon en clair, lueur visible derrière les cartes ; contrastes vérifiés par `themes.test.ts` ; aucune erreur dans la console.
- Vraie version avec une fausse base, en clair (1 280 px) et en sombre (360 px) : Alex niveau 6, 502 pièces ; rayon Fonds (coucher de soleil « à vous », ciel étoilé « 🎁 niv. 9 », trésor « 🔒 niv. 10 ») ; achat du renard (80 pièces) : 422 pièces, document `wardrobe/p1` enregistré, renard sur la carte ; chapeau de magicien « Se débloque au niveau 7 » ; titre « Roc des marchés » acheté et affiché sous le prénom ; cadre flammes, chapeau de pirate, maillot et petits cœurs achetés ; « Ville la nuit » : « Il vous manque 13 pièces (environ 130 XP) » ; aucun défilement horizontal ; aucune erreur dans la console.
- Pas vérifié : la boutique en lecture seule (boutons masqués par le code) ; un solde négatif après « Repartir au niveau 1 » (testé en automatique).

**Vérifié dans le navigateur (niveau 1 et Cap de l'année, 2026-12-08)**
- Vraie version avec une fausse base, à 360 px (Alex : livret 400 €/mois, +450 €/mois réels ; Sam : livret 300 €/mois, +250 €/mois ; décembre 2025 à février 2026 importés, novembre validé par Alex seulement) : avant, Alex niveau 6 et cap atteint (4 950 € sur 4 800 €) ; « Repartir au niveau 1 » enregistre `gameStart: 2026-11` ; Alex niveau 2 (son bilan de novembre seul), Sam niveau 1 ; frise « Prologue · novembre à décembre 2026 », « Mois 1 sur 2 » ; Sam « ▼ En retard de 550 € » (recalculé à la main), tableau de janvier à novembre ; foyer « 7 700 € sur 8 400 € » ; « Cette année sert d'entraînement » ; « Ajuster le cap » refuse « abc » puis enregistre 2 400 € (cap atteint) ; en sombre et en mode masqué, aucun montant visible ; aucun défilement horizontal ; aucune erreur dans la console.
- Pas vérifié : « Compter de nouveau tout l'historique » dans le navigateur (testé en automatique) ; les vraies données.

**Vérifié dans le navigateur (XP séparée, deux espaces, avatars, 2026-12-08)**
- Vraie version avec une fausse base et un faux compte claude.ai (`?viewer=u_test`), à 360 px : Alex a validé sa partie de novembre, Sam non. Espace d'Alex : tout est fait, « Sam n'a pas encore validé sa partie » ; espace de Sam : « Il vous reste 4 actions », boutons « Renseigner » (réglages), « Mettre à jour » et « Faire le bilan » (`#/bilan/2026-11/p2`), « Voir le conseil » ; « Qui êtes-vous ? » → « Je suis Sam » enregistre seulement le jeton anonyme ; avatar créé (bouclés, lunettes ; casque et couronne verrouillés) et enregistré ; le bouton « Mettre à jour » ouvre la partie de Sam (son seul compte), « Valider la partie de Sam » garde les soldes d'Alex et ajoute la validation de Sam ; retour au QG : Sam +400 XP (bilan, plan tenu, mois parfait à deux), niveau 5, cadre de lauriers, combo ×5 ; en sombre et en mode masqué : aucun montant visible ; onglet Patrimoine correct ; mode sobre inchangé ; aucun défilement horizontal ; aucune erreur dans la console.
- Pas vérifié : avec les vraies données et deux vrais comptes claude.ai (Elea doit avoir son propre compte, invitée en « Éditeur »).

**Vérifié dans le navigateur (tableau des quêtes, 2026-12-08)**
- Vraie version avec une fausse base (même couple fictif, 5 000 € de dépenses au budget, objectif « Voyage au Japon » de 12 000 € lié au livret de Sam, avis de Claude d'octobre avec une priorité « Fait »), à 360 px, en sombre et en clair : XP mois par mois recalculée à la main (Alex 2 875 XP, dont 850 venant des quêtes), quête du conseil « 0 € sur 550 € », boss « 4 800 € de points de vie », dégâts 300 € sur 900 € ; avec le bilan de novembre : 8 quêtes réussies sur 12, boss à 600 € de dégâts, défis de saison 5 sur 5, carte du mois avec les nouveaux gains (+1 075 XP chacun, niveau 6) ; aucun montant visible en mode masqué ; aucun défilement horizontal.

**Vérifié dans le navigateur (QG, 2026-12-08)**
- Vraie version avec une fausse base (Alex : livret 400 €/mois et PEA 300 €/mois ; Sam : livret 300 €/mois ; juin importé, juillet à octobre tenus, PEA à −560 € en octobre), à 360 px, en sombre et en clair : saison 1 « chapitre 5 sur 6 », combo ×4, effort +1 000 € et météo « averses » −560 € (recalculés à la main), 411 € de retard sur le fantôme, bouton « Faire le bilan de novembre 2026 » à +300 XP ; avec le bilan de novembre ajouté : combo ×5, Alex 750/1 000 XP et Sam 600/1 000 XP (recalculés à la main), bouton « Tout est fait » ; aucun montant visible en mode masqué ; en mode sobre, retour à « Synthèse » avec son rappel de bilan ; aucun défilement horizontal.

**Vérifié dans le navigateur (Saison 1, partie 1, 2026-12-08)**
- Vraie version avec une fausse base (Alex : livret et PEA ; Sam : livret ; août importé, septembre fait tôt, octobre fait tard avec un PEA à −4,8 %), à 375 px, en sombre : XP retrouvée à la main (Alex 900, Sam 783) ; bilan de novembre saisi dans l'écran : la carte « Novembre, réussi ! » s'ouvre (100 % du plan chacun, +375 XP, série de 3 mois), clavier sur « Continuer », fermeture ; page Aventure cohérente (Alex 1 275 XP, Sam 1 158 XP, 4 cartes dans l'album), aucun défilement horizontal ; aucun montant visible en mode masqué ; le mode sobre retire l'onglet et le remet.
- Pas vérifié dans le navigateur : la page Aventure en clair, et un bilan saisi en mode sobre (le code n'ouvre la carte que si le jeu est actif).

**Vérifié dans le navigateur (Claude prend position, 2026-12-08)**
- Vraie version avec une fausse base et le faux Claude, à 375 px, en clair et en sombre : profil passé à « Offensif » avec horizon 20 ans, « En profiter pour acheter » et « Une petite part pour essayer » (1/5 puis 4/5 renseignés, enregistré dans la base) ; les quatre niveaux tiennent en deux colonnes sur téléphone ; la demande envoyée à Claude contient le profil complet et le suivi (« Ancienne priorité » : « pas pour nous ») ; l'avis affiche la conviction, « Très sûr » et « Le risque » ; « Plus tard » enregistré, annulé par un second clic (réponses retirées de la base), puis « Fait » sur la 2e priorité, relu après un vrai rechargement ; l'historique affiche « (pas pour nous) » ; aucun défilement horizontal.

**Vérifié dans le navigateur (V1 lot 3, 2026-12-07)**
- Vraie version avec une fausse base (versements sur le Livret A et le PEE, anciennes lignes « livret A » en doublon et « PEA »), à 375 px, en clair et en sombre : épargne prévue 450 € et reste libre 1 250 € (recalculés à la main), doublon signalé et non compté ; rattacher « PEA » met 150 € sur le compte et supprime la ligne ; modifier le Livret A refuse « abc » puis enregistre 250 € ; supprimer la ligne en doublon demande une confirmation ; ajouter puis retirer un versement ; aucun montant visible en mode masqué.

**Vérifié dans le navigateur (V1 lot 2, 2026-12-07)**
- Vraie version avec une fausse base (livret, compte courant, PEA, assurance-vie, PEE daté, PER, caution), à 375 px, en clair et en sombre : Disponible 4 200 €, Mobilisable 3 650 €, Bloqué 5 550 € (recalculé à la main), « Premier déblocage : avril 2029 », caution « Bloqué », PER « Bloqué jusqu'à la retraite » ; les trois montants deviennent « ••• € » en mode masqué ; dans les Réglages, passer la caution à « Disponible » l'enregistre dans la base et déplace ses 800 € vers « Disponible ».

**Vérifié dans le navigateur (V1 lot 1, 2026-12-07)**
- Vraie version avec une fausse base où octobre manque, à 375 px, en clair et en sombre : « +850 € (+3,5 %) depuis fin septembre 2026 » (recalculé à la main), même période pour chaque compte (dans l'en-tête de la carte Comptes), rappel « Pas de bilan pour octobre 2026 » dont le lien ouvre le bilan d'octobre ; bilan de novembre : « Variation depuis fin septembre 2026 », partage épargne / marchés suspendu avec un bouton qui passe au bilan d'octobre ; bouton œil sans anneau, bien visible une fois activé ; aucun défilement horizontal.

**Vérifié dans le navigateur (montants masqués, 2026-12-07)**
- Démo : aucun montant en clair sur les 6 écrans (textes, axes du graphique, champs du bilan brouillés), sur ordinateur et sur téléphone (360 px, aucun défilement horizontal) ; choix retenu après rechargement ; retour à l'affichage normal.
- Vraie version avec une fausse base et un faux Claude : message « Affichez les montants… » à la place du bouton d'avis, bouton revenu une fois les montants réaffichés.

**Vérifié dans le navigateur (avis de Claude, 2026-12-07)**
- Démo : avis fictif et historique, sur ordinateur et sur téléphone (aucun défilement horizontal), en sombre et en clair.
- Vraie version avec une fausse base et un faux Claude : sans bilan (invitation à faire le bilan), demande (attente, avis affiché, clavier placé sur l'avis, avis enregistré), demande envoyée sans nom de banque ni identifiant de personne, relecture après un vrai rechargement, « Arrêter » (rien d'écrit, aucun message d'erreur), limite d'utilisation (bouton gardé), autorisation refusée (bouton retiré), réponse illisible, Claude indisponible.
- Ce test a révélé un bug de l'étape 5b, corrigé : l'outil d'appel à Claude était mal gardé en mémoire par React, et Claude n'aurait jamais pu être appelé dans la page publiée.

**Vérifié dans le navigateur (objectifs, 2026-12-07)**
- Démo sur ordinateur et sur téléphone (360 px, aucun défilement horizontal), en sombre et en clair : chiffres des 3 objectifs cohérents, projection recalculée à la main pour un cas avec rendement.
- Formulaire : focus sur le titre à l'ouverture, bouton « Verser 656 € par mois » qui fait passer l'objectif en bonne voie, erreurs de saisie (nom vide, rendement à 80 %) signalées sans fermer le formulaire, ajout, modification, suppression avec confirmation, focus rendu au bon endroit.
- Conseils en direct : un objectif « Mariage » lié à des actions bloquées jusqu'en 2029 déclenche « de l'argent encore bloqué à la date ».
- Démo vide (page vide, puis ajout d'un objectif sans compte), lecture seule (aucun bouton), erreur de chargement.
- Vraie version avec une fausse base Claude : objectif relu après un vrai rechargement (comptes liés et rendement compris), base en panne (message clair, rien d'écrit), écriture refusée (passage en lecture seule annoncé).

**Vérifié lors des étapes précédentes**
- Conseils : démo sur ordinateur et téléphone, en direct, démo vide, lecture seule, erreur, « Pourquoi ? » au clavier.
- Budget : chiffres recalculés à la main, ajout, modification, suppression, lecture seule, budget sans revenu, vraie version avec une fausse base.
- Premier lancement, rechargement, écriture refusée, bilan du mois, import (fichier fictif ; vrai fichier lu en local sans rien enregistrer).
- Le couple fictif ne figure pas dans la vraie version (contrôlé dans le fichier construit).

**Autres acquis**
- Apparence : 4 thèmes, chacun en clair et en sombre, retenus sur chaque appareil.

**Liens**
- Vraie application (version 11, publiée le 2026-12-08, capacités base, utilisateur, Claude) : https://claude.ai/artifact/Vkrg4mhqu8Ei41Sqoymbrn
- Démonstration (version 3, toutes les étapes) : https://claude.ai/artifact/3rUbZGbrhk12bGVXYAkyRz

## Problèmes connus et points ouverts
- La vraie version n'a pas encore été essayée dans le vrai visualiseur Claude (impossible depuis la session) : premier lancement, import du vrai Excel, bilan, premier avis de Claude, bouton œil, sur ordinateur et téléphone.
- La base de la page garde les valeurs fictives du test de partage (collection `sharing_test`) : l'application ne la lit pas, elle est sans effet.
- Elea ne peut pas encore écrire : il faut lui envoyer une invitation « Éditeur ». Avec son propre compte claude.ai, elle sera reconnue (« Qui êtes-vous ? » une fois) et validera sa partie du bilan elle-même.
- Conseils, à confirmer par Julien : les seuils (repères courants, pas des règles officielles), dont les 5 et 8 ans des objectifs.
- Objectifs, à confirmer par Julien : l'objectif « Épargne de précaution » et la règle de précaution des conseils (mois de dépenses des Réglages) sont indépendants et peuvent viser des montants différents ; un compte lié à deux objectifs est seulement signalé ; les objectifs « trimestriels » se font avec une date proche (pas d'objectif qui se répète).
- Import, hypothèses à confirmer par Julien : la dernière colonne de l'Excel (« Capital décembre 2026 ») est lue comme le solde de fin novembre (modifiable dans l'aperçu) ; la caution, sans titulaire, est partagée en deux moitiés.
- Import, confort : sur téléphone, l'aperçu est long (un choix « Type » par compte).
- Budget, à confirmer par Julien : « parts choisies » fixe la part de la première personne des Réglages ; le prorata se calcule sur tous les revenus personnels saisis (primes comprises) ; le virement mensuel entre vous n'est pas calculé.
- Avis de Claude : pas encore essayé avec le vrai Claude ; relire la qualité du premier avis. Le compte gratuit d'Elea a une limite d'utilisation.
- Aventure : jusqu'à 9 étapes affichées, la liste est longue sur téléphone ; l'épargne du jeu compte l'abondement tant que le lot 4 n'est pas fait.
- Le fichier JavaScript pèse 801 kB (238 kB compressé), et Vite avertit au-delà de 500 kB. C'est acceptable pour un usage à deux.
- Pendant le chargement, le texte « Chargement… » s'affiche avec le thème par défaut.

## Prochaine étape
Publier l'étape 4, « Expliquer une baisse » (avec l'accord de Julien). Ensuite le pass de saison (récompenses choisies à deux).

En parallèle, Julien remplit son profil d'investisseur, règle ses anciennes lignes d'épargne au Budget, crée ses objectifs avec des comptes liés (ils deviennent les boss) et demande un nouvel avis de Claude.
