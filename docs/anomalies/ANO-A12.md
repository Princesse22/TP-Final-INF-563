# ANO-A12 : deux paiements simultanés débitent deux fois la même course

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A12 : deux paiements simultanés débitent deux fois la même course |
| Exigence violée | EF-PAI-03 (« une seconde demande reçoit 409 » ; une course n'est jamais débitée deux fois) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC ; Node 22, Vitest 3.2.7. Constatée le 9 décembre 2026. |
| Préconditions | Course de pas-1 en état TERMINEE (montant 600 FCFA) ; passerelle en mode `ok` (latence 0 ou 50 ms). |
| Étapes de reproduction | 1. Envoyer **en même temps** deux requêtes `POST /api/courses/:id/payer` `{ operateur: "ORANGE" }` avec le jeton du passager (`Promise.all`).<br>2. Lire `GET /api/test/passerelle` (débits) et l'état de la course. |
| Résultat attendu | Un 200 et un 409 ; un seul débit ; course PAYEE. |
| Résultat obtenu | Deux 200 ; **deux débits** de 600 FCFA ; course PAYEE. |
| Oracle et tolérance | { statuts triés, nouveaux débits (compte avant / après), état } (Tol = 0). Témoin : les deux mêmes appels **sérialisés** donnent 200 puis 409 et un débit (comportement conforme). |
| Pièce jointe | Journal applicatif de l'exécution du 09/12 (Vitest) : deux lignes `paiement.ok {"course":"74875ec9-…","montant":600}` à la même milliseconde (08:59:24.811Z) pour la même course ; idem à 08:59:25.265Z et 25.266Z avec une passerelle lente. |
| Tests qui le démontrent | `tests/api/tla-traces.api.test.ts` › `ANO-EF-PAI-03 deux paiements simultanés (passerelle immédiate)`, `… (passerelle lente (50 ms))`<br>`tests/api/lot5-paiement-concurrence.test.ts` › `ANO-EF-PAI-03` |
| Sévérité / priorité | **Critique / Haute**. Le passager est débité deux fois (double tap, réseau lent, nouvel essai automatique de l'application) : perte d'argent directe, litiges, risque réglementaire. |
| Technique qui l'a révélé | **Vérification formelle** : TLC trouve, dans la variante non atomique du modèle (`formel/BendSkin_NonAtomique.cfg`), la trace Lire(r1), Lire(r2), Ecrire(r1), Ok(r1), Ecrire(r2), Ok(r2) ; trace transformée en test concurrent. Sortie TLC : `formel/sorties/BendSkin_NonAtomique.txt`. |
| Hypothèse de cause | Le service vérifie que la course est TERMINEE, puis la passe en PAIEMENT_EN_COURS après une attente (accès au dépôt) : les deux demandes passent la vérification avant la première écriture. Correction attendue : contrôle et changement d'état en une seule opération atomique. À rapprocher des tests de concurrence du lot 5 (Princesse) : un seul rapport. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npx vitest run tests/api/tla-traces.api.test.ts`.
