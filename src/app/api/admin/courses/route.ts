import { json, session, traiter } from '@/api/http';
import { listerCourses } from '@/services/services';

export async function GET(req: Request) {
  return traiter(async () => {
    const u = new URL(req.url);
    return json(await listerCourses(await session(req), u.searchParams.get('statut') || undefined, u.searchParams.get('q') ?? undefined));
  });
}
