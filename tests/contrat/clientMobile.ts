/**
 * Client minimal de la future application mobile BendSkin Go (consommateur du contrat Pact).
 * Lot 4, André (G03). Il ne contient que ce que le mobile utilise des deux routes du contrat.
 */
export interface Point { lat: number; lon: number }
export interface Estimation { distanceM: number; montant: number; detail: { tranches: number; minutesAttente: number; nuit: boolean } }
export interface SuiviCourse { id: string; etat: string; chauffeurId: string | null; montant: number | null }
export type Reponse<T> = { ok: true; valeur: T } | { ok: false; statut: number; message: string };

async function appeler<T>(url: string, init: RequestInit): Promise<Reponse<T>> {
  const r = await fetch(url, init);
  const corps = await r.json();
  return r.ok ? { ok: true, valeur: corps as T } : { ok: false, statut: r.status, message: corps.erreur };
}

/** Écran « Estimer le prix ». */
export function estimer(base: string, depart: Point, arrivee: Point) {
  return appeler<Estimation>(`${base}/api/estimations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ depart, arrivee }),
  });
}

/** Écran « Suivi de ma course ». */
export function suivreCourse(base: string, id: string, jeton?: string) {
  return appeler<SuiviCourse>(`${base}/api/courses/${id}`, {
    method: 'GET', headers: jeton ? { Authorization: `Bearer ${jeton}` } : {},
  });
}
