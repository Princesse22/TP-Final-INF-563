import { corps, json, maintenant, traiter } from '@/api/http';
import { inscrireChauffeur } from '@/services/services';

export async function POST(req: Request) {
  return traiter(async () => json(await inscrireChauffeur(await corps(req), maintenant(req)), 201));
}
