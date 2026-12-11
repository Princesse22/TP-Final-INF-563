------------------------------ MODULE BendSkin ------------------------------
(***************************************************************************)
(* Lot 9 (Andre, G03) : cycle de vie d'une course BendSkin Go et paiement, *)
(* avec plusieurs demandes de paiement concurrentes (CdC  2.5 et  2.7).  *)
(* Abstraction : ni montants ni positions, seulement ce dont les           *)
(* proprietes ont besoin.                                                  *)
(*                                                                         *)
(* Proprietes verifiees par TLC :                                          *)
(*   - JamaisDebiteeDeuxFois  (surete)   EF-PAI-03                         *)
(*   - AnnuleeNeDemarreJamais (surete)   EF-CYC-01                         *)
(*   - PaiementAboutit        (vivacite) EF-PAI-03 / EF-PAI-06             *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Requetes,    \* demandes de paiement concurrentes, ex. {r1, r2}
    Atomique,    \* TRUE  : controler TERMINEE et passer en PAIEMENT_EN_COURS en un seul pas (CdC)
                 \* FALSE : lecture puis ecriture en deux pas (conception fautive, pour comparaison)
    DefautG03    \* TRUE  : " demarrer " permis depuis ANNULEE, comme observe sur G03 (ANO-A06)

VARIABLES
    etat,        \* etat de la course (F5)
    pc,          \* pc[r] : avancement de la demande r
    debits,      \* nombre de debits acceptes par la passerelle pour cette course
    annulee      \* historique : la course a ete annulee au moins une fois

vars == <<etat, pc, debits, annulee>>

Etats == {"DEMANDEE", "ACCEPTEE", "ARRIVEE", "EN_COURS", "TERMINEE",
          "PAIEMENT_EN_COURS", "PAYEE", "ANNULEE"}
Pcs   == {"prete", "lue", "attente", "finie", "refusee"}

TypeOK ==
    /\ etat \in Etats
    /\ pc \in [Requetes -> Pcs]
    /\ debits \in Nat
    /\ annulee \in BOOLEAN

Init ==
    /\ etat = "DEMANDEE"
    /\ pc = [r \in Requetes |-> "prete"]
    /\ debits = 0
    /\ annulee = FALSE

(* ---------------- Cycle de vie (CdC  2.5) ---------------- *)
Passer(de, vers) ==
    /\ etat \in de
    /\ etat' = vers
    /\ UNCHANGED <<pc, debits, annulee>>

Attribuer == Passer({"DEMANDEE"}, "ACCEPTEE")
Arriver   == Passer({"ACCEPTEE"}, "ARRIVEE")
Demarrer  == Passer(IF DefautG03 THEN {"ARRIVEE", "ANNULEE"} ELSE {"ARRIVEE"}, "EN_COURS")
Terminer  == Passer({"EN_COURS"}, "TERMINEE")
Annuler   ==
    /\ etat \in {"DEMANDEE", "ACCEPTEE", "ARRIVEE"}
    /\ etat' = "ANNULEE"
    /\ annulee' = TRUE
    /\ UNCHANGED <<pc, debits>>

(* ---------------- Paiement (CdC  2.7, EF-PAI-03 a 06) ---------------- *)
\* Version atomique : la demande voit TERMINEE et pose PAIEMENT_EN_COURS dans le meme pas ;
\* sinon elle est refusee (409).
Demander(r) ==
    /\ Atomique
    /\ pc[r] = "prete"
    /\ IF etat = "TERMINEE"
          THEN /\ etat' = "PAIEMENT_EN_COURS"
               /\ pc' = [pc EXCEPT ![r] = "attente"]
          ELSE /\ pc' = [pc EXCEPT ![r] = "refusee"]
               /\ UNCHANGED etat
    /\ UNCHANGED <<debits, annulee>>

\* Version non atomique : lecture de l'etat...
Lire(r) ==
    /\ ~Atomique
    /\ pc[r] = "prete"
    /\ pc' = [pc EXCEPT ![r] = IF etat = "TERMINEE" THEN "lue" ELSE "refusee"]
    /\ UNCHANGED <<etat, debits, annulee>>

\* ... puis ecriture, dans un pas separe (une autre demande peut s'intercaler).
Ecrire(r) ==
    /\ ~Atomique
    /\ pc[r] = "lue"
    /\ etat' = "PAIEMENT_EN_COURS"
    /\ pc' = [pc EXCEPT ![r] = "attente"]
    /\ UNCHANGED <<debits, annulee>>

\* Reponse de la passerelle : ok (un debit, PAYEE) ; echec ou delai (aucun debit, retour TERMINEE).
RepondreOk(r) ==
    /\ pc[r] = "attente"
    /\ debits' = debits + 1
    /\ etat' = "PAYEE"
    /\ pc' = [pc EXCEPT ![r] = "finie"]
    /\ UNCHANGED annulee

RepondreEchecOuDelai(r) ==
    /\ pc[r] = "attente"
    /\ etat' = "TERMINEE"
    /\ pc' = [pc EXCEPT ![r] = "finie"]
    /\ UNCHANGED <<debits, annulee>>

Next ==
    \/ Attribuer \/ Arriver \/ Demarrer \/ Terminer \/ Annuler
    \/ \E r \in Requetes :
          Demander(r) \/ Lire(r) \/ Ecrire(r) \/ RepondreOk(r) \/ RepondreEchecOuDelai(r)

\* Equite faible : un pas possible finit par etre fait (la passerelle finit par repondre,
\* au plus tard par le delai maximal : EF-PAI-06).
Spec == Init /\ [][Next]_vars /\ WF_vars(Next)

(* ---------------- Proprietes ---------------- *)
\* Surete 1 : une course n'est jamais debitee deux fois.
JamaisDebiteeDeuxFois == debits <= 1

\* Surete 2 : une course annulee ne demarre jamais (une fois ANNULEE, elle le reste).
AnnuleeNeDemarreJamais == annulee => etat = "ANNULEE"

\* Vivacite : une course en paiement finit toujours payee ou de retour en TERMINEE
\* (jamais bloquee en PAIEMENT_EN_COURS).
PaiementAboutit == (etat = "PAIEMENT_EN_COURS") ~> (etat \in {"PAYEE", "TERMINEE"})
=============================================================================
