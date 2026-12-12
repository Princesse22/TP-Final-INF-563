# Rapports d'anomalie — G03

Un rapport par défaut (modèle : annexe A de l'énoncé). Numérotation par auteur pour éviter les
collisions entre branches : **ANO-A…** (André), **ANO-P…** (Princesse), **ANO-K…** (Kevin).
Les tests qui démontrent un défaut portent le préfixe `ANO-` suivi de l'exigence
(ex. `ANO-EF-TAR-04`) ; `npm run test:ano` les exécute.

Échelle (cours) : sévérité = impact technique (Critique, Majeure, Mineure) ; priorité = urgence
métier (Haute, Moyenne, Basse).

| Rapport | Exigence | Titre | Sévérité / priorité | Auteur |
|---|---|---|---|---|
| [ANO-A01](ANO-A01.md) | EF-CHF-01 | les noms contenant des lettres accentuées sont refusés à l'inscription | Majeure / Haute | André |
| [ANO-A02](ANO-A02.md) | EF-CHF-02 | un numéro de téléphone à 8 chiffres après +237 est accepté | Majeure / Moyenne | André |
| [ANO-A03](ANO-A03.md) | EF-CHF-06 | l'âge minimal de 21 ans est calculé sur l'année seule | Majeure / Haute | André |
| [ANO-A04](ANO-A04.md) | EF-TAR-04 | les minutes d'attente sont comptées en secondes (surfacturation) | Critique / Haute | André |
| [ANO-A05](ANO-A05.md) | EF-TAR-06, ENF-HOR-01 | la majoration de nuit suit l'heure du serveur et non celle de Douala | Majeure / Haute | André |
| [ANO-A06](ANO-A06.md) | EF-CYC-01 | une course annulée peut être démarrée | Critique / Haute | André |
| [ANO-A07](ANO-A07.md) | EF-CYC-02, ENF-SEC-01 | n'importe quel utilisateur connecté peut lire la course d'un autre | Critique / Haute | André |
| [ANO-A08](ANO-A08.md) | F6, règle R4 | annulation par le passager en ARRIVEE : frais de 300 FCFA non appliqués | Majeure / Moyenne | André |
| [ANO-A09](ANO-A09.md) | EF-PAI-01 | la distance facturée est tronquée segment par segment | Majeure / Moyenne | André |
| [ANO-A10](ANO-A10.md) | EF-PAI-05 | la commission de 15 % est tronquée au lieu d'être arrondie | Mineure / Moyenne | André |
| [ANO-A11](ANO-A11.md) | EF-AUT-04 | le jeton d'authentification n'expire jamais | Critique / Haute | André |
| [ANO-A12](ANO-A12.md) | EF-PAI-03 | deux paiements simultanés débitent deux fois la même course | Critique / Haute | André |
| [ANO-P01](ANO-P01.md) | EF-TAR-01 | la distance d'un point à lui-même n'est pas toujours nulle | Mineure / Moyenne | Princesse |
| [ANO-K01](ANO-K01.md) | EF-NOT-03, ENF-SEC-03 | un commentaire d'avis est interprété comme du HTML sur la page publique du chauffeur (XSS stockée) | Critique / Haute | Kevin |
| [ANO-K02](ANO-K02.md) | EF-ADM-03, ENF-PERF-02 | les statistiques lisent un chauffeur par course payée et dépassent 500 ms avec 10 000 courses | Majeure / Moyenne | Kevin |
| [ANO-K03](ANO-K03.md) | ENF-PERF-03, § 1.2 | le cache des estimations n'est pas borné, la mémoire du serveur croît sans fin | Critique / Haute | Kevin |
| [ANO-K04](ANO-K04.md) | ENF-SEC-02, § 1.2 | le secret des jetons est écrit dans le code (`'bendskin'`), `JWT_SECRET` est ignoré | Critique / Haute | Kevin |
| [ANO-K05](ANO-K05.md) | ENF-CONF-01 | le journal écrit le téléphone complet et le mot de passe en clair à chaque connexion | Critique / Haute | Kevin |
| [ANO-K06](ANO-K06.md) | ENF-SEC-04 | dépendances livrées avec des vulnérabilités critique (`mongodb`) et élevée (`postcss`) | Majeure / Moyenne | Kevin |

## Défauts signalés à d'autres lots

Les deux défauts signalés au lot 8 (ENF-CONF-01, ENF-SEC-02) ont désormais leurs rapports :
ANO-K05 et ANO-K04.

## Répartition par sévérité (André)

Critique : 5 (A04, A06, A07, A11, A12) · Majeure : 6 (A01, A02, A03, A05, A08, A09) · Mineure : 1 (A10).

## Rapport ajouté par le lot 5

Mineure : 1 (P01). Les essais de trace du lot 5 complètent le rapport ANO-A09 existant.

## Rapports des lots 6, 7 et 8 (Kevin)

Critique : 4 (K01, K03, K04, K05) · Majeure : 2 (K02, K06).
- Un rapport par défaut : K01 couvre EF-NOT-03 et ENF-SEC-03 (même cause, le commentaire inséré
  en HTML) ; K02 couvre EF-ADM-03 et ENF-PERF-02 (même cause, mesurée par le profil du lot 7).
- Comptés par la notation automatique (Vitest) : K01, K04, K05. K02 et K03 sont démontrés par k6
  et des scripts de mesure (`tests/perf/`), K06 par les outils d'analyse des dépendances.
- Les parcours e2e du lot 6 démontrent aussi ANO-A07 (P2c), ANO-A09 (P2d) et ANO-A10 (P5c).
