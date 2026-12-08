#!/bin/sh
# Lot 7 — S4 : ANO-EF-ADM-03, lectures en base pour un appel aux statistiques.
# Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, EF-ADM-03.
# Conception : docs/lot7/etape0-conception.md, § 5 (S4) et § 7 (A5).
#
# EF-ADM-03 : « Le calcul des statistiques effectue un nombre de lectures en base indépendant du
# nombre de courses. »
# - Les compteurs de MongoDB par collection (commande d'administration top) sont relevés avant et
#   après un seul GET /api/admin/stats, sans autre trafic : la mesure se fait du côté de la base,
#   sans toucher au code de l'application.
# - Une lecture (A5) : une requête de lecture, find ou commande (aggregate, count…). La suite d'un
#   même curseur (getMore) appartient à la même lecture : elle est affichée, pas comptée.
# - Oracle : le même nombre de lectures avec 1 et avec 10 001 courses payées (Tol = 0).
#
# Étiquette ANO- posée après l'échec observé sur G03 le 08/12/2026 : 2 lectures avec 1 course payée,
# 10 002 avec 10 001. La comparaison doit rester en échec sur G03 (docs/lot7/etape3-statistiques.md).
#
# L'application tourne sur MongoDB (docs/lot7/etape1-outillage.md), sans autre client :
#   MONGODB_URI=mongodb://mongo:27017 docker compose -f tests/perf/docker-compose.yml up -d mongo app
#   tests/perf/ANO-EF-ADM-03-lectures-statistiques.sh      # mesure
#   tests/perf/ANO-EF-ADM-03-lectures-statistiques.sh 2    # mesure, puis comparaison à 2 lectures
# Code de sortie : 0 mesure faite (égale à la référence, s'il y en a une) ; 1 différente de la
# référence ; 2 mesure impossible.
set -eu

BASE=${BASE:-http://127.0.0.1:3200}
T0=2026-11-23T09:00:00.000Z
MONGO=bendskin-lot7-mongo
REFERENCE=${1:-}

# Compteurs de top pour les collections de la base bendskin, dans la variable c.
COMPTEURS='const t = db.adminCommand({ top: 1 }).totals; const c = {};
for (const ns of Object.keys(t)) {
  if (!ns.startsWith("bendskin.")) continue;
  const x = t[ns];
  c[ns.slice(9)] = { find: x.queries.count, getMore: x.getmore.count, commandes: x.commands.count,
    ecritures: x.insert.count + x.update.count + x.remove.count };
}'

reponse=$(curl -s -X POST "$BASE/api/auth/connexion" -H 'Content-Type: application/json' \
  -H "X-Test-Now: $T0" -d '{"telephone":"+237600000000","motDePasse":"admin-bendskin-2026"}')
jeton=$(printf '%s' "$reponse" | sed -n -E 's/.*"token":"([^"]+)".*/\1/p')
if [ -z "$jeton" ]; then echo "connexion de l'administrateur impossible : $reponse" >&2; exit 2; fi

avant=$(docker exec "$MONGO" mongosh --quiet --eval "$COMPTEURS print(JSON.stringify(c));")
statut=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/admin/stats" \
  -H "Authorization: Bearer $jeton" -H "X-Test-Now: $T0")
if [ "$statut" != 200 ]; then echo "GET /api/admin/stats : statut $statut" >&2; exit 2; fi

# Écarts des compteurs d'abord. Le nombre de courses payées vient ensuite : countDocuments est
# lui-même une commande, il ne doit pas entrer dans la mesure.
mesure=$(docker exec "$MONGO" mongosh --quiet --eval "const avant = $avant; $COMPTEURS
const lignes = [];
let lectures = 0;
for (const n of Object.keys(c).sort()) {
  const a = avant[n] || { find: 0, getMore: 0, commandes: 0, ecritures: 0 };
  const d = { find: c[n].find - a.find, getMore: c[n].getMore - a.getMore,
    commandes: c[n].commandes - a.commandes, ecritures: c[n].ecritures - a.ecritures };
  if (d.find + d.getMore + d.commandes + d.ecritures > 0) {
    lignes.push('  ' + n + ' : find ' + d.find + ', getMore ' + d.getMore + ', commandes '
      + d.commandes + ', écritures ' + d.ecritures);
  }
  lectures += d.find + d.commandes;
}
print('courses payées en base : ' + db.getSiblingDB('bendskin').courses.countDocuments({ etat: 'PAYEE' }));
lignes.forEach(l => print(l));
print('lectures : ' + lectures);")

echo "ANO-EF-ADM-03 (S4) — un appel à GET /api/admin/stats (statut $statut), le $(date '+%d/%m/%Y à %H:%M:%S')"
printf '%s\n' "$mesure"
lectures=$(printf '%s\n' "$mesure" | sed -n 's/^lectures : //p')
[ -n "$REFERENCE" ] || exit 0
if [ "$lectures" = "$REFERENCE" ]; then
  echo "référence : $REFERENCE lectures — identique : EF-ADM-03 tenue"
else
  echo "référence : $REFERENCE lectures — différent : EF-ADM-03 n'est pas tenue"
  exit 1
fi
