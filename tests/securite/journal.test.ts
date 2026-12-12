import { describe, expect, it } from 'vitest';
import { api, reinitialiser } from '@/../tests/helpers/api';

describe('T5 - conformite du journal', () => {
  it('ANO-ENF-CONF-01 - aucun telephone, mot de passe ou GPS temoin', async () => {
    await reinitialiser();
    const telephone = '+237699998877';
    const motDePasse = 'MotDePasseTemoin-unique';
    const latitude = 4.123456;
    const longitude = 9.765432;
    await api('POST', '/api/auth/inscription', {
      corps: { nom: 'Temoin Journal', telephone, motDePasse },
    });
    await api('POST', '/api/auth/connexion', {
      corps: { telephone, motDePasse },
    });
    await api('POST', '/api/chauffeurs', {
      corps: {
        nom: 'Temoin Chauffeur', telephone: '+237699998878', motDePasse,
        permis: 'LT7654321', plaque: 'LT 765 AB', dateNaissance: '1990-05-14',
        anneeMoto: 2022, position: { lat: latitude, lon: longitude },
      },
    });
    // Journal lu par la route de test du kit (énoncé, § 6 : routes de l'API et tests/helpers).
    const lecture = await api<{ lignes: string[] }>('GET', '/api/test/journal');
    expect(lecture.statut).toBe(200);
    const journal = lecture.donnees.lignes.join('\n');
    expect(journal).not.toContain(telephone);
    expect(journal).not.toContain(motDePasse);
    expect(journal).not.toContain(String(latitude));
    expect(journal).not.toContain(String(longitude));
  });
});
