import { json, session, traiter, type Params } from '@/api/http';
import { lireCourse } from '@/services/services';

export async function GET(req: Request, { params }: Params<{ id: string }>) {
  return traiter(async () => json(await lireCourse(await session(req), (await params).id)));
}
