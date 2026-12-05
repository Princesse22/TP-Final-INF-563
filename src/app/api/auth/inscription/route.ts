import { corps, json, traiter } from '@/api/http';
import { inscrirePassager } from '@/services/services';

export async function POST(req: Request) {
  return traiter(async () => {
    const b = await corps(req);
    return json(await inscrirePassager(b as { nom?: string; telephone?: string; motDePasse?: string }), 201);
  });
}
