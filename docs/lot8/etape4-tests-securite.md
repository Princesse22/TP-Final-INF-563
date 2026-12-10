# Lot 8 — Étape 4 : tests de sécurité T1 à T5

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, EF-AUT-03, EF-ADM-01,
EF-AUT-02, EF-NOT-03, ENF-SEC-02, ENF-SEC-03, ENF-CONF-01.

Fichiers :
- `tests/securite/jetons.test.ts` — T1 et T2 ;
- `tests/securite/injection.test.ts` — T3 et T4 ;
- `tests/securite/journal.test.ts` — T5 ;
- sortie : `tests/securite/resultats/vitest-g03.txt`.

Les tests tournent avec Vitest 3.2.7 et le Node 22.23.5 du conteneur décrit à l'étape 2. Ils
utilisent le dépôt en mémoire et `tests/helpers/api.ts`, sauf T3, qui rend le composant d'avis avec
`react-dom/server` (choix A1 de l'étape 0).

## 1. Résultats

| Test | Vérification | Résultat sur G03 |
|---|---|---|
| T1 | Le jeton de connexion se vérifie en HS256 avec les octets UTF-8 de `JWT_SECRET` | Échec : la vérification de signature échoue ; jeton signé avec une autre clé |
| T2 | Quatre falsifications sur `/api/admin/stats` et `/api/courses/crs-demo-1` | 8 réponses 401 sur 8 |
| T3 | Un commentaire contenant `<img src=x onerror=alert(1)>` est rendu comme texte | Échec : l'élément `<img>` apparaît dans le HTML |
| T4 | Recherche positive « Aïcha » ; quatre termes d'injection littéraux ; connexion avec des objets `$ne` | Recherche positive : 1 résultat ; termes d'injection : 0 résultat chacun ; connexion rejetée |
| T5 | Téléphone, mot de passe et coordonnées GPS uniques après inscription d'un passager, connexion et inscription d'un chauffeur | Échec : le journal contient le téléphone complet et le mot de passe ; coordonnées absentes |

T2 couvre `alg: none`, une clé inconnue, une charge modifiée sans nouvelle signature et une
signature retirée. Chaque jeton est essayé sur les deux routes protégées. Les requêtes adverses ne
sont pas acceptées comme session.

T4 vérifie le contenu renvoyé, pas seulement le statut HTTP : un terme sans correspondance ne doit
pas être interprété comme une expression régulière ou un opérateur MongoDB. La recherche d'un nom
existant sert de contrôle positif.

## 2. Anomalies

- **ANO-ENF-SEC-02** : le jeton émis ne peut pas être vérifié avec `JWT_SECRET`, contrairement au
  § 1.2.
- **ANO-ENF-SEC-03 / ANO-EF-NOT-03** : les commentaires sont injectés dans le HTML au lieu d'être
  échappés comme du texte.
- **ANO-ENF-CONF-01** : la ligne de connexion contient le téléphone complet et le mot de passe.

Les anomalies sont étiquetées après constat dans les résultats. T2 et T4 réussissent. Au total,
T1 à T5 donnent 6 cas réussis et 3 échecs d'exigence (T2 compte quatre cas de falsification).

## 3. Durée

Moins de 2 s pour l'ensemble T1 à T5 dans l'exécution retenue.
