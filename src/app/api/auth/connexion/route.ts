import { corps, json, traiter } from '@/api/http';
import { connecter } from '@/services/services';

export async function POST(req: Request) {
  return traiter(async () => {
    const b = await corps(req);
    return json(await connecter(b.telephone, b.motDePasse));
  });
}
