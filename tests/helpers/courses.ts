/**
 * Assistant de test (lot 4, André) : amène une course dans un état donné en appelant les VRAIES
 * routes, dans l'ordre du cycle de vie F5. Chaque étape vérifie son statut : si une transition
 * permise est cassée, l'assistant échoue avec un message qui nomme l'étape.
 *
 *   créer (Aïcha, pas-1) → attribuer → arriver → démarrer → terminer → payer
 *   ANNULEE : annulation par le passager depuis ACCEPTEE (un chauffeur reste assigné, donc
 *   les actions « chauffeur » ont un acteur légitime).
 */
import { api, DEMO, jetonAdmin, jetonChauffeur, jetonPassager } from './api';

/** Heure fixe de toutes les requêtes : 10 h à Douala (tarif de jour). */
export const T0 = '2026-11-23T09:00:00Z';
/** Départ à la position exacte de chf-1 (Paul Ngô, éligible) ; arrivée ≈ 2,6 km au nord. */
export const DEPART = { lat: 4.0511, lon: 9.7679 };
export const ARRIVEE = { lat: 4.0745, lon: 9.7679 };

export type Etat = 'DEMANDEE' | 'ACCEPTEE' | 'ARRIVEE' | 'EN_COURS' | 'TERMINEE' | 'PAYEE' | 'ANNULEE';
export type Action = 'attribuer' | 'arriver' | 'demarrer' | 'terminer' | 'payer' | 'annuler' | 'noter';

/** Corps valide de chaque action : un refus ne doit jamais venir d'un corps invalide (400). */
export const CORPS: Record<Action, unknown> = {
  attribuer: {}, arriver: {}, demarrer: {}, annuler: {},
  terminer: { trace: [DEPART, ARRIVEE], attenteSec: 0 },
  payer: { operateur: 'ORANGE' },
  noter: { note: 5 },
};

/** Une course de test et tous les jetons utiles pour l'interroger. */
export interface CourseTest {
  id: string;
  chauffeurId: string | null;
  jetons: {
    passager: string;            // passager de la course (pas-1)
    chauffeur: string | null;    // chauffeur assigné (null en DEMANDEE)
    autrePassager: string;       // pas-2, étranger à la course
    autreChauffeur: string;      // un chauffeur démo non assigné
    chauffeurCandidat: string;   // chf-1 : celui qui sera attribué (utile en DEMANDEE)
    admin: string;
  };
}

/** Appelle une action sur la course. */
export function agir(c: CourseTest | string, action: Action, jeton?: string, corps: unknown = CORPS[action]) {
  const id = typeof c === 'string' ? c : c.id;
  return api('POST', `/api/courses/${id}/${action}`, { corps, jeton, maintenant: T0 });
}

/** Lit l'état courant de la course (avec le jeton admin, qui a toujours le droit de lire). */
export async function etatDe(c: CourseTest): Promise<string> {
  const r = await api('GET', `/api/courses/${c.id}`, { jeton: c.jetons.admin });
  if (r.statut !== 200) throw new Error(`lecture de ${c.id} impossible : ${r.statut}`);
  return r.donnees.etat;
}

function etape(nom: string, statut: number, attendu: number) {
  if (statut !== attendu) throw new Error(`amenerA : l'étape « ${nom} » a renvoyé ${statut} (attendu ${attendu})`);
}

const SUITE: Exclude<Etat, 'DEMANDEE' | 'ANNULEE'>[] = ['ACCEPTEE', 'ARRIVEE', 'EN_COURS', 'TERMINEE', 'PAYEE'];
const ACTION_VERS: Record<(typeof SUITE)[number], Action> = {
  ACCEPTEE: 'attribuer', ARRIVEE: 'arriver', EN_COURS: 'demarrer', TERMINEE: 'terminer', PAYEE: 'payer',
};

/** Crée une course et la fait avancer jusqu'à `cible`. À appeler après `reinitialiser()`. */
export async function amenerA(cible: Etat): Promise<CourseTest> {
  const passager = await jetonPassager(0);
  const cree = await api('POST', '/api/courses', { corps: { depart: DEPART, arrivee: ARRIVEE }, jeton: passager, maintenant: T0 });
  etape('créer', cree.statut, 201);

  const c: CourseTest = {
    id: cree.donnees.id,
    chauffeurId: null,
    jetons: {
      passager, chauffeur: null,
      autrePassager: await jetonPassager(1),
      autreChauffeur: '', // fixé après l'attribution
      chauffeurCandidat: await jetonChauffeur('chf-1'),
      admin: await jetonAdmin(),
    },
  };
  const autreQue = async (id: string | null) =>
    jetonChauffeur(DEMO.chauffeurs.map(x => x.id).find(x => x !== id && x !== 'chf-1') ?? 'chf-4');
  c.jetons.autreChauffeur = await autreQue(null);
  if (cible === 'DEMANDEE') return c;

  // attribuer, puis récupérer le chauffeur réellement assigné
  const att = await agir(c, 'attribuer', passager);
  etape('attribuer', att.statut, 200);
  const lu = await api('GET', `/api/courses/${c.id}`, { jeton: c.jetons.admin });
  c.chauffeurId = lu.donnees.chauffeurId;
  if (!c.chauffeurId) throw new Error('amenerA : aucun chauffeur assigné après attribution');
  c.jetons.chauffeur = await jetonChauffeur(c.chauffeurId);
  c.jetons.autreChauffeur = await autreQue(c.chauffeurId);

  if (cible === 'ACCEPTEE') return c;
  if (cible === 'ANNULEE') {
    etape('annuler', (await agir(c, 'annuler', passager)).statut, 200);
    return c;
  }
  for (const e of SUITE.slice(1)) {
    const action = ACTION_VERS[e];
    const jeton = action === 'payer' ? passager : c.jetons.chauffeur!;
    etape(action, (await agir(c, action, jeton)).statut, 200);
    if (e === cible) break;
  }
  return c;
}
