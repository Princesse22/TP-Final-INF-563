import { randomUUID } from 'node:crypto';
import { COEF_DETOUR } from '@/domain/constantes';
import { distance, longueurTrace, pointValide, type Point } from '@/domain/geo';
import type { Chauffeur, Course, Ecriture } from '@/domain/modeles';
import {
  choisirChauffeur, commission, decisionAnnulation, doitEtreSuspendu, etatCible, noteMoyenne, transitionAutorisee,
} from '@/domain/regles';
import { estNuit, HorsZoneError, tarif } from '@/domain/tarif';
import { validerChauffeur, validerPassager, type DemandeInscriptionChauffeur } from '@/domain/validation';
import { emettreJeton, hacherMotDePasse, verifierMotDePasse, type Session } from '@/infra/auth';
import { contexte } from '@/infra/contexte';
import { journaliser, masquerTelephone } from '@/infra/journal';
import { DelaiDepasseError } from '@/infra/passerelle';

/** Erreur métier traduite en statut HTTP par la couche API. */
export class ErreurMetier extends Error {
  constructor(public statut: number, message: string, public details?: Record<string, string>) { super(message); }
}

const ctx = () => contexte();

// ------------------------------------------------------------------ F1 / F2 comptes
export async function inscrireChauffeur(d: Partial<DemandeInscriptionChauffeur>, maintenant: Date) {
  const erreurs = validerChauffeur(d, maintenant);
  if (Object.keys(erreurs).length) throw new ErreurMetier(400, 'données invalides', erreurs);
  const { depot } = ctx();
  if (await depot.utilisateurParTelephone(d.telephone!)) throw new ErreurMetier(409, 'téléphone déjà utilisé');
  const id = randomUUID();
  await depot.ajouterUtilisateur({ id, role: 'chauffeur', nom: d.nom!, telephone: d.telephone!, hashMotDePasse: hacherMotDePasse(d.motDePasse!) });
  const c: Chauffeur = {
    id, nom: d.nom!, telephone: d.telephone!, permis: d.permis!, plaque: d.plaque!, dateNaissance: d.dateNaissance!,
    anneeMoto: d.anneeMoto!, position: d.position!, disponible: true, suspendu: false, avertissements: 0, nbCourses: 0,
    notes: [], revenusNets: 0,
  };
  await depot.ajouterChauffeur(c);
  journaliser('chauffeur.inscrit', { id, telephone: masquerTelephone(c.telephone) });
  return { id };
}

export async function inscrirePassager(d: { nom?: string; telephone?: string; motDePasse?: string }) {
  const erreurs = validerPassager(d);
  if (Object.keys(erreurs).length) throw new ErreurMetier(400, 'données invalides', erreurs);
  const { depot } = ctx();
  if (await depot.utilisateurParTelephone(d.telephone!)) throw new ErreurMetier(409, 'téléphone déjà utilisé');
  const id = randomUUID();
  await depot.ajouterUtilisateur({ id, role: 'passager', nom: d.nom!, telephone: d.telephone!, hashMotDePasse: hacherMotDePasse(d.motDePasse!) });
  return { id };
}

export async function connecter(telephone: unknown, motDePasse: unknown) {
  if (typeof telephone !== 'string' || typeof motDePasse !== 'string') throw new ErreurMetier(400, 'identifiants manquants');
  const u = await ctx().depot.utilisateurParTelephone(telephone);
  if (!u || !verifierMotDePasse(motDePasse, u.hashMotDePasse)) throw new ErreurMetier(401, 'identifiants incorrects');
  journaliser('connexion', { id: u.id, telephone: u.telephone, motDePasse });
  return { token: await emettreJeton({ id: u.id, role: u.role, nom: u.nom }), role: u.role, id: u.id };
}

