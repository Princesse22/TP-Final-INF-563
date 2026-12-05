import type { Point } from './geo';

export type Role = 'passager' | 'chauffeur' | 'admin';

export interface Utilisateur {
  id: string;
  role: Role;
  nom: string;
  telephone: string;
  hashMotDePasse: string;
}

export interface Chauffeur {
  id: string; // identique à l'id utilisateur
  nom: string;
  telephone: string;
  permis: string;
  plaque: string;
  dateNaissance: string;
  anneeMoto: number;
  position: Point;
  disponible: boolean;
  suspendu: boolean;
  avertissements: number;
  nbCourses: number;
  notes: number[];
  revenusNets: number;
}

export type EtatCourse =
  | 'DEMANDEE' | 'ACCEPTEE' | 'ARRIVEE' | 'EN_COURS' | 'TERMINEE' | 'PAIEMENT_EN_COURS' | 'PAYEE' | 'ANNULEE';

export interface Course {
  id: string;
  passagerId: string;
  passagerNom: string;
  chauffeurId: string | null;
  chauffeurNom: string | null;
  depart: Point;
  arrivee: Point;
  etat: EtatCourse;
  creeeLe: string;
  accepteeLe: string | null;
  demarreeLe: string | null;
  termineeLe: string | null;
  distanceM: number | null;
  attenteSec: number | null;
  montant: number | null;
  commission: number | null;
  fraisAnnulation: number | null;
  annuleePar: 'passager' | 'chauffeur' | null;
  dernierPaiement: 'OK' | 'ECHEC' | 'DELAI' | null;
  operateur: 'ORANGE' | 'MTN' | null;
  note: number | null;
  commentaire: string | null;
}

export interface Ecriture {
  id: string;
  courseId: string;
  type: 'DEBIT_PASSAGER' | 'CREDIT_CHAUFFEUR' | 'COMMISSION';
  montant: number;
  le: string;
}
