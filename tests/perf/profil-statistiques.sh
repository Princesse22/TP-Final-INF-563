#!/bin/sh
# Lot 7 — S6 : profil du processeur du serveur pendant GET /api/admin/stats, avec 10 001 courses payées.
# Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-02, EF-ADM-03.
# Conception : docs/lot7/etape0-conception.md, § 5 (S6). Résultats : docs/lot7/etape5-profil.md.
#
# Diagnostic, sans oracle : il montre où passe le temps des statistiques, trop lentes (S3,
# ANO-ENF-PERF-02), qui lisent la base une fois par course payée (S4, ANO-EF-ADM-03).
# 1. conditions : serveur sur MongoDB, profileur de Node activé, 10 001 courses payées en base, et
#    aucun profil dans le conteneur (un profil présent viendrait d'un passage précédent) ;
# 2. 10 s de pause entre le démarrage, la connexion de l'administrateur, les appels et l'arrêt : le
#    profil couvre toute la vie du serveur, et ces périodes s'y séparent ainsi ;
# 3. 5 appels successifs à GET /api/admin/stats, chronométrés par curl ;
# 4. arrêt du serveur (docker stop, signal SIGTERM) : Next.js ferme le serveur, puis appelle
#    process.exit(0), et Node écrit alors le profil ;
# 5. copie du profil dans tests/perf/resultats/, puis résumé par outils/resumer-profil.mjs.
#
# Depuis la racine du dépôt, sur un serveur qui vient de démarrer :
#   MONGODB_URI=mongodb://mongo:27017 \
#   NODE_OPTIONS_PERF='--cpu-prof --cpu-prof-dir=/app/profils --cpu-prof-name=statistiques.cpuprofile' \
#     docker compose -f tests/perf/docker-compose.yml up -d mongo app
#   tests/perf/profil-statistiques.sh [étiquette, g03 par défaut]
# Code de sortie : 0 profil écrit ; 2 appel en échec ou profil absent ; 3 conditions non réunies.
set -eu
cd "$(dirname "$0")/../.."
E=${1:-g03}
R=tests/perf/resultats
APP=bendskin-lot7-app
MONGO=bendskin-lot7-mongo
BASE=http://127.0.0.1:3200
T0=2026-11-23T09:00:00.000Z
PROFIL=/app/profils/statistiques.cpuprofile

# Conditions : MongoDB, profileur réglé comme ci-dessus, 10 001 courses payées (A4).
uri=$(docker exec "$APP" sh -c 'echo "$MONGODB_URI"')
options_node=$(docker exec "$APP" sh -c 'echo "$NODE_OPTIONS"')
payees=$(docker exec "$MONGO" mongosh --quiet --eval \
  "db.getSiblingDB('bendskin').courses.countDocuments({ etat: 'PAYEE' })")
if [ -z "$uri" ] || [ "$payees" != 10001 ] \
  || ! printf '%s' "$options_node" | grep -q -e '--cpu-prof-dir=/app/profils' \
  || ! printf '%s' "$options_node" | grep -q -e '--cpu-prof-name=statistiques.cpuprofile'; then
  echo "conditions non réunies : MONGODB_URI=[$uri] NODE_OPTIONS=[$options_node] courses payées : $payees" >&2
  exit 3
fi
# Un conteneur redémarré, et non recréé, garde le profil du passage précédent : docker cp le copierait.
if docker exec "$APP" test -e "$PROFIL"; then
  echo "conditions non réunies : $PROFIL existe déjà ; recréer le conteneur (up -d --force-recreate app)" >&2
  exit 3
fi

echo "S6 ($E) — début le $(date '+%d/%m/%Y à %H:%M:%S') ; $payees courses payées en base"
sleep 10
reponse=$(curl -s -X POST "$BASE/api/auth/connexion" -H 'Content-Type: application/json' \
  -H "X-Test-Now: $T0" -d '{"telephone":"+237600000000","motDePasse":"admin-bendskin-2026"}')
jeton=$(printf '%s' "$reponse" | sed -n -E 's/.*"token":"([^"]+)".*/\1/p')
if [ -z "$jeton" ]; then echo "connexion de l'administrateur impossible : $reponse" >&2; exit 2; fi
echo "connexion de l'administrateur à $(date '+%H:%M:%S')"
sleep 10

echo "appels à GET /api/admin/stats (statut ; durée en s) :"
i=1
while [ "$i" -le 5 ]; do
  r=$(curl -s -o /dev/null -w '%{http_code} ; %{time_total}' "$BASE/api/admin/stats" \
    -H "Authorization: Bearer $jeton" -H "X-Test-Now: $T0")
  echo "  appel $i, fini à $(date '+%H:%M:%S') : $r"
  case "$r" in
    200*) ;;
    *) echo "appel $i en échec" >&2; exit 2 ;;
  esac
  i=$((i + 1))
done
sleep 10

echo "arrêt du serveur (docker stop) à $(date '+%H:%M:%S')"
docker stop "$APP" > /dev/null
echo "code de sortie du serveur : $(docker inspect -f '{{.State.ExitCode}}' "$APP") (0 : arrêt propre ; 137 : tué au bout de 10 s)"
if ! docker cp -q "$APP:$PROFIL" "$R/profil-statistiques-$E.cpuprofile"; then
  echo "profil absent : $PROFIL" >&2
  exit 2
fi
echo "profil : $R/profil-statistiques-$E.cpuprofile ($(du -k "$R/profil-statistiques-$E.cpuprofile" | cut -f1) ko)"

# Résumé écrit dans un fichier, puis affiché : un tube vers tee masquerait le code de sortie.
echo "--- résumé (outils/resumer-profil.mjs)"
docker run --rm --name bendskin-lot7-analyse -v "$PWD/$R:/resultats:ro" -v "$PWD/tests/perf/outils:/outils:ro" \
  bendskin-lot7-app:g03 node /outils/resumer-profil.mjs "/resultats/profil-statistiques-$E.cpuprofile" \
  > "$R/profil-statistiques-$E-resume.txt"
cat "$R/profil-statistiques-$E-resume.txt"