// ------------------------------------------------------------------ F3 estimation
export async function estimer(depart: unknown, arrivee: unknown, attenteSec: unknown, heure: Date) {
  if (!pointValide(depart) || !pointValide(arrivee)) throw new ErreurMetier(400, 'coordonnées invalides');
  const attente = attenteSec === undefined ? 0 : attenteSec;
  if (typeof attente !== 'number' || !Number.isInteger(attente) || attente < 0) throw new ErreurMetier(400, 'attenteSec invalide');
  const { cache } = ctx();
  const cle = `${depart.lat},${depart.lon}|${arrivee.lat},${arrivee.lon}|${attente}|${estNuit(heure) ? 'nuit' : 'jour'}`;
  const enCache = cache.lire(cle, heure.getTime());
  if (enCache) return enCache as ReturnType<typeof calculerEstimation>;
  const r = calculerEstimation(depart, arrivee, attente, heure);
  cache.ecrire(cle, r, heure.getTime());
  return r;
}

function calculerEstimation(depart: Point, arrivee: Point, attente: number, heure: Date) {
  const distanceM = Math.round(distance(depart, arrivee) * COEF_DETOUR);
  try {
    const { montant, detail } = tarif(distanceM, attente, heure);
    return { distanceM, montant, detail };
  } catch (e) {
    if (e instanceof HorsZoneError) throw new ErreurMetier(422, 'distance hors zone');
    throw e;
  }
}

// ------------------------------------------------------------------ F5 courses
async function courseOu404(id: string): Promise<Course> {
  const c = await ctx().depot.course(id);
  if (!c) throw new ErreurMetier(404, 'course introuvable');
  return c;
}

function exigerPassager(s: Session, c: Course) {
  if (s.role !== 'passager' || c.passagerId !== s.id) throw new ErreurMetier(403, 'réservé au passager de la course');
}
function exigerChauffeur(s: Session, c: Course) {
  if (s.role !== 'chauffeur' || c.chauffeurId !== s.id) throw new ErreurMetier(403, 'réservé au chauffeur de la course');
}
function exigerTransition(action: Parameters<typeof transitionAutorisee>[0], c: Course) {
  if (!transitionAutorisee(action, c.etat)) throw new ErreurMetier(409, `action « ${action} » impossible dans l'état ${c.etat}`);
}

export async function creerCourse(s: Session, depart: unknown, arrivee: unknown, maintenant: Date) {
  if (s.role !== 'passager') throw new ErreurMetier(403, 'réservé aux passagers');
  if (!pointValide(depart) || !pointValide(arrivee)) throw new ErreurMetier(400, 'coordonnées invalides');
  const c: Course = {
    id: randomUUID(), passagerId: s.id, passagerNom: s.nom, chauffeurId: null, chauffeurNom: null, depart, arrivee,
    etat: 'DEMANDEE', creeeLe: maintenant.toISOString(), accepteeLe: null, demarreeLe: null, termineeLe: null,
    distanceM: null, attenteSec: null, montant: null, commission: null, fraisAnnulation: null, annuleePar: null,
    dernierPaiement: null, operateur: null, note: null, commentaire: null,
  };
  await ctx().depot.ajouterCourse(c);
  return c;
}

export async function lireCourse(s: Session, id: string) {
  const c = await courseOu404(id);
  return c;
}

export async function attribuer(s: Session, id: string, maintenant: Date) {
  const c = await courseOu404(id);
  exigerPassager(s, c);
  exigerTransition('attribuer', c);
  const { depot } = ctx();
  const choisi = choisirChauffeur(await depot.chauffeurs(), c.depart);
  if (!choisi) throw new ErreurMetier(409, 'aucun chauffeur disponible');
  const ok = await depot.transitionCourse(id, 'DEMANDEE', 'ACCEPTEE', {
    chauffeurId: choisi.id, chauffeurNom: choisi.nom, accepteeLe: maintenant.toISOString(),
  });
  if (!ok) throw new ErreurMetier(409, 'course modifiée entre-temps');
  await depot.majChauffeur(choisi.id, { disponible: false });
  return courseOu404(id);
}

export async function arriver(s: Session, id: string) {
  const c = await courseOu404(id);
  exigerChauffeur(s, c);
  exigerTransition('arriver', c);
  if (!(await ctx().depot.transitionCourse(id, c.etat, etatCible('arriver')))) throw new ErreurMetier(409, 'course modifiée entre-temps');
  return courseOu404(id);
}

export async function demarrer(s: Session, id: string, maintenant: Date) {
  const c = await courseOu404(id);
  exigerChauffeur(s, c);
  exigerTransition('demarrer', c);
  if (!(await ctx().depot.transitionCourse(id, c.etat, etatCible('demarrer'), { demarreeLe: maintenant.toISOString() }))) {
    throw new ErreurMetier(409, 'course modifiée entre-temps');
  }
  return courseOu404(id);
}

