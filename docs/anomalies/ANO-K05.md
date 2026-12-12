# ANO-K05 : le journal écrit le téléphone complet et le mot de passe en clair à chaque connexion

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-K05 : à chaque connexion, le journal applicatif écrit le numéro de téléphone complet et le mot de passe en clair |
| Exigence violée | ENF-CONF-01 (loi n° 2024/017 : « les journaux ne contiennent ni numéro de téléphone complet (format masqué +2376XXXXXX89), ni mot de passe, ni position GPS ») |
| Environnement | Version G03 du kit, `src/` identique au commit `4c20dcf`. Commit `f9d90c8` (10/12/2026) ; mode mémoire, `TZ=UTC` ; journal lu par la route de test du kit `GET /api/test/journal`, via `tests/helpers/api.ts` (depuis le 12/12 ; auparavant par `src/infra/journal`, même résultat) ; Vitest 3.2.7 sous Node 22.23.5 (Docker) ; résultat identique sous Vitest 4.1.12 le 12/12. |
| Préconditions | Application réinitialisée (`reinitialiser()` de `tests/helpers/api.ts`). |
| Étapes de reproduction | 1. Inscrire un passager avec un téléphone, un mot de passe et des coordonnées GPS uniques (témoins).<br>2. Le connecter (`POST /api/auth/connexion`).<br>3. Inscrire un chauffeur avec une position témoin.<br>4. Lire le journal. |
| Résultat attendu | Aucune ligne ne contient le téléphone complet, le mot de passe ni les coordonnées témoins. |
| Résultat obtenu | La ligne `connexion` contient le téléphone complet et le mot de passe en clair. Les coordonnées GPS sont absentes ; le téléphone est bien masqué à l'inscription d'un chauffeur. |
| Oracle et tolérance | Recherche des valeurs témoins, uniques à ce test (`+237699998877`, `MotDePasseTemoin-unique`, 4.123456, 9.765432), dans tout le journal : aucune occurrence. Tol = 0. |
| Test qui le démontre | `tests/securite/journal.test.ts` › `ANO-ENF-CONF-01 - aucun telephone, mot de passe ou GPS temoin` (Vitest, compté par la notation automatique) |
| Contrôle de faux positif | Copie corrigée (mot de passe retiré, téléphone masqué) : le test passe (`docs/lot8/etape7-faux-positifs.md`). |
| Sévérité / priorité | **Critique / Haute**. Les mots de passe de tous les utilisateurs qui se connectent finissent en clair dans le journal, qui part aussi sur la sortie standard (journaux du conteneur) : quiconque lit les journaux peut prendre n'importe quel compte. Infraction directe à la loi n° 2024/017 citée par le CdC. |
| Technique qui l'a révélé | Analyse STRIDE (flux de données personnelles vers le journal, menace M38), puis test automatisé avec valeurs témoins (T5). |
| Hypothèse de cause | `src/services/services.ts`, ligne 54 : `journaliser('connexion', { id, telephone, motDePasse })` (code lu, non modifié). |
| Auteur, statut | Jovanny (G03) ; ouverte |

Reproduire : `npx vitest run tests/securite/journal.test.ts`. Détail : `docs/lot8/etape4-tests-securite.md` (T5).
La conformité générale à la loi (conservation, base légale, droits des personnes) n'est pas évaluée :
le constat se limite aux journaux (`docs/lot8/etape7-faux-positifs.md`, § 3).
