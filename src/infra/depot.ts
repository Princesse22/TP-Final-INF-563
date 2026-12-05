import type { Chauffeur, Course, EtatCourse, Ecriture, Utilisateur } from '@/domain/modeles';

/** Accès aux données. Deux implémentations : mémoire (tests, démo) et MongoDB. */
export interface Depot {
  /** Nombre de lectures effectuées (instrumentation pour les tests de performance). */
  lectures: number;

  ajouterUtilisateur(u: Utilisateur): Promise<void>;
  utilisateurParTelephone(tel: string): Promise<Utilisateur | null>;
  utilisateur(id: string): Promise<Utilisateur | null>;

  ajouterChauffeur(c: Chauffeur): Promise<void>;
  chauffeur(id: string): Promise<Chauffeur | null>;
  chauffeurs(): Promise<Chauffeur[]>;
  majChauffeur(id: string, champs: Partial<Chauffeur>): Promise<void>;

  ajouterCourse(c: Course): Promise<void>;
  course(id: string): Promise<Course | null>;
  courses(): Promise<Course[]>;
  majCourse(id: string, champs: Partial<Course>): Promise<void>;
  /** Changement d'état atomique : réussit seulement si l'état courant vaut `de`. */
  transitionCourse(id: string, de: EtatCourse, vers: EtatCourse, champs?: Partial<Course>): Promise<boolean>;

  ajouterEcritures(e: Ecriture[]): Promise<void>;
  ecritures(): Promise<Ecriture[]>;

  vider(): Promise<void>;
}