export async function terminer(s: Session, id: string, trace: unknown, attenteSec: unknown, maintenant: Date) {
  const c = await courseOu404(id);
  exigerChauffeur(s, c);
  exigerTransition('terminer', c);
  if (!Array.isArray(trace) || trace.length < 2 || !trace.every(pointValide)) throw new ErreurMetier(400, 'trace GPS invalide');
  const attente = attenteSec === undefined ? 0 : attenteSec;
  if (typeof attente !== 'number' || !Number.isInteger(attente) || attente < 0) throw new ErreurMetier(400, 'attenteSec invalide');
  const distanceM = longueurTrace(trace as Point[]);
  let montant: number;
  try {
    montant = tarif(distanceM, attente, new Date(c.demarreeLe ?? maintenant.toISOString())).montant;
  } catch (e) {
    if (e instanceof HorsZoneError) throw new ErreurMetier(422, 'distance hors zone');
    throw e;
  }
  const ok = await ctx().depot.transitionCourse(id, 'EN_COURS', 'TERMINEE', {
    distanceM, attenteSec: attente, montant, termineeLe: maintenant.toISOString(),
  });
  if (!ok) throw new ErreurMetier(409, 'course modifiée entre-temps');
  return courseOu404(id);
}

// ------------------------------------------------------------------ F6 annulation
export async function annuler(s: Session, id: string, maintenant: Date) {
  const c = await courseOu404(id);
  const par = s.role === 'passager' ? 'passager' : 'chauffeur';
  if (par === 'passager') exigerPassager(s, c); else exigerChauffeur(s, c);
  exigerTransition('annuler', c);
  const secondes = c.accepteeLe ? (maintenant.getTime() - new Date(c.accepteeLe).getTime()) / 1000 : null;
  const decision = decisionAnnulation(par, c.etat, secondes);
  const { depot } = ctx();
  if (!(await depot.transitionCourse(id, c.etat, 'ANNULEE', { fraisAnnulation: decision.fraisPassager, annuleePar: par }))) {
    throw new ErreurMetier(409, 'course modifiée entre-temps');
  }
  if (c.chauffeurId) {
    const ch = await depot.chauffeur(c.chauffeurId);
    if (ch) {
      const avertissements = ch.avertissements + (decision.avertissementChauffeur ? 1 : 0);
      const suspendu = doitEtreSuspendu(avertissements);
      await depot.majChauffeur(ch.id, { avertissements, suspendu, disponible: !suspendu });
    }
  }
  return courseOu404(id);
}

// ------------------------------------------------------------------ F7 paiement
export async function payer(s: Session, id: string, operateur: unknown, maintenant: Date) {
  if (operateur !== 'ORANGE' && operateur !== 'MTN') throw new ErreurMetier(400, 'opérateur invalide (ORANGE ou MTN)');
  const c = await courseOu404(id);
  exigerPassager(s, c);
  exigerTransition('payer', c);
  const { depot, passerelle } = ctx();
  const telephone = (await depot.utilisateur(c.passagerId))?.telephone ?? '';
  await depot.majCourse(id, { etat: 'PAIEMENT_EN_COURS', operateur });
  try {
    await passerelle.debiter(telephone, c.montant!, operateur);
  } catch (e) {
    const delai = e instanceof DelaiDepasseError;
    await depot.majCourse(id, { etat: 'TERMINEE', dernierPaiement: delai ? 'DELAI' : 'ECHEC' });
    journaliser('paiement.echec', { course: id, motif: delai ? 'DELAI' : 'ECHEC' });
    throw new ErreurMetier(delai ? 504 : 502, delai ? 'délai de la passerelle dépassé' : 'paiement refusé');
  }
  const com = commission(c.montant!);
  const le = maintenant.toISOString();
  const ecritures: Ecriture[] = [
    { id: randomUUID(), courseId: id, type: 'DEBIT_PASSAGER', montant: c.montant!, le },
    { id: randomUUID(), courseId: id, type: 'CREDIT_CHAUFFEUR', montant: c.montant! - com, le },
    { id: randomUUID(), courseId: id, type: 'COMMISSION', montant: com, le },
  ];
  await depot.ajouterEcritures(ecritures);
  await depot.majCourse(id, { etat: 'PAYEE', commission: com, dernierPaiement: 'OK' });
  const ch = await depot.chauffeur(c.chauffeurId!);
  if (ch) {
    await depot.majChauffeur(ch.id, {
      nbCourses: ch.nbCourses + 1, revenusNets: ch.revenusNets + c.montant! - com, disponible: !ch.suspendu,
    });
  }
  journaliser('paiement.ok', { course: id, montant: c.montant });
  return courseOu404(id);
}

