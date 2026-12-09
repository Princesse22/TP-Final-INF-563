# Lot 9 — Étape 10 : vérification formelle (TLA+, TLC)

Auteur : André (G03). Énoncé, lot 9 : modéliser le cycle de vie d'une course et son paiement avec au
moins deux demandes de paiement concurrentes ; vérifier qu'une course n'est jamais débitée deux fois,
qu'une course annulée ne démarre jamais, et une propriété de vivacité ; lancer TLC ; transformer toute
trace de violation en test automatisé.

Fichiers :
- `formel/BendSkin.tla` — le modèle ;
- `formel/BendSkin.cfg`, `BendSkin_G03.cfg`, `BendSkin_NonAtomique.cfg` — trois configurations ;
- `formel/sorties/*.txt` — sorties de TLC ;
- `tests/api/tla-traces.api.test.ts` — les traces transformées en tests (4 tests, 4 `ANO-`).

## 1. Le modèle

Abstraction (cours, séance 11) : seulement ce dont les propriétés ont besoin.

| Variable | Rôle |
|---|---|
| `etat` | état de la course (8 valeurs, F5) |
| `pc[r]` | avancement de chaque demande de paiement r ∈ {r1, r2} : prete, lue, attente, finie, refusee |
| `debits` | nombre de débits acceptés par la passerelle |
| `annulee` | variable d'historique : vrai dès la première annulation |

Actions : Attribuer, Arriver, Demarrer, Terminer, Annuler (cycle de vie) ; Demander (version
atomique) ou Lire puis Ecrire (version non atomique) ; RepondreOk (un débit, PAYEE) ;
RepondreEchecOuDelai (aucun débit, retour TERMINEE).
Équité faible sur `Next` : un pas possible finit par être fait (la passerelle répond au plus tard au
délai maximal, EF-PAI-06).

| Propriété | Type | Formule |
|---|---|---|
| JamaisDebiteeDeuxFois | sûreté (invariant) | `debits <= 1` |
| AnnuleeNeDemarreJamais | sûreté (invariant) | `annulee => etat = "ANNULEE"` |
| PaiementAboutit | vivacité | `(etat = "PAIEMENT_EN_COURS") ~> (etat \in {"PAYEE", "TERMINEE"})` |

`CHECK_DEADLOCK FALSE` : les états finaux (PAYEE, ANNULEE, demandes traitées) n'ont plus d'action ;
ce ne sont pas des interblocages.

## 2. Les trois configurations et leurs résultats

| Configuration | Réglage | États atteignables | Résultat de TLC (09/12, TLC2 2026.12.06) |
|---|---|---|---|
| `BendSkin.cfg` | cahier des charges (`Atomique = TRUE`, `DefautG03 = FALSE`) | 40 | **No error has been found** : 71 états générés, 40 distincts, profondeur 9 ; propriété temporelle vérifiée sur tout l'espace |
| `BendSkin_G03.cfg` | `DefautG03 = TRUE` : « démarrer » permis depuis ANNULEE, comme observé (ANO-A06) | 64 | **Invariant AnnuleeNeDemarreJamais is violated**, trace de 3 états |
| `BendSkin_NonAtomique.cfg` | `Atomique = FALSE` : lecture puis écriture séparées | 60 | **Invariant JamaisDebiteeDeuxFois is violated**, trace de 11 états |

Les nombres d'états et les traces avaient d'abord été prévus par une exploration exhaustive
indépendante (programme hors dépôt, même sémantique) : TLC les confirme exactement. Sur les deux
configurations en violation, TLC affiche 9 et 59 états distincts parce qu'il s'arrête à la première
violation trouvée (exploration en largeur, donc trace la plus courte) ; l'exploration indépendante
parcourait tout le graphe (64 et 60).
Sorties complètes : `formel/sorties/BendSkin.txt`, `BendSkin_G03.txt`, `BendSkin_NonAtomique.txt`.
Les fichiers `BendSkin_TTrace_*.tla` générés par TLC ne sont pas versionnés (traces déjà dans les sorties).

Trace 1 (BendSkin_G03) : Init (DEMANDEE) → Annuler (ANNULEE) → Demarrer (EN_COURS).

Trace 2 (BendSkin_NonAtomique) : Init → Attribuer → Arriver → Demarrer → Terminer (TERMINEE) →
Lire(r1) → Lire(r2) (les deux voient TERMINEE) → Ecrire(r1) → RepondreOk(r1) (debits = 1, PAYEE) →
Ecrire(r2) → RepondreOk(r2) (debits = 2).

## 3. Traces transformées en tests

| Test | Trace | Attendu (CdC) | G03 |
|---|---|---|---|
| `ANO-EF-CYC-01 trace exacte sur la règle` | 1, sur `transitionAutorisee` | « démarrer » refusé en ANNULEE | permis — **ANO-A06** |
| `ANO-EF-CYC-01 trace rejouée sur l'API` | 1, depuis ACCEPTEE (chauffeur assigné, pas d'ambiguïté 403 / 409) | 409, états ACCEPTEE → ANNULEE → ANNULEE | 200, → EN_COURS — **ANO-A06** |
| `ANO-EF-PAI-03 deux paiements simultanés (passerelle immédiate)` | 2 : deux demandes lancées avant toute réponse | un 200, un 409, 1 débit, PAYEE | **deux 200, 2 débits** — **ANO-A12** |
| `ANO-EF-PAI-03 deux paiements simultanés (passerelle lente)` | 2, passerelle à 50 ms | idem | **deux 200, 2 débits** — **ANO-A12** |

Contrôle anti-faux-positif : les deux mêmes appels **sérialisés** (atomicité respectée) donnent bien
200 puis 409 et un seul débit sur G03. Le défaut tient donc à la non-atomicité, comme dans le modèle.
Résultats stables sur 3 exécutions.

## 4. Ce que le formel apporte ici

- Le modèle conforme prouve, pour toutes les exécutions à deux demandes, que la règle du CdC
  (contrôle et passage en PAIEMENT_EN_COURS en un seul pas) suffit à empêcher le double débit.
- La variante non atomique fournit le scénario exact (Lire, Lire, Ecrire, Ecrire) qu'aucun test
  séquentiel n'avait trouvé : le test « PAIEMENT_EN_COURS × payer » du lot 4 passait, parce qu'il
  envoyait la seconde demande après que la première avait déjà changé l'état.
- Limites : abstraction (un seul passager, une seule course, deux demandes) ; le modèle ne vérifie
  pas le code, il fournit des scénarios que les tests rejouent sur le code.

## 5. Lancer TLC (Windows, PowerShell)

```powershell
$jar = (Get-ChildItem "$HOME\.vscode\extensions" -Recurse -Filter tla2tools.jar | Select-Object -First 1).FullName
cd formel
New-Item -ItemType Directory -Force sorties | Out-Null
foreach ($c in "BendSkin", "BendSkin_G03", "BendSkin_NonAtomique") {
  java -XX:+UseParallelGC -cp $jar tlc2.TLC -metadir "$env:TEMP\tlc-$c" -config "$c.cfg" BendSkin.tla 2>&1 |
    Tee-Object -FilePath "sorties\$c.txt"
}
cd ..
```
