import { corps, json, maintenant, session, traiter } from '@/api/http';
import { creerCourse } from '@/services/services';

export async function POST(req: Request) {
  return traiter(async () => {
    const s = await session(req);
    const b = await corps(req);
    return json(await creerCourse(s, b.depart, b.arrivee, maintenant(req)), 201);
  });
}
