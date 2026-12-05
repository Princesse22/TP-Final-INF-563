import { json, modeTest, traiter } from '@/api/http';
import { lignesJournal } from '@/infra/journal';
import { ErreurMetier } from '@/services/services';

/** Mode test : lire le journal applicatif (observabilité). */
export async function GET() {
  return traiter(async () => {
    if (!modeTest()) throw new ErreurMetier(404, 'introuvable');
    return json({ lignes: lignesJournal.slice(-200) });
  });
}
