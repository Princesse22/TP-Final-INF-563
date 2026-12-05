/**
 * Client d'API « en processus » : appelle directement les gestionnaires de routes Next.js,
 * sans démarrer de serveur. Idéal pour des tests d'API rapides et isolés (dépôt en mémoire).
 * Pour tester le vrai serveur (MongoDB, réseau), utilisez plutôt fetch sur http://localhost:3000.
 */
import * as adminCourses from '@/app/api/admin/courses/route';
import * as adminStats from '@/app/api/admin/stats/route';
import * as connexion from '@/app/api/auth/connexion/route';
import * as inscription from '@/app/api/auth/inscription/route';
import * as chauffeur from '@/app/api/chauffeurs/[id]/route';
import * as chauffeurs from '@/app/api/chauffeurs/route';
import * as courseAction from '@/app/api/courses/[id]/[action]/route';
import * as course from '@/app/api/courses/[id]/route';
import * as courses from '@/app/api/courses/route';
import * as estimations from '@/app/api/estimations/route';
import * as journal from '@/app/api/test/journal/route';
import * as passerelle from '@/app/api/test/passerelle/route';
import * as reset from '@/app/api/test/reset/route';
import { chargerDonneesDemo, COMPTES_DEMO, MOT_DE_PASSE_DEMO } from '@/api/donneesDemo';
import { contexte, reinitialiserContexte } from '@/infra/contexte';

type Module = Record<string, unknown>;
const ROUTES: [RegExp, Module, string[]][] = [
  [/^\/api\/auth\/inscription$/, inscription, []],
  [/^\/api\/auth\/connexion$/, connexion, []],
  [/^\/api\/chauffeurs$/, chauffeurs, []],
  [/^\/api\/chauffeurs\/([^/]+)$/, chauffeur, ['id']],
  [/^\/api\/estimations$/, estimations, []],
  [/^\/api\/courses$/, courses, []],
  [/^\/api\/courses\/([^/]+)$/, course, ['id']],
  [/^\/api\/courses\/([^/]+)\/([^/]+)$/, courseAction, ['id', 'action']],
  [/^\/api\/admin\/courses$/, adminCourses, []],
  [/^\/api\/admin\/stats$/, adminStats, []],
  [/^\/api\/test\/passerelle$/, passerelle, []],
  [/^\/api\/test\/reset$/, reset, []],
  [/^\/api\/test\/journal$/, journal, []],
];

export interface Options { corps?: unknown; jeton?: string; maintenant?: Date | string; entetes?: Record<string, string> }
export interface Reponse<T = any> { statut: number; donnees: T }

export async function api<T = any>(methode: string, url: string, o: Options = {}): Promise<Reponse<T>> {
  const chemin = url.split('?')[0];
  for (const [re, mod, noms] of ROUTES) {
    const m = chemin.match(re);
    if (!m) continue;
    const gestionnaire = mod[methode.toUpperCase()] as ((r: Request, c: unknown) => Promise<Response>) | undefined;
    if (!gestionnaire) return { statut: 405, donnees: null as T };
    const entetes: Record<string, string> = { 'content-type': 'application/json', ...o.entetes };
    if (o.jeton) entetes.authorization = `Bearer ${o.jeton}`;
    if (o.maintenant) entetes['x-test-now'] = typeof o.maintenant === 'string' ? o.maintenant : o.maintenant.toISOString();
    const req = new Request(`http://localhost${url}`, {
      method: methode.toUpperCase(), headers: entetes, body: o.corps === undefined ? undefined : JSON.stringify(o.corps),
    });
    const params = Object.fromEntries(noms.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
    const rep = await gestionnaire(req, { params: Promise.resolve(params) });
    const texte = await rep.text();
    return { statut: rep.status, donnees: (texte ? JSON.parse(texte) : null) as T };
  }
  throw new Error(`route inconnue : ${methode} ${url}`);
}

/** Repart d'un état propre : nouveau contexte en mémoire + données de démonstration. */
export async function reinitialiser() {
  reinitialiserContexte();
  await chargerDonneesDemo(true);
  contexte().donneesChargees = true;
}

export async function jetonDe(telephone: string, motDePasse = MOT_DE_PASSE_DEMO): Promise<string> {
  const r = await api('POST', '/api/auth/connexion', { corps: { telephone, motDePasse } });
  if (r.statut !== 200) throw new Error(`connexion impossible pour ${telephone} : ${r.statut}`);
  return r.donnees.token;
}

export const DEMO = COMPTES_DEMO;
export const jetonAdmin = () => jetonDe(COMPTES_DEMO.admin.telephone, COMPTES_DEMO.admin.motDePasse);
export const jetonPassager = (i = 0) => jetonDe(COMPTES_DEMO.passagers[i].telephone);
export const jetonChauffeur = (id: string) => jetonDe(COMPTES_DEMO.chauffeurs.find(c => c.id === id)!.telephone);
