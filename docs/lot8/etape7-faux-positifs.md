# Lot 8 — Étape 7 : faux positifs et bilan de conformité

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, § 4.1,
ENF-CONF-01, ENF-SEC-02, EF-NOT-03, ENF-PERF-04.

Fichiers :
- résultats T1 à T6 : `tests/securite/resultats/vitest-corrigee.txt` ;
- Semgrep sur le code corrigé : `tests/securite/resultats/semgrep-corrigee.txt` et `.json` ;
- copie corrigée hors du dépôt : `../copie-corrigee-g03`.

## 1. Corrections isolées dans la copie

La copie comportait déjà les corrections des lots 6 et 7. Pour le lot 8, elle reçoit deux
corrections fondées sur le cahier des charges, sans modification de `src/` dans G03 :

| Fichier | Correction |
|---|---|
| `src/infra/auth.ts` | signature HS256 à partir de `JWT_SECRET`, avec refus explicite d'une valeur absente ou de moins de 32 caractères |
| `src/services/services.ts` | retrait du mot de passe du journal ; téléphone masqué à la connexion |

## 2. Résultats

- T1 à T6 : **10 tests réussis sur 10** dans la copie.
- Les trois anomalies `ANO-ENF-SEC-02`, `ANO-ENF-SEC-03 / ANO-EF-NOT-03` et
  `ANO-ENF-CONF-01` passent après les corrections correspondantes.
- T2, T4 et T6 restent réussis.
- Le contrôle TypeScript passe sur la copie.
- Semgrep sur les fichiers source (hors `.next`, dépendances et rapports) : 0 résultat.

Il n'y a pas de faux positif observé pour les tests T1 à T6 dans cette copie. Ce résultat valide les
tests face aux deux corrections du lot 8 ; il ne constitue pas un audit exhaustif de toutes les
versions possibles du système.

## 3. Loi n°2024/017 : portée du constat

Le contrôle automatisé confirme ENF-CONF-01 sur les journaux : le téléphone complet, le mot de
passe et les coordonnées témoins ne sont pas présents après correction. Les contrôles d'accès
existants du lot 4 sont réutilisés ; le lot 8 ne les rejoue pas route par route.

Ce travail ne permet pas de certifier la conformité générale à la loi : conservation, base légale,
information des personnes et exercice de leurs droits ne sont pas évalués par les exigences ni par
les tests exécutés ici. Le constat est limité aux journaux et contrôles d'accès mentionnés dans le
cahier des charges (choix A7 de l'étape 0).

## 4. État de clôture

Les étapes 0 à 7 sont documentées et leurs tests passent comme prévu. L'étape 6 est terminée le
12/12/2026 : ZAP actif, sans jeton puis avec jetons, ne remonte aucune injection ni XSS ; ses
alertes sont des observations (étape 6, § 3).
