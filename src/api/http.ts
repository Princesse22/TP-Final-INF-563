import { lireJeton, type Session } from '@/infra/auth';
import { contexte } from '@/infra/contexte';
import { ErreurMetier } from '@/services/services';
import { chargerDonneesDemo } from './donneesDemo';

export const modeTest = () => process.env.TEST_MODE === '1';

/** Horloge de la requête : `X-Test-Now` en mode test (contrôlabilité), sinon l'heure système. */
export function maintenant(req: Request): Date {
  const h = req.headers.get('x-test-now');
  if (h && modeTest()) {
    const d = new Date(h);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export async function session(req: Request): Promise<Session> {
  const auth = req.headers.get('authorization') ?? '';
  const m = auth.match(/^Bearer (.+)$/);
  const s = m ? await lireJeton(m[1]) : null;
  if (!s) throw new ErreurMetier(401, 'authentification requise');
  return s;
}

export async function corps(req: Request): Promise<Record<string, unknown>> {
  try {
    const j = await req.json();
    return typeof j === 'object' && j !== null ? j : {};
  } catch {
    throw new ErreurMetier(400, 'corps JSON invalide');
  }
}

export const json = (donnees: unknown, statut = 200) => Response.json(donnees, { status: statut });

/** Enveloppe commune : charge les données de démonstration, traduit les erreurs métier en HTTP. */
export async function traiter(fn: () => Promise<Response>): Promise<Response> {
  try {
    const ctx = contexte();
    if (!ctx.donneesChargees) { ctx.donneesChargees = true; await chargerDonneesDemo(false); }
    return await fn();
  } catch (e) {
    if (e instanceof ErreurMetier) return json({ erreur: e.message, ...(e.details ? { erreurs: e.details } : {}) }, e.statut);
    console.error(e);
    return json({ erreur: 'erreur interne' }, 500);
  }
}

export type Params<T> = { params: Promise<T> };
