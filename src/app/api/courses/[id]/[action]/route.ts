import { corps, json, maintenant, session, traiter, type Params } from '@/api/http';
import * as S from '@/services/services';

export async function POST(req: Request, { params }: Params<{ id: string; action: string }>) {
  return traiter(async () => {
    const { id, action } = await params;
    const s = await session(req);
    const t = maintenant(req);
    switch (action) {
      case 'attribuer': return json(await S.attribuer(s, id, t));
      case 'arriver': return json(await S.arriver(s, id));
      case 'demarrer': return json(await S.demarrer(s, id, t));
      case 'terminer': { const b = await corps(req); return json(await S.terminer(s, id, b.trace, b.attenteSec, t)); }
      case 'payer': { const b = await corps(req); return json(await S.payer(s, id, b.operateur, t)); }
      case 'annuler': return json(await S.annuler(s, id, t));
      case 'noter': { const b = await corps(req); return json(await S.noter(s, id, b.note, b.commentaire)); }
      default: throw new S.ErreurMetier(404, 'action inconnue');
    }
  });
}
