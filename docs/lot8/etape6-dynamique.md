# Lot 8 — Étape 6 : vérifications dynamiques

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 4.1, EF-ADM-01, EF-AUT-02,
ENF-SEC-03, ENF-SEC-04.

Fichiers :
- `tests/securite/resultats/zap-g03-baseline.txt`, `.json` et `.html` — ZAP passif ;
- `tests/securite/resultats/verification-production-mongodb-g03.txt` — contrôles ciblés contre le
  serveur de production avec MongoDB.

## 1. Contrôles sur MongoDB et en production

Application de l'image G03, sans `TEST_MODE`, MongoDB du lot 8 isolé, et aucun autre client :

- `GET /api/admin/courses?q=Aïcha` avec le jeton administrateur : 200 et un résultat.
- `.*`, `<script>`, `{$ne:null}` et `$where` renvoient chacun zéro résultat. Ils sont traités comme
  du texte ; aucun n'élargit la recherche.
- Connexion avec des objets `$ne` : 400.
- Les trois routes de test, appelées avec la bonne méthode (`/api/test/journal`, `reset` et
  `passerelle`), renvoient 404 en production.
- Deux estimations avec des en-têtes `X-Test-Now` à midi et 23 h donnent toutes deux `nuit=false`.
  Les heures d'en-tête sont ignorées, comme demandé par § 4.1.

Sortie : `tests/securite/resultats/verification-production-mongodb-g03.txt`.

## 2. ZAP passif

`zap-baseline.py` explore 30 URL de notre seul service Docker. Résultat : 61 règles sans alerte,
7 avertissements et 0 échec. Aucun avertissement de PII ou de XSS n'est remonté.

Les avertissements portent sur des en-têtes absents ou des réponses statiques : anti-clickjacking,
`X-Content-Type-Options`, `X-Powered-By`, CSP, cache, Permissions Policy et COEP. Ils décrivent des
durcissements utiles, mais le cahier des charges ne les exige pas : observations, sans verdict.

## 3. Limite

Le scan ZAP actif (`zap-full-scan.py`) n'a pas été exécuté. L'analyse dynamique demandée par l'étape
0 n'est donc que partiellement terminée ; il reste à faire valider puis réaliser ce scan dans un
cadre explicitement autorisé. Les contrôles ciblés ci-dessus ne le remplacent pas.
