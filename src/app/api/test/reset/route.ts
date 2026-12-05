import { chargerDonneesDemo } from '@/api/donneesDemo';
import { json, modeTest, traiter } from '@/api/http';
import { ErreurMetier } from '@/services/services';

/** Mode test : remet les données de démonstration. */
export async function POST() {
  return traiter(async () => {
    if (!modeTest()) throw new ErreurMetier(404, 'introuvable');
    await chargerDonneesDemo(true);
    return json({ ok: true });
  });
}
