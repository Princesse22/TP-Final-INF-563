# Lot 6 — Étape 2 : page objects et outils des parcours

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, § 2.1 à 2.9, § 4.1, § 5.

Fichiers :
- `tests/e2e/outils/donnees.ts` — instant de référence, points GPS, comptes du § 5 ;
- `tests/e2e/outils/api.ts` — préparation et observation par l'API ;
- `tests/e2e/outils/fixtures.ts` — remise à zéro avant chaque test, un navigateur par acteur ;
- `tests/e2e/pages/` — sept page objects, un par écran.

Conception : [étape 0](etape0-conception-parcours.md). Outillage : [étape 1](etape1-outillage.md).

## 1. Principes (séance 12)

- **Un page object par écran** (diapo 282) : il connaît les sélecteurs et les gestes de son écran ;
  le test garde l'oracle. Deux attentes seulement sont dans les page objects, pour synchroniser :
  `connecter` attend « Connecté (…) », et le back-office attend que le tableau affiche la liste
  reçue.
- **Sélecteurs stables** : les `data-testid` de l'interface. Trois éléments n'en ont pas ; ils sont
  pris par leur texte ou leur rôle ARIA, jamais par XPath ni par classe CSS :
  - la ligne « Distance : N m · Montant : … » de la page d'une course ;
  - la ligne « Plaque : … · Courses : N » de la page publique d'un chauffeur ;
  - la ligne d'une course au back-office, par le lien qui porte les 8 premiers caractères de son
    identifiant.
- **Chaque geste qui appelle l'API attend sa réponse** (`waitForResponse`) et rend son statut : le
  test vérifie le statut quand le CdC le fixe, puis l'écran par des assertions qui attendent. Aucune
  pause.
- **Le reste se prépare par l'API** (diapo 284) : `amenerA` fait avancer une course par les vraies
  routes, et l'écran ne sert qu'à ce que le parcours vérifie.

## 2. Outils

| Fichier | Contenu | Raison |
|---|---|---|
| `donnees.ts` | `T0` (23/11/2026, 10 h 00 à Douala) ; `plus(iso, s)` ; `DEPART`, `ARRIVEE_FORMULAIRE`, `ARRIVEE` ; `auNord(d)` ; les comptes du § 5 ; `COURSE_DEMO` | une seule source pour la configuration et les tests. `auNord(d)` place un point à `d` mètres au nord du départ : sur un méridien, la haversine vaut R·Δφ, donc la longueur d'une trace est connue d'avance (solution manufacturée, comme au lot 4) |
| `api.ts` | `reinitialiser`, `appeler`, `jetonDe`, `amenerA`, `statistiques`, `debitsAcceptes` | `amenerA` suit l'ordre de F5 (créer → attribuer → arriver → démarrer → terminer → payer), comme `tests/helpers/courses.ts` d'André au lot 4. Chaque étape vérifie son statut : une préparation cassée échoue en nommant l'étape |
| `fixtures.ts` | `donneesDemo` (automatique) ; `nouvelActeur` | données isolées : `POST /api/test/reset` avant chaque test. Un contexte de navigateur par acteur supplémentaire, fermé en fin de test |

## 3. Page objects

| Page object | Écran | Exigences | Gestes : ce qu'ils attendent, ce qu'ils rendent |
|---|---|---|---|
| `PageConnexion`, `connecter` | `/connexion` | F2, EF-AUT-02 | `connecter(page, compte)` attend « Connecté (rôle) » |
| `PageEstimation` | `/` | F3, EF-TAR-01 à 09 | `estimer` : réponse de `POST /api/estimations`, statut |
| `PageNouvelleCourse` | `/courses/nouvelle` | F5 (créer) | `commander` : page de suivi ouverte, identifiant de la course |
| `PageCourse` | `/courses/:id` | F4 à F8, EF-CYC-02 | `ouvrir`, `recharger` : lecture de la course, statut ; `agir(action)`, `noter` : réponse de l'action, statut |
| `PageInscriptionChauffeur` | `/inscription-chauffeur` | F1, EF-CHF-01 à 11 | `inscrire` : réponse de `POST /api/chauffeurs`, statut et corps |
| `PageProfilChauffeur` | `/chauffeurs/:id` | F8, EF-NOT-02, 03 | `ouvrir` ; `surveillerDialogues` : texte de chaque boîte de dialogue que la page ouvre |
| `PageBackOffice` | `/admin` | F9, EF-ADM-01, 02 | `ouvrir`, `filtrerParEtat`, `rechercher` : liste reçue puis affichée, statut |

## 4. Ce que l'interface impose

- La session (jeton, rôle) est rangée dans le `localStorage` : deux acteurs d'un même test ont
  chacun leur contexte de navigateur (`nouvelActeur`).
- La page d'une course ne se rafraîchit pas seule : l'autre acteur la recharge (`recharger`).
- Elle montre tous les boutons du rôle, quel que soit l'état : un test lit l'état affiché, il ne le
  déduit jamais d'un bouton visible.
- Le back-office n'envoie une requête que si un filtre change de valeur.
- L'inscription envoie d'office la position (4,0511 ; 9,7679) : seuls les sept champs se saisissent.
- La page publique d'un chauffeur est rendue par le serveur : elle est complète dès la fin du
  chargement.

## 5. Contrôles

- `npm run typecheck` passe.
- Chaque identifiant d'exigence cité dans les en-têtes a été cherché dans le texte du CdC.
- Spec de fumée temporaire, sous Node 22, supprimée ensuite : 4 tests sur 4. Elle a parcouru chaque
  page object et chaque outil :
  - estimation ; un second navigateur reçoit bien `baseURL` et `X-Test-Now` = T0 ;
  - commande et attribution ; arriver, démarrer, terminer dans le navigateur de Paul Ngô ; paiement
    MTN (un débit de plus) ; notation, puis disparition du formulaire ;
  - `amenerA` jusqu'à PAYEE et jusqu'à ANNULEE ; statistiques ; back-office : filtres et recherches ;
  - inscription refusée (400) puis acceptée (201) ; pages publiques d'un chauffeur sans avis, avec
    avis, et introuvable ; aucune boîte de dialogue.
- Le premier passage a échoué : la spec commandait sans avoir ouvert la page de commande. Corrigé
  dans la spec ; aucun page object n'a changé.

## 6. Durée

Spec de fumée : 21,6 s, compilation comprise.
