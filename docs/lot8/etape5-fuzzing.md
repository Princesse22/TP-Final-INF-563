# Lot 8 — Étape 5 : T6, fuzzing des validations

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-04, EF-CHF-09,
EF-AUT-01, EF-TAR-08, EF-PAI-03, EF-NOT-01.

Fichiers :
- `tests/securite/fuzzing.test.ts` — fuzzing déterministe des validations et des routes ;
- sortie : `tests/securite/resultats/vitest-g03.txt`.

## 1. Méthode

- Générateur pseudo-aléatoire à graine fixe `5632026`.
- 120 entrées, dont des chaînes jusqu'à 100 000 caractères, des chaînes longues presque valides,
  des caractères Unicode et des caractères de syntaxe.
- Validations mesurées : `nomValide`, `telephoneValide`, `plaqueValide`, `permisValide`,
  `motDePasseValide`, `pointValide`, `validerPassager` et `validerChauffeur`.
- Chaque fonction est appelée une fois pour chauffer, puis trois fois sur la même entrée. Le test
  échoue si les trois mesures successives atteignent 50 ms, conformément au choix A4 de l'étape 0.
- Les exceptions éventuelles sont consignées comme observations ; elles ne sont pas transformées
  en valeurs de retour.

## 2. Routes

Les corps invalides sont envoyés par `tests/helpers/api.ts` :

- inscriptions passager et chauffeur : 400 ; l'inscription passager fournit `erreur` et `erreurs` ;
- estimation et création d'une course avec des coordonnées invalides : 400 ;
- après création d'une course de démonstration, fin avec une trace invalide : 400 ;
- paiement avec un opérateur objet et notation avec une note hors limites : 400.

Le parcours valide intermédiaire amène la course aux états nécessaires avant de tester les entrées
invalide de fin, paiement et notation. Cela évite de confondre une validation d'entrée avec une
erreur de transition.

## 3. Résultats sur G03

- T6 réussit ; aucune exception observée.
- Durée maximale mesurée : 1,544 ms, très inférieure au seuil de 50 ms.
- Les routes invalides testées répondent avec le statut attendu.
- Le test est reproductible avec la même graine et passe dans la suite Vitest.

Ces résultats ne remplacent pas la campagne dynamique ZAP de l'étape 6 ni le contrôle des faux
positifs sur la copie corrigée à l'étape 7.
