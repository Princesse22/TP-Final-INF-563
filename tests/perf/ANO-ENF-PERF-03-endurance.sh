#!/bin/sh
# Lot 7 — S5 : ENF-PERF-03, endurance de 30 min et mémoire du serveur.
# Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-03, § 1.2.
# Conception : docs/lot7/etape0-conception.md, § 5 (S5) et § 7 (A2, A3).
# Étiquette ANO- posée après l'échec observé le 08/12 : docs/lot7/etape4-endurance.md.
#
# Déroulement :
# 1. relevé de VmRSS toutes les 10 s (outils/releve-memoire.sh) ;
# 2. charge : ANO-ENF-PERF-03-endurance.k6.js, 200 estimations par seconde pendant 30 min ;
# 3. si INSTANTANES désigne un dossier : instantanés de la mémoire à 1 min et juste après la charge
#    (signal SIGUSR2, option de Node --heapsnapshot-signal), copiés dans ce dossier, hors du dépôt car
#    trop lourds. Le serveur fait un ramasse-miettes complet avant d'écrire chacun d'eux. Ils se
#    comparent dans DevTools ou par outils/comparer-instantanes.mjs ;
# 4. critère A3 (outils/critere-memoire.sh), dont le code de sortie est celui du script.
#
# L'application tourne en mémoire, sur un serveur qui vient de démarrer :
#   MONGODB_URI= docker compose -f tests/perf/docker-compose.yml up -d app
#   tests/perf/ANO-ENF-PERF-03-endurance.sh [étiquette, g03 par défaut]
# Avec les instantanés :
#   MONGODB_URI= NODE_OPTIONS_PERF=--heapsnapshot-signal=SIGUSR2 \
#     docker compose -f tests/perf/docker-compose.yml up -d app
#   INSTANTANES=<dossier hors du dépôt> tests/perf/ANO-ENF-PERF-03-endurance.sh [étiquette]
# Un instantané pris pendant la charge n'est pas neutre : ensuite, V8 suit chaque objet déplacé par
# le ramasse-miettes, jusqu'à l'arrêt du serveur.
# Code de sortie : 0 mémoire stable ; 1 croissance ; 2 relevés insuffisants ; 3 conditions non réunies.
set -eu
cd "$(dirname "$0")/../.."
E=${1:-g03}
N=ANO-ENF-PERF-03-endurance
F=tests/perf/docker-compose.yml
R=tests/perf/resultats
APP=bendskin-lot7-app
INSTANTANES=${INSTANTANES:-}

# Conditions : données en mémoire ; pour les instantanés, signal activé et aucun instantané déjà écrit.
uri=$(docker exec "$APP" sh -c 'echo "$MONGODB_URI"')
if [ -n "$uri" ]; then
  echo "conditions non réunies : MONGODB_URI=[$uri], données en mémoire attendues" >&2
  exit 3
fi
if [ -n "$INSTANTANES" ]; then
  options_node=$(docker exec "$APP" sh -c 'echo "$NODE_OPTIONS"')
  deja=$(docker exec "$APP" sh -c 'ls /app/*.heapsnapshot 2>/dev/null | wc -l' | tr -d ' ')
  if ! printf '%s' "$options_node" | grep -q -e '--heapsnapshot-signal=SIGUSR2' || [ "$deja" != 0 ]; then
    echo "conditions non réunies : NODE_OPTIONS=[$options_node] instantanés déjà écrits : $deja" >&2
    exit 3
  fi
  mkdir -p "$INSTANTANES"
fi

# Nombre, puis taille totale en octets, des instantanés écrits dans le conteneur.
nombre_instantanes() {
  docker exec "$APP" sh -c 'ls /app/*.heapsnapshot 2>/dev/null | wc -l' | tr -d ' '
}
taille_instantanes() {
  docker exec "$APP" sh -c 'for f in /app/*.heapsnapshot; do [ -e "$f" ] && stat -c %s "$f"; done; true' \
    | awk '{ s += $1 } END { print s + 0 }'
}

# Instantané. Le serveur crée le fichier, puis le remplit sur son fil principal, sans répondre
# entre-temps : le second, après 30 min, a demandé plus de 10 min. On attend que le fichier
# apparaisse (60 s au plus), puis que le serveur réponde de nouveau, sans limite de durée, puis que
# la taille ne bouge plus. La requête témoin, sans jeton, reçoit 401 et ne touche pas au cache.
instantane() {
  n=$(nombre_instantanes)
  taille0=$(taille_instantanes)
  docker kill -s SIGUSR2 "$APP" > /dev/null
  j=0
  while [ "$(nombre_instantanes)" -le "$n" ] && [ "$j" -lt 60 ]; do
    sleep 1
    j=$((j + 1))
  done
  if [ "$(nombre_instantanes)" -le "$n" ]; then
    echo "instantané « $1 » : aucun fichier 60 s après le signal" >&2
    return 0
  fi
  commence=$(date '+%H:%M:%S')
  until curl -s -o /dev/null -m 10 http://127.0.0.1:3200/api/admin/stats; do
    sleep 5
  done
  avant=-1
  maintenant=$(taille_instantanes)
  j=0
  while { [ "$maintenant" != "$avant" ] || [ "$maintenant" -le "$taille0" ]; } && [ "$j" -lt 20 ]; do
    avant=$maintenant
    sleep 3
    maintenant=$(taille_instantanes)
    j=$((j + 1))
  done
  if [ "$maintenant" -le "$taille0" ]; then
    echo "instantané « $1 » : fichier vide alors que le serveur répond de nouveau" >&2
  else
    echo "instantané « $1 » commencé à $commence, écrit à $(date '+%H:%M:%S')"
  fi
}

echo "S5 ($E) — début le $(date '+%d/%m/%Y à %H:%M:%S')"
tests/perf/outils/releve-memoire.sh "$R/$N-$E-memoire.csv" 10 &
RELEVE=$!
debut=$(date +%s)
PREMIER=
if [ -n "$INSTANTANES" ]; then
  ( sleep 60; instantane "1 min" ) &
  PREMIER=$!
fi
k6=0
docker compose -f "$F" run --rm k6 run --quiet --summary-export="resultats/$N-$E.json" "$N.k6.js" \
  > "$R/$N-$E.txt" 2>&1 || k6=$?
echo "fin de la charge à $(date '+%H:%M:%S') ; code de sortie de k6 : $k6"
if [ -n "$INSTANTANES" ]; then
  wait "$PREMIER" || echo "instantané « 1 min » : échec" >&2
  instantane "après la charge"
fi
sleep 20
kill "$RELEVE" 2>/dev/null || true
wait "$RELEVE" 2>/dev/null || true

# Les clés du cache sont des chaînes concaténées : un instantané n'en garde pas le texte, on ne peut
# donc pas les y chercher. outils/comparer-instantanes.mjs compte les entrées de la Map du cache.
if [ -n "$INSTANTANES" ]; then
  echo "--- instantanés"
  i=0
  for f in $(docker exec "$APP" sh -c 'ls /app/*.heapsnapshot' | sort); do
    i=$((i + 1))
    docker cp -q "$APP:$f" "$INSTANTANES/$N-$E-$i.heapsnapshot" || echo "copie de $f impossible" >&2
    echo "$N-$E-$i.heapsnapshot : $(du -m "$INSTANTANES/$N-$E-$i.heapsnapshot" | cut -f1) Mo"
  done
fi

echo "--- critère A3"
tests/perf/outils/critere-memoire.sh "$R/$N-$E-memoire.csv" "$debut"
