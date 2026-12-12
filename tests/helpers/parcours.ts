
import { expect } from 'vitest';
import { api, jetonAdmin, jetonChauffeur, jetonPassager } from './api';

// 23/11/2026 a 9h00 UTC = 10h00 a Douala : tarif de jour
export const HEURE = '2026-11-23T09:00:00Z';

const RAYON_TERRE = 6371000;

// Point de depart : la position du chauffeur de demo chf-1 (Paul Ngo).
// Il sera donc le chauffeur le plus proche, et il est eligible.
const DEPART = { lat: 4.0511, lon: 9.7679 };

// Arrivee : 2600,2 m plus au nord
// -> 2600 m factures -> 4 tranches -> 300 + 4 x 75 = 600 FCFA (de jour, sans attente)
const ARRIVEE = { lat: DEPART.lat + (2600.2 / RAYON_TERRE) * 180 / Math.PI, lon: DEPART.lon };

// Cree une course et la fait avancer jusqu'a l'etat TERMINEE.
// Renvoie l'identifiant de la course et le jeton du passager (pour payer ensuite).
export async function creerCourseTerminee() {
  const jetonDuPassager = await jetonPassager(0); // Aicha Mbarga

  // 1. Le passager commande
  const commande = await api('POST', '/api/courses', {
    jeton: jetonDuPassager, corps: { depart: DEPART, arrivee: ARRIVEE }, maintenant: HEURE,
  });
  expect(commande.statut).toBe(201);
  const idCourse = commande.donnees.id;

  // 2. L'appli attribue un chauffeur
  const attribution = await api('POST', '/api/courses/' + idCourse + '/attribuer', { jeton: jetonDuPassager, maintenant: HEURE });
  expect(attribution.statut).toBe(200);
  const jetonDuChauffeur = await jetonChauffeur(attribution.donnees.chauffeurId);

  // 3. Le chauffeur arrive puis demarre
  const arrivee = await api('POST', '/api/courses/' + idCourse + '/arriver', { jeton: jetonDuChauffeur, maintenant: HEURE });
  expect(arrivee.statut).toBe(200);
  const demarrage = await api('POST', '/api/courses/' + idCourse + '/demarrer', { jeton: jetonDuChauffeur, maintenant: HEURE });
  expect(demarrage.statut).toBe(200);

  // 4. Le chauffeur termine en envoyant sa trace GPS
  const fin = await api('POST', '/api/courses/' + idCourse + '/terminer', {
    jeton: jetonDuChauffeur, corps: { trace: [DEPART, ARRIVEE], attenteSec: 0 }, maintenant: HEURE,
  });
  expect(fin.statut).toBe(200);
  expect(fin.donnees.etat).toBe('TERMINEE');
  expect(fin.donnees.montant).toBe(600);

  return { idCourse: idCourse, jetonDuPassager: jetonDuPassager };
}

// Demande un paiement pour une course
export function payer(idCourse: string, jeton: string, operateur: string = 'MTN') {
  return api('POST', '/api/courses/' + idCourse + '/payer', { jeton: jeton, corps: { operateur: operateur }, maintenant: HEURE });
}

// Regle la passerelle Mobile Money simulee : 'ok', 'echec' (refus) ou 'delai' (trop lente)
export async function reglerPasserelle(mode: string, latenceMs: number = 0) {
  const reponse = await api('POST', '/api/test/passerelle', { corps: { mode: mode, latenceMs: latenceMs } });
  expect(reponse.statut).toBe(200);
}

// Liste des debits vraiment acceptes par l'operateur (Orange ou MTN)
export async function debitsDeLOperateur() {
  const reponse = await api('GET', '/api/test/passerelle');
  return reponse.donnees.debits;
}

// Lit une course (son etat, son montant, son dernier paiement...)
export async function lireCourse(idCourse: string, jeton: string) {
  const reponse = await api('GET', '/api/courses/' + idCourse, { jeton: jeton });
  expect(reponse.statut).toBe(200);
  return reponse.donnees;
}

// Comptabilite vue par l'administrateur (back-office, EF-ADM-02)
export async function lireComptabilite() {
  const reponse = await api('GET', '/api/admin/stats', { jeton: await jetonAdmin() });
  expect(reponse.statut).toBe(200);

  // On additionne ce qui a ete verse a tous les chauffeurs
  let totalChauffeurs = 0;
  for (const chauffeur of reponse.donnees.parChauffeur) {
    totalChauffeurs = totalChauffeurs + chauffeur.revenusNets;
  }

  return {
    nbCourses: reponse.donnees.nbCourses,
    chiffreAffaires: reponse.donnees.chiffreAffaires,
    commissions: reponse.donnees.commissions,
    totalChauffeurs: totalChauffeurs,
  };
}