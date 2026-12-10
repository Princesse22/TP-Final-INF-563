import { describe, expect, it } from 'vitest';
import { api, reinitialiser } from '@/../tests/helpers/api';
import { lignesJournal } from '@/infra/journal';

describe('T5 - conformite du journal', () => {
  it('ENO: ENF-CONF-01 - aucun telephone, mot de passe ou GPS temoin', async () => {
    await reinitialiser();
    lignesJournal.length = 0;
    const telephone = '+237699998877';
    const motDePasse = 'MotDePasseTemoin-unique';
    await api('POST', '/api/auth/inscription', {
      corps: { nom: 'Temoin Journal', telephone, motDePasse },
    });
    await api('POST', '/api/auth/connexion', {
      corps: { telephone, motDePasse },
    });
    const journal = lignesJournal.join('\n');
    expect(journal).not.toContain(telephone);
    expect(journal).not.toContain(motDePasse);
    expect(journal).not.toMatch(/latitude|longitude|[-]?4\.[0-9]{4,}/);
  });
});
