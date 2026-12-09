# Lot 4 — Étape 11 : parcours complet contre le serveur lancé avec MongoDB

Auteur : André (G03). Énoncé, lot 4 : « au moins un parcours complet contre le serveur lancé avec
MongoDB (par Docker…), pour vérifier que les pièces s'assemblent ».

Fichier : `tests/integration/parcours.mongo.test.ts` — 1 test (parcours en 11 étapes).

## 1. Environnement

- `docker compose up --build -d` (fichier du kit) : application Next.js en mode test (`TEST_MODE=1`)
  et MongoDB 7, sur `http://localhost:3000` ; base `bendskin`.
- Le test s'exécute avec `BENDSKIN_URL=http://localhost:3000` ; sans cette variable, il est ignoré
  (`describe.skipIf`), ce qui ne gêne ni la CI ni la note automatique en mémoire.
- Premier essai avec `BASE_URL` : échec (`//api/test/reset`), car Vitest (Vite) définit déjà
  `BASE_URL = "/"`. Le test n'aurait donc jamais été ignoré, et aurait échoué en CI. Renommé.
- Le test ne passe que par l'API : routes de l'application et routes de test `/api/test/*`
  (réinitialisation, passerelle, débits).

## 2. Le parcours

| # | Étape | Attendu |
|---|---|---|
| 0 | `POST /api/test/reset`, passerelle `ok` | 200 |
| 1 | estimation, 2 000 m à vol d'oiseau, 10:00 Douala | 200, 2 500 m, 525 FCFA |
| 2 | création par pas-1 (départ à la position de chf-1, arrivée à 2 600 m) | 201, DEMANDEE |
| 3 | attribuer | 200, ACCEPTEE, chauffeur chf-1 |
| 4 | arriver, démarrer (chf-1) | 200, 200 |
| 5 | terminer : trace de 2 600,3 m, attente 0 | 200 |
| 6 | payer ORANGE | 200 |
| 7 | noter 5 avec un commentaire | 200 |
| 8 | relire la course, statistiques, débits, liste du back-office | PAYEE, 2 600 m, 600 FCFA ; +1 course, +600, +90 ; 1 débit ; course listée en PAYEE |

Valeurs choisies pour éviter les défauts connus (attente 0, jour, 2 600,3 m : arrondi et troncature
donnent 2 600, commission entière) : ce test vérifie l'assemblage, pas les règles.

## 3. Vérifications

- Valeurs attendues confirmées par la même séquence rejouée en mémoire (outil `tests/helpers/api.ts`).
- Exécution réelle sur le serveur Docker + MongoDB : voir § 4.
- Preuve que les données sont dans MongoDB (vérification manuelle, hors test) :
  `docker compose exec mongo mongosh bendskin --quiet --eval "db.courses.countDocuments({etat:'PAYEE'})"`
  doit donner 2 après le parcours (course de démonstration + course du parcours).

## 4. Résultat (9 décembre, machine d'André, Docker Desktop, MongoDB 7.0)

- `docker compose up --build -d` : image MongoDB 7.0 téléchargée, application construite, services
  `mongo` (port 27017) et `app` (port 3000) à l'état Up.
- `npx vitest run tests/integration` avec `BENDSKIN_URL=http://localhost:3000` : **1 passed** (7,4 s) ;
  course du parcours : `1694851b-714c-4922-8f92-2ba9ea614958`.
- `db.courses.countDocuments({etat:'PAYEE'})` dans la base `bendskin` : **2** (course de démonstration
  + course du parcours) : la course est bien écrite dans MongoDB.
- Sans `BENDSKIN_URL`, le test est ignoré (1 skipped).

Conclusion : les pièces s'assemblent (HTTP réel, Next.js en production, dépôt MongoDB, passerelle
simulée, statistiques) ; aucun écart entre le dépôt en mémoire et le dépôt MongoDB sur ce parcours.
Limite : un seul parcours nominal ; les défauts connus ne sont pas rejoués contre MongoDB.
