import type { Chauffeur, Course } from '@/domain/modeles';
import { hacherMotDePasse } from '@/infra/auth';
import { contexte } from '@/infra/contexte';

/** Comptes de démonstration (mot de passe commun : « motdepasse-demo »). */
export const COMPTES_DEMO = {
  admin: { id: 'admin-1', telephone: '+237600000000', motDePasse: 'admin-bendskin-2026', nom: 'Administrateur' },
  passagers: [
    { id: 'pas-1', telephone: '+237677000001', nom: 'Aïcha Mbarga' },
    { id: 'pas-2', telephone: '+237677000002', nom: 'Jean-Paul Essomba' },
  ],
  chauffeurs: [
    { id: 'chf-1', telephone: '+237699000001', nom: 'Paul Ngô', plaque: 'LT 123 AB', position: { lat: 4.0511, lon: 9.7679 }, notes: [5, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5], nbCourses: 12 },
    { id: 'chf-2', telephone: '+237699000002', nom: 'Martin Fotso', plaque: 'LT 4567 CD', position: { lat: 4.0602, lon: 9.7101 }, notes: [3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 3], nbCourses: 11 },
    { id: 'chf-3', telephone: '+237699000003', nom: "Hervé N'Diaye", plaque: 'CE 890 EF', position: { lat: 4.0450, lon: 9.7000 }, notes: [], nbCourses: 0 },
    { id: 'chf-4', telephone: '+237699000004', nom: 'Brice Tchoumi', plaque: 'LT 222 GH', position: { lat: 4.0700, lon: 9.7400 }, notes: [5, 5, 4], nbCourses: 3 },
  ],
} as const;
export const MOT_DE_PASSE_DEMO = 'motdepasse-demo';

/** Charge les données de démonstration (seulement si la base est vide, sauf `forcer`). */
export async function chargerDonneesDemo(forcer: boolean) {
  const { depot, cache, passerelle } = contexte();
  if (!forcer && (await depot.utilisateurParTelephone(COMPTES_DEMO.admin.telephone))) return;
  await depot.vider();
  cache.vider();
  passerelle.configurer('ok', 0);
  passerelle.debits = [];
  const hash = hacherMotDePasse(MOT_DE_PASSE_DEMO);
  const a = COMPTES_DEMO.admin;
  await depot.ajouterUtilisateur({ id: a.id, role: 'admin', nom: a.nom, telephone: a.telephone, hashMotDePasse: hacherMotDePasse(a.motDePasse) });
  for (const p of COMPTES_DEMO.passagers) await depot.ajouterUtilisateur({ ...p, role: 'passager', hashMotDePasse: hash });
  for (const c of COMPTES_DEMO.chauffeurs) {
    await depot.ajouterUtilisateur({ id: c.id, role: 'chauffeur', nom: c.nom, telephone: c.telephone, hashMotDePasse: hash });
    const ch: Chauffeur = {
      id: c.id, nom: c.nom, telephone: c.telephone, permis: 'LT1234567', plaque: c.plaque, dateNaissance: '1990-05-14', anneeMoto: 2022,
      position: { ...c.position }, disponible: true, suspendu: false, avertissements: 0, nbCourses: c.nbCourses, notes: [...c.notes], revenusNets: 0,
    };
    await depot.ajouterChauffeur(ch);
  }
  // une course payée et notée pour l'historique et le back-office
  const course: Course = {
    id: 'crs-demo-1', passagerId: 'pas-1', passagerNom: 'Aïcha Mbarga', chauffeurId: 'chf-1', chauffeurNom: 'Paul Ngô',
    depart: { lat: 4.0511, lon: 9.7679 }, arrivee: { lat: 4.0612, lon: 9.7861 }, etat: 'PAYEE',
    creeeLe: '2026-11-02T08:00:00.000Z', accepteeLe: '2026-11-02T08:00:30.000Z', demarreeLe: '2026-11-02T08:05:00.000Z', termineeLe: '2026-11-02T08:17:00.000Z',
    distanceM: 2600, attenteSec: 0, montant: 600, commission: 90, fraisAnnulation: null, annuleePar: null, dernierPaiement: 'OK', operateur: 'MTN',
    note: 5, commentaire: 'Conduite prudente, merci !',
  };
  await depot.ajouterCourse(course);
  await depot.ajouterEcritures([
    { id: 'ecr-1', courseId: course.id, type: 'DEBIT_PASSAGER', montant: 600, le: course.termineeLe! },
    { id: 'ecr-2', courseId: course.id, type: 'CREDIT_CHAUFFEUR', montant: 510, le: course.termineeLe! },
    { id: 'ecr-3', courseId: course.id, type: 'COMMISSION', montant: 90, le: course.termineeLe! },
  ]);
  depot.lectures = 0;
}
