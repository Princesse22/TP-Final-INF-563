# Lot 4 — Étape 12 : contrat Pact (application mobile → API)

Auteur : André (G03). Énoncé, lot 4 : « un test de contrat Pact écrit du côté d'une future application
mobile, sur POST /api/estimations et GET /api/courses/:id ».

Fichiers :
- `tests/contrat/clientMobile.ts` — client minimal de la future application mobile ;
- `tests/contrat/mobile.consommateur.pact.test.ts` — test consommateur (4 interactions) ;
- `pacts/BendSkinMobile-BendSkinAPI.json` — le contrat généré ;
- `tests/contrat/api.fournisseur.pact.test.ts` — vérification du contrat sur le vrai serveur
  (ignorée sans `BENDSKIN_URL` ou sans fichier de contrat).
Dépendance ajoutée : `@pact-foundation/pact` (devDependencies).

## 1. Principe

- Consommateur (exigé) : le mobile déclare ses requêtes et les réponses dont il a besoin ; Pact lance
  un faux fournisseur qui répond exactement cela ; le client mobile est exécuté contre lui ; le
  contrat est enregistré.
- Fournisseur (en plus) : Pact rejoue chaque interaction contre le vrai serveur (Docker + MongoDB) et
  vérifie la forme des réponses. Une modification de l'API qui casserait le mobile est détectée ici.

## 2. Interactions

| # | Requête | État du fournisseur | Réponse exigée | Source CdC |
|---|---|---|---|---|
| 1 | `POST /api/estimations` { depart, arrivee } | — | 200 `{ distanceM: entier, montant: entier, detail: { tranches: entier, minutesAttente: entier, nuit: booléen } }` | EF-TAR-09 |
| 2 | `GET /api/courses/crs-demo-1`, jeton du passager | crs-demo-1 existe et appartient au passager | 200 `{ id: "crs-demo-1", etat: l'un des 8 états, chauffeurId: texte, montant: entier }` | EF-CYC-02, § 4 |
| 3 | `GET /api/courses/crs-demo-1`, sans jeton | idem | 401 `{ erreur: texte }` | EF-AUT-03, format des erreurs |
| 4 | `GET /api/courses/course-inexistante`, jeton administrateur | aucune course de cet identifiant | 404 `{ erreur: texte }` | EF-CYC-02 |

Correspondances par type (`integer`, `boolean`, `like`, `regex`) : le contrat fixe la forme et les
types, pas les valeurs (le fournisseur peut renvoyer 600 ou 625, pas "600" ni un champ absent).
Le contrat ne retient que les champs utilisés par le mobile : le fournisseur peut en renvoyer d'autres.

Vérification fournisseur : les états sont préparés par `POST /api/test/reset` ; les jetons du contrat
étant des exemples, un filtre de requête les remplace par de vrais jetons (passager pas-1 ;
administrateur pour la course inexistante).

## 3. Résultats (9 décembre, machine d'André)

- `npm install --save-dev @pact-foundation/pact` : dépendance ajoutée.
- Consommateur : `npx vitest run tests/contrat/mobile.consommateur.pact.test.ts` : **4 passed** ;
  contrat généré `pacts/BendSkinMobile-BendSkinAPI.json` (4 interactions).
- Fournisseur : `npx vitest run tests/contrat/api.fournisseur.pact.test.ts` avec
  `BENDSKIN_URL=http://localhost:3000` (Docker + MongoDB) : **1 passed** : l'API G03 respecte les
  4 interactions du contrat.
- Sans `BENDSKIN_URL`, la vérification fournisseur est ignorée.

Lecture : le contrat porte sur la forme des réponses ; il ne détecte donc pas les défauts de valeur
(tarif, commission) ni de droits d'accès au-delà des cas du contrat (ANO-A07 : lecture de la course
d'un autre passager, volontairement hors du contrat du mobile, qui ne lit que ses propres courses).
