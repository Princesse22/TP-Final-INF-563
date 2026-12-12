import { AGE_MAX_MOTO_ANS, AGE_MIN_CHAUFFEUR } from './constantes';
import { pointValide } from './geo';
import { ageRevolu, enDouala, parseDateIso } from './temps';

export type Erreurs = Record<string, string>;

const RE_NOM = /^[A-Za-z][A-Za-z '\-]{1,49}$/;
const RE_TELEPHONE = /^\+237[62]\d{7,8}$/;
const RE_PERMIS = /^[A-Z]{2}\d{7}$/;

export function nomValide(nom: unknown): boolean {
  return typeof nom === 'string' && RE_NOM.test(nom);
}

export function telephoneValide(tel: unknown): boolean {
  return typeof tel === 'string' && RE_TELEPHONE.test(tel);
}

export function plaqueValide(plaque: unknown): boolean {
  if (typeof plaque !== 'string') return false;
  if (plaque.length > 12) return false;
  return /^[A-Z]{2} \d{3,4} [A-Z]{2}$/.test(plaque);
}

export function permisValide(permis: unknown): boolean {
  return typeof permis === 'string' && RE_PERMIS.test(permis);
}

export function motDePasseValide(mdp: unknown): boolean {
  return typeof mdp === 'string' && mdp.length >= 8;
}

export interface DemandeInscriptionChauffeur {
  nom: string;
  telephone: string;
  motDePasse: string;
  permis: string;
  plaque: string;
  dateNaissance: string;
  anneeMoto: number;
  position: { lat: number; lon: number };
}

/** Valide une inscription chauffeur et renvoie toutes les erreurs (objet vide si valide). */
export function validerChauffeur(d: Partial<DemandeInscriptionChauffeur>, maintenant: Date): Erreurs {
  const e: Erreurs = {};
  if (!nomValide(d.nom)) e.nom = 'nom invalide';
  if (!telephoneValide(d.telephone)) e.telephone = 'téléphone invalide (+237 puis 9 chiffres commençant par 6 ou 2)';
  if (!motDePasseValide(d.motDePasse)) e.motDePasse = 'au moins 8 caractères';
  if (!permisValide(d.permis)) e.permis = 'permis invalide (2 lettres + 7 chiffres)';
  if (!plaqueValide(d.plaque)) e.plaque = 'plaque invalide (ex. LT 123 AB)';
  const naissance = parseDateIso(d.dateNaissance);
  if (!naissance) e.dateNaissance = 'date invalide (AAAA-MM-JJ)';
  else if (ageRevolu(naissance, maintenant) < AGE_MIN_CHAUFFEUR) e.dateNaissance = 'âge minimum : 21 ans';
  const annee = enDouala(maintenant).annee;
  if (!Number.isInteger(d.anneeMoto) || (d.anneeMoto as number) < annee - AGE_MAX_MOTO_ANS || (d.anneeMoto as number) > annee) {
    e.anneeMoto = 'moto de moins de 10 ans exigée';
  }
  if (!pointValide(d.position)) e.position = 'position invalide';
  return e;
}

export function validerPassager(d: { nom?: unknown; telephone?: unknown; motDePasse?: unknown }): Erreurs {
  const e: Erreurs = {};
  if (!nomValide(d.nom)) e.nom = 'nom invalide';
  if (!telephoneValide(d.telephone)) e.telephone = 'téléphone invalide (+237 puis 9 chiffres commençant par 6 ou 2)';
  if (!motDePasseValide(d.motDePasse)) e.motDePasse = 'au moins 8 caractères';
  return e;
}
