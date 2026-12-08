#!/bin/sh
# Lot 7 — critère A3 d'ENF-PERF-03 (docs/lot7/etape0-conception.md, § 7).
# Auteur : Jovanny (G03).
#
# Usage : tests/perf/outils/critere-memoire.sh <relevé> <début de la charge, en secondes depuis 1970>
# - Les 5 premières minutes servent d'échauffement.
# - La médiane de VmRSS entre 25 et 30 min ne doit pas dépasser de plus de 10 % celle entre 5 et
#   10 min. La marge couvre les fluctuations du ramasse-miettes.
# Code de sortie : 0 mémoire stable ; 1 croissance de plus de 10 % ; 2 relevés insuffisants.
set -eu
RELEVE=$1
DEBUT=$2

# Valeurs de VmRSS relevées dans [a ; b[, en secondes depuis le début de la charge.
valeurs() {
  awk -F';' -v d="$DEBUT" -v a="$1" -v b="$2" \
    'NR > 1 && $2 != "" { t = $1 - d; if (t >= a && t < b) print $2 }' "$RELEVE" | sort -n
}
mediane() {
  awk '{ v[NR] = $1 } END { if (NR == 0) exit 1; if (NR % 2) print v[(NR + 1) / 2]; else print (v[NR / 2] + v[NR / 2 + 1]) / 2 }'
}

n1=$(valeurs 300 600 | wc -l | tr -d ' ')
n2=$(valeurs 1500 1800 | wc -l | tr -d ' ')
if [ "$n1" -eq 0 ] || [ "$n2" -eq 0 ]; then
  echo "relevés insuffisants : $n1 entre 5 et 10 min, $n2 entre 25 et 30 min" >&2
  exit 2
fi
m1=$(valeurs 300 600 | mediane)
m2=$(valeurs 1500 1800 | mediane)

echo "médiane de VmRSS entre 5 et 10 min : $m1 kB ($n1 relevés)"
echo "médiane de VmRSS entre 25 et 30 min : $m2 kB ($n2 relevés)"
if awk -v a="$m1" -v b="$m2" 'BEGIN { printf "rapport : %.3f (limite : 1,10)\n", b / a; exit !(b <= 1.10 * a) }'; then
  echo "ENF-PERF-03 : mémoire stable, critère A3 tenu"
else
  echo "ENF-PERF-03 : croissance de plus de 10 %, critère A3 non tenu"
  exit 1
fi
