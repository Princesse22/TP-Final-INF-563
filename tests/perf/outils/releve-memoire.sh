#!/bin/sh
# Lot 7 — relevé de la mémoire résidente (VmRSS) du serveur, lue dans son conteneur (étape 1).
# Auteur : Jovanny (G03). Conception : docs/lot7/etape0-conception.md, § 5 (S5).
#
# Usage : tests/perf/outils/releve-memoire.sh <fichier> [intervalle en secondes, 10 par défaut]
# Une ligne par relevé : instant (secondes depuis 1970) ; VmRSS en kB, vide si la lecture échoue.
# Le processus 1 du conteneur est le serveur (node server.js). Le relevé tourne jusqu'à ce qu'on
# l'arrête.
set -eu
FICHIER=$1
INTERVALLE=${2:-10}
CONTENEUR=${CONTENEUR:-bendskin-lot7-app}

echo "secondes;vmrss_kB" > "$FICHIER"
while :; do
  kb=$(docker exec "$CONTENEUR" grep VmRSS /proc/1/status 2>/dev/null | awk '{ print $2 }') || kb=
  echo "$(date +%s);$kb" >> "$FICHIER"
  sleep "$INTERVALLE"
done
