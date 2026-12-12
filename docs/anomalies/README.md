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

## Défauts signalés à d'autres lots (rapport à rédiger par le lot concerné)

| Observation | Exigence | Lot |
|---|---|---|
| Le journal applicatif écrit le téléphone complet et le mot de passe en clair à chaque connexion | ENF-CONF-01 | 8 (Kevin) |
| Secret de signature des jetons écrit en dur (`'bendskin'`), variable `JWT_SECRET` ignorée | ENF-SEC-02 | 8 (Kevin) |

## Répartition par sévérité (André)

Critique : 5 (A04, A06, A07, A11, A12) · Majeure : 6 (A01, A02, A03, A05, A08, A09) · Mineure : 1 (A10).

## Rapport ajouté par le lot 5

Mineure : 1 (P01). Les essais de trace du lot 5 complètent le rapport ANO-A09 existant.