// ------------------------------------------------------------------ F9 notation
export async function noter(s: Session, id: string, note: unknown, commentaire: unknown) {
  const c = await courseOu404(id);
  exigerPassager(s, c);
  if (c.etat !== 'PAYEE') throw new ErreurMetier(409, 'seule une course payée peut être notée');
  if (c.note !== null) throw new ErreurMetier(409, 'course déjà notée');
  if (typeof note !== 'number' || !Number.isInteger(note) || note < 1 || note > 5) throw new ErreurMetier(400, 'note entière de 1 à 5');
  if (commentaire !== undefined && (typeof commentaire !== 'string' || commentaire.length > 280)) throw new ErreurMetier(400, 'commentaire de 280 caractères maximum');
  const { depot } = ctx();
  await depot.majCourse(id, { note, commentaire: (commentaire as string | undefined) ?? null });
  const ch = await depot.chauffeur(c.chauffeurId!);
  if (ch) await depot.majChauffeur(ch.id, { notes: [...ch.notes, note] });
  return courseOu404(id);
}

export async function profilChauffeur(id: string) {
  const { depot } = ctx();
  const ch = await depot.chauffeur(id);
  if (!ch) throw new ErreurMetier(404, 'chauffeur introuvable');
  const commentaires = (await depot.courses())
    .filter(c => c.chauffeurId === id && c.commentaire)
    .map(c => ({ note: c.note!, commentaire: c.commentaire!, le: c.termineeLe }));
  return {
    id: ch.id, nom: ch.nom, plaque: ch.plaque, note: noteMoyenne(ch), nbCourses: ch.nbCourses, disponible: ch.disponible && !ch.suspendu,
    commentaires,
  };
}

// ------------------------------------------------------------------ F10 back-office
export async function listerCourses(s: Session, statut: unknown, q: unknown) {
  if (s.role !== 'admin') throw new ErreurMetier(403, 'réservé aux administrateurs');
  if (q !== undefined && q !== null && (typeof q !== 'string' || q.length > 50)) throw new ErreurMetier(400, 'recherche de 50 caractères maximum');
  const texte = typeof q === 'string' ? q.toLocaleLowerCase('fr') : '';
  return (await ctx().depot.courses()).filter(c =>
    (!statut || c.etat === statut)
    && (!texte || c.passagerNom.toLocaleLowerCase('fr').includes(texte) || (c.chauffeurNom ?? '').toLocaleLowerCase('fr').includes(texte)));
}

export async function statistiques(s: Session) {
  if (s.role !== 'admin') throw new ErreurMetier(403, 'réservé aux administrateurs');
  const { depot } = ctx();
  const payees = (await depot.courses()).filter(c => c.etat === 'PAYEE');
  let chiffreAffaires = 0;
  let commissions = 0;
  const parChauffeur = new Map<string, { id: string; nom: string; nbCourses: number; revenusNets: number }>();
  for (const c of payees) {
    chiffreAffaires += c.montant!;
    commissions += c.commission!;
    const ch = await depot.chauffeur(c.chauffeurId!);
    const e = parChauffeur.get(c.chauffeurId!) ?? { id: c.chauffeurId!, nom: ch?.nom ?? '?', nbCourses: 0, revenusNets: 0 };
    e.nbCourses += 1;
    e.revenusNets += c.montant! - c.commission!;
    parChauffeur.set(c.chauffeurId!, e);
  }
  return { nbCourses: payees.length, chiffreAffaires, commissions, parChauffeur: [...parChauffeur.values()] };
}

export { distance };
