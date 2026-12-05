import { corps, json, modeTest, traiter } from '@/api/http';
import { contexte } from '@/infra/contexte';
import { ErreurMetier } from '@/services/services';

/** Mode test : régler la passerelle Mobile Money simulée (injection de fautes). */
export async function POST(req: Request) {
  return traiter(async () => {
    if (!modeTest()) throw new ErreurMetier(404, 'introuvable');
    const b = await corps(req);
    if (b.mode !== 'ok' && b.mode !== 'echec' && b.mode !== 'delai') throw new ErreurMetier(400, 'mode : ok | echec | delai');
    const latence = typeof b.latenceMs === 'number' && b.latenceMs >= 0 ? b.latenceMs : 0;
    contexte().passerelle.configurer(b.mode, latence);
    return json({ mode: b.mode, latenceMs: latence });
  });
}

export async function GET() {
  return traiter(async () => {
    if (!modeTest()) throw new ErreurMetier(404, 'introuvable');
    const p = contexte().passerelle;
    return json({ mode: p.mode, latenceMs: p.latenceMs, debits: p.debits });
  });
}
