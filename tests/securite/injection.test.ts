import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Commentaires } from '@/app/chauffeurs/[id]/Commentaires';
import { api, jetonAdmin, reinitialiser } from '@/../tests/helpers/api';

describe('T3 - contenu injectable', () => {
  it('ANO-ENF-SEC-03 / EF-NOT-03 - affiche le commentaire comme du texte', () => {
    const charge = '<img src=x onerror=alert(1)>';
    const html = renderToStaticMarkup(
      React.createElement(Commentaires, { avis: [{ note: 4, commentaire: charge, le: null }] }),
    );
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});

describe('T4 - injections MongoDB', () => {
  it('EF-ADM-01 - traite q comme du texte', async () => {
    await reinitialiser();
    const jeton = await jetonAdmin();
    const trouve = await api('GET', '/api/admin/courses?q=A%C3%AFcha', { jeton });
    expect(trouve.statut).toBe(200);
    expect(trouve.donnees).toHaveLength(1);
    for (const q of ['.*', '<script>', '{$ne:null}', '$where']) {
      const r = await api('GET', `/api/admin/courses?q=${encodeURIComponent(q)}`, { jeton });
      expect(r.statut).toBe(200);
      expect(r.donnees).toHaveLength(0);
    }
  });

  it('EF-AUT-02 - refuse une connexion avec des objets', async () => {
    await reinitialiser();
    const r = await api('POST', '/api/auth/connexion', {
      corps: { telephone: { $ne: null }, motDePasse: { $ne: null } },
    });
    expect([400, 401]).toContain(r.statut);
  });
});
