import { describe, expect, it } from 'vitest';
import { jwtVerify, SignJWT } from 'jose';
import { api, jetonAdmin, reinitialiser } from '@/../tests/helpers/api';

describe('T1 - cle de signature des jetons', () => {
  it('ANO: ENF-SEC-02 - verifie le jeton avec JWT_SECRET', async () => {
    await reinitialiser();
    const jeton = await jetonAdmin();
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    await expect(jwtVerify(jeton, secret, { algorithms: ['HS256'] })).resolves.toBeDefined();
  });
});

describe('T2 - jetons forges', () => {
  it.each([
    ['algorithme none', 'header-none'],
    ['cle inconnue', 'cle-inconnue'],
    ['charge modifiee', 'charge-modifiee'],
    ['signature retiree', 'sans-signature'],
  ])('401 pour %s', async (_nom, variante) => {
    await reinitialiser();
    const vrai = await jetonAdmin();
    const parties = vrai.split('.');
    let forge: string;
    if (variante === 'header-none') {
      forge = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${parties[1]}.`;
    } else if (variante === 'sans-signature') {
      forge = `${parties[0]}.${parties[1]}.`;
    } else if (variante === 'cle-inconnue') {
      forge = await new SignJWT({ role: 'admin', nom: 'Forge' })
        .setProtectedHeader({ alg: 'HS256' }).setSubject('admin')
        .sign(new TextEncoder().encode('cle-inconnue'));
    } else {
      const charge = Buffer.from(JSON.stringify({ role: 'admin', nom: 'Forge', sub: 'admin' })).toString('base64url');
      forge = `${parties[0]}.${charge}.${parties[2]}`;
    }
    for (const url of ['/api/admin/stats', '/api/courses/crs-demo-1']) {
      const r = await api('GET', url, { jeton: forge });
      expect(r.statut).toBe(401);
    }
  });
});
