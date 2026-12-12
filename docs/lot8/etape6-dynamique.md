# Lot 8 — Étape 6 : vérifications dynamiques

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 4.1, EF-ADM-01, EF-AUT-02,
ENF-SEC-03, ENF-SEC-04.

Fichiers :
- `tests/securite/resultats/zap-g03-baseline.txt`, `.json` et `.html` — ZAP passif ;
- `tests/securite/outils/zap-actif-sans-jeton.yaml` et `zap-actif-avec-jeton.yaml` — plans du ZAP
  actif ;
- `tests/securite/resultats/zap-g03-actif-sans-jeton.txt`, `.json` et `.html`, puis
  `zap-g03-actif-avec-jeton.*` — ZAP actif ;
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

## 3. ZAP actif

Deux passages le 12/12/2026, avec ZAP 2.17.1, sur notre seul conteneur `bendskin-lot8-app` : image
G03, production sans `TEST_MODE`, données en mémoire, conteneur redémarré avant chaque passage. Le
robot d'exploration ne trouve que les pages. Les deux plans donnent donc d'abord les routes de l'API
au requestor de ZAP, avec un corps JSON valide, puis lancent le scan actif (politique par défaut,
2 min au plus par règle, 20 min au plus en tout). Chaque requête porte le code HTTP attendu, et le
requestor signale tout écart.

| Passage | Requêtes de départ | Codes attendus | Scan actif | Alertes |
|---|---|---|---|---|
| Sans jeton | 9 routes de l'API, puis le robot (44 URL) | 7 sur 7 ; 401 sur les 4 routes protégées essayées | 1 min 48 s | CSP, anti-clickjacking, `X-Powered-By`, `X-Content-Type-Options` ; 2 informations |
| Avec jetons (administrateur, passager `pas-1`) | 8 routes de l'API | 7 sur 7 (200, et 409 pour noter ou payer une course déjà payée et notée) | 1 min 07 s | `X-Content-Type-Options` ; 1 information |

Aucune alerte d'injection ni de XSS, dans aucun des deux passages.

Tri :
- **En-têtes absents** (CSP, anti-clickjacking, `X-Powered-By`, `X-Content-Type-Options`) : déjà
  relevés au § 2. Le cahier des charges ne les exige pas : observations, sans verdict.
- **Session Management Response Identified** (information) : ZAP reconnaît le champ `token` de la
  réponse de connexion. C'est le jeton prévu par EF-AUT-02 : observation.
- **User Agent Fuzzer** (information) : ZAP rejoue les requêtes avec d'autres `User-Agent` et note
  les réponses. Aucune exigence ne porte sur ce point : observation.

Verdict : aucun vrai problème nouveau. Aucune alerte n'affirme de faille ; il n'y a donc pas de faux
positif à écarter.

Premier essai écarté : le requestor de ZAP 2.17.1 ne remplace pas `${JETON_ADMIN}` dans un en-tête,
et toutes les routes protégées ont alors répondu 401. Les jetons sont maintenant écrits dans une
copie du plan, hors dépôt, juste avant le lancement. Aucun jeton n'apparaît dans les journaux ni dans
les rapports (`eyJ` : 0 occurrence).

Pour relancer depuis la racine du dépôt (`JETON_ADMIN` et `JETON_PASSAGER` obtenus par
`POST /api/auth/connexion`) :

```sh
F=tests/securite/docker-compose.yml
docker compose -f $F up -d app
docker compose -f $F run --rm -v "$PWD/tests/securite/outils:/zap/plan:ro" zap \
  zap.sh -cmd -autorun /zap/plan/zap-actif-sans-jeton.yaml
mkdir -p /tmp/zap-plan
sed -e "s|\${JETON_ADMIN}|$JETON_ADMIN|g" -e "s|\${JETON_PASSAGER}|$JETON_PASSAGER|g" \
  tests/securite/outils/zap-actif-avec-jeton.yaml > /tmp/zap-plan/zap-actif-avec-jeton.yaml
docker compose -f $F restart app
docker compose -f $F run --rm -v /tmp/zap-plan:/zap/plan:ro zap \
  zap.sh -cmd -autorun /zap/plan/zap-actif-avec-jeton.yaml
docker compose -f $F stop app
```

## 4. Limites

- ZAP ne rejoue pas un parcours complet : créer, attribuer, terminer, payer, puis noter. La seule
  course de démonstration est déjà notée (409). Aucun commentaire piégé n'a donc été enregistré, et
  la XSS stockée ANO-K01 reste établie par T3 et par le test E2E, pas par ZAP.
- ZAP ne contrôle pas la clé de signature des jetons : ANO-K04 n'est visible que par le test T1.
- Les actions du chauffeur (`attribuer`, `arriver`, `demarrer`, `terminer`) et `annuler` ne sont pas
  dans les plans : il leur faut un jeton de chauffeur et une course dans le bon état.
