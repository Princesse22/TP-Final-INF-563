import { corps, json, maintenant, traiter } from '@/api/http';
import { ErreurMetier, estimer } from '@/services/services';

export async function POST(req: Request) {
  return traiter(async () => {
    const b = await corps(req);
    let heure = maintenant(req);
    if (b.heure !== undefined) {
      heure = new Date(String(b.heure));
      if (Number.isNaN(heure.getTime())) throw new ErreurMetier(400, 'heure invalide (ISO 8601)');
    }
    return json(await estimer(b.depart, b.arrivee, b.attenteSec, heure));
  });
}
