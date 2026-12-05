import { json, traiter, type Params } from '@/api/http';
import { profilChauffeur } from '@/services/services';

export async function GET(_req: Request, { params }: Params<{ id: string }>) {
  return traiter(async () => json(await profilChauffeur((await params).id)));
}
