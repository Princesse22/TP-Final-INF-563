import { api } from './api';
import type { CourseTest } from './courses';

type Statistiques = {
  chiffreAffaires: number;
  commissions: number;
  parChauffeur: Array<{ revenusNets: number }>;
};

export interface Comptabilite {
  chiffreAffaires: number;
  commissions: number;
  revenusNets: number;
}


export async function configurerPasserelle(mode: 'ok' | 'echec' | 'delai', latenceMs = 0): Promise<void> {
  const reponse = await api('POST', '/api/test/passerelle', { corps: { mode, latenceMs } });
  if (reponse.statut !== 200) throw new Error(`configuration de la passerelle impossible : ${reponse.statut}`);
}

export async function compterDebits(): Promise<number> {
  const reponse = await api<{ debits: unknown[] }>('GET', '/api/test/passerelle');
  if (reponse.statut !== 200) throw new Error(`lecture des débits impossible : ${reponse.statut}`);
  return reponse.donnees.debits.length;
}

export async function lireComptabilite(course: CourseTest): Promise<Comptabilite> {
  const reponse = await api<Statistiques>('GET', '/api/admin/stats', { jeton: course.jetons.admin });
  if (reponse.statut !== 200) throw new Error(`lecture de la comptabilité impossible : ${reponse.statut}`);
  return {
    chiffreAffaires: reponse.donnees.chiffreAffaires,
    commissions: reponse.donnees.commissions,
    revenusNets: reponse.donnees.parChauffeur.reduce((total, chauffeur) => total + chauffeur.revenusNets, 0),
  };
}
