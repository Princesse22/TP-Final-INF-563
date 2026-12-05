import { json, session, traiter } from '@/api/http';
import { statistiques } from '@/services/services';

export async function GET(req: Request) {
  return traiter(async () => json(await statistiques(await session(req))));
}
