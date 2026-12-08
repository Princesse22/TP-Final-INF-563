/**
 * Lot 6 — Appels d'API pour préparer et observer les parcours, contre le vrai serveur HTTP.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 2.5 (F5), § 4 et § 4.1.
 *
 * La fixture Playwright `request` reprend la configuration : baseURL et en-tête X-Test-Now (T0).
 * L'écran ne sert qu'à ce que le parcours teste ; le reste se prépare par l'API (séance 12, diapo 284).
 * `amenerA` est l'équivalent HTTP de tests/helpers/courses.ts (lot 4, André) : mêmes étapes, et chaque
 * étape vérifie son statut, pour qu'une préparation cassée échoue en nommant l'étape.
 */
import { expect, type APIRequestContext } from '@playwright/test';
import { ADMIN, AICHA, ARRIVEE, CHAUFFEURS_DEMO, DEPART, type Compte, type Point } from './donnees';

export interface Reponse<T> { statut: number; donnees: T }

/** Remet les données de démonstration (CdC § 4.1) ; échoue clairement si le serveur n'est pas en mode test. */
export async function reinitialiser(request: APIRequestContext): Promise<void> {
  const r = await request.post('/api/test/reset');
  expect(r.status(), 'POST /api/test/reset doit répondre 200 : le serveur tourne-t-il avec TEST_MODE=1 ?').toBe(200);
}

/** Appel d'API. `maintenant` remplace l'horloge du serveur pour cette seule requête (X-Test-Now). */
export async function appeler<T>(request: APIRequestContext, methode: 'GET' | 'POST', url: string,
  o: { jeton?: string; corps?: unknown; maintenant?: string } = {}): Promise<Reponse<T>> {
  const headers: Record<string, string> = {};
  if (o.jeton) headers.authorization = `Bearer ${o.jeton}`;
  if (o.maintenant) headers['x-test-now'] = o.maintenant;
  const r = await request.fetch(url, { method: methode, headers, data: o.corps });
  const texte = await r.text();
  return { statut: r.status(), donnees: (texte ? JSON.parse(texte) : null) as T };
}

/** Exige un statut lors d'une préparation ; sinon, échoue en nommant l'étape. */
function exiger(etape: string, r: Reponse<unknown>, attendu: number): void {
  if (r.statut !== attendu) {
    throw new Error(`préparation : l'étape « ${etape} » a renvoyé ${r.statut} (attendu ${attendu}) : ${JSON.stringify(r.donnees)}`);
  }
}

/** Jeton d'un compte, par la route de connexion (EF-AUT-02). */
export async function jetonDe(request: APIRequestContext, compte: Compte): Promise<string> {
  const r = await appeler<{ token: string }>(request, 'POST', '/api/auth/connexion',
    { corps: { telephone: compte.telephone, motDePasse: compte.motDePasse } });
  exiger(`connexion de ${compte.nom}`, r, 200);
  return r.donnees.token;
}

export type Etat = 'DEMANDEE' | 'ACCEPTEE' | 'ARRIVEE' | 'EN_COURS' | 'TERMINEE' | 'PAYEE' | 'ANNULEE';

/** Une course préparée, avec les jetons de ses deux acteurs. */
export interface CoursePreparee { id: string; chauffeurId: string | null; jetonPassager: string; jetonChauffeur: string | null }

/**
 * Crée une course puis la fait avancer jusqu'à `cible` par les vraies routes, dans l'ordre de F5 :
 * créer → attribuer → arriver → démarrer → terminer → payer. ANNULEE : annulation par le passager
 * depuis ACCEPTEE (un chauffeur reste assigné). Par défaut : Aïcha, de DEPART à ARRIVEE, trace
 * [départ, arrivée], attente 0, opérateur ORANGE, toutes les requêtes à T0.
 */
export async function amenerA(request: APIRequestContext, cible: Etat, o: {
  passager?: Compte; depart?: Point; arrivee?: Point; trace?: Point[]; attenteSec?: number;
  operateur?: 'ORANGE' | 'MTN'; maintenant?: string;
} = {}): Promise<CoursePreparee> {
  const depart = o.depart ?? DEPART;
  const arrivee = o.arrivee ?? ARRIVEE;
  const jetonPassager = await jetonDe(request, o.passager ?? AICHA);
  const cree = await appeler<{ id: string }>(request, 'POST', '/api/courses',
    { jeton: jetonPassager, corps: { depart, arrivee }, maintenant: o.maintenant });
  exiger('créer', cree, 201);
  const c: CoursePreparee = { id: cree.donnees.id, chauffeurId: null, jetonPassager, jetonChauffeur: null };
  if (cible === 'DEMANDEE') return c;

  const chemin = `/api/courses/${encodeURIComponent(c.id)}`;
  const agir = (action: string, jeton: string, corps: unknown = {}) =>
    appeler(request, 'POST', `${chemin}/${action}`, { jeton, corps, maintenant: o.maintenant });

  exiger('attribuer', await agir('attribuer', jetonPassager), 200);
  const lue = await appeler<{ chauffeurId: string | null }>(request, 'GET', chemin, { jeton: jetonPassager });
  exiger('lire la course', lue, 200);
  c.chauffeurId = lue.donnees.chauffeurId;
  const chauffeur = CHAUFFEURS_DEMO.find(x => x.id === c.chauffeurId);
  if (!chauffeur) throw new Error(`préparation : chauffeur assigné inattendu (${c.chauffeurId})`);
  c.jetonChauffeur = await jetonDe(request, chauffeur);
  if (cible === 'ACCEPTEE') return c;
  if (cible === 'ANNULEE') {
    exiger('annuler', await agir('annuler', jetonPassager), 200);
    return c;
  }

  exiger('arriver', await agir('arriver', c.jetonChauffeur), 200);
  if (cible === 'ARRIVEE') return c;
  exiger('démarrer', await agir('demarrer', c.jetonChauffeur), 200);
  if (cible === 'EN_COURS') return c;
  exiger('terminer', await agir('terminer', c.jetonChauffeur, { trace: o.trace ?? [depart, arrivee], attenteSec: o.attenteSec ?? 0 }), 200);
  if (cible === 'TERMINEE') return c;
  exiger('payer', await agir('payer', jetonPassager, { operateur: o.operateur ?? 'ORANGE' }), 200);
  return c;
}

export interface Statistiques {
  nbCourses: number; chiffreAffaires: number; commissions: number;
  parChauffeur: { id: string; nom: string; nbCourses: number; revenusNets: number }[];
}

/** Statistiques du back-office (EF-ADM-02), lues avec le compte administrateur. */
export async function statistiques(request: APIRequestContext): Promise<Statistiques> {
  const r = await appeler<Statistiques>(request, 'GET', '/api/admin/stats', { jeton: await jetonDe(request, ADMIN) });
  exiger('lire les statistiques', r, 200);
  return r.donnees;
}

export interface Debit { telephone: string; montant: number; operateur: 'ORANGE' | 'MTN'; le: string }

/** Débits réellement acceptés par la passerelle simulée (CdC § 4.1 : observabilité). */
export async function debitsAcceptes(request: APIRequestContext): Promise<Debit[]> {
  const r = await appeler<{ debits: Debit[] }>(request, 'GET', '/api/test/passerelle');
  exiger('lire la passerelle', r, 200);
  return r.donnees.debits;
}
