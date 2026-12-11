/**
 * Lot 4 — API, inscription d'un chauffeur (F1, EF-CHF-09 à 11) et back-office (F9, EF-ADM-01, 02).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 2.1, § 2.9, § 5.
 * Conception : docs/lot4/etape7-routes-restantes-api.md.
 *
 * Modèle du cours (séance 3) : DE = corps / paramètres (+ horloge) ; g = la route ; RA = statut et
 * contenu exigés par le CdC ; N = égalité ; Tol = 0.
 * Les règles champ par champ sont testées en unitaire (tests/unit/validation.test.ts) ; ici, on
 * vérifie ce que seule l'API montre : 201 / 400 / 409, le format des erreurs, l'état du chauffeur
 * créé (observé par son comportement), la date de Douala prise à l'horloge de la requête.
 * Non testés (non spécifiés) : 404 sur un chauffeur inconnu ; q de plus de 50 caractères ;
 * EF-ADM-03 (nombre de lectures : lot 7, avec 10 000 courses).
 * Étiquettes ANO- posées APRÈS exécution sur G03.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { api, DEMO, jetonAdmin, jetonChauffeur, jetonPassager, reinitialiser } from '../helpers/api';
import { amenerA } from '../helpers/courses';

beforeEach(reinitialiser);

const JOUR = '2026-11-23T09:00:00Z';
const LOIN = { lat: 4.2, lon: 9.6 };                 // à plus de 15 km de tous les chauffeurs de démonstration
const CHAUFFEUR = {
  nom: 'Luc Mbida', telephone: '+237699123456', motDePasse: 'motdepasse', permis: 'LT1234567',
  plaque: 'LT 123 AB', dateNaissance: '1990-05-15', anneeMoto: 2022, position: LOIN,
};
const inscrire = (corps: unknown, maintenant = JOUR) => api('POST', '/api/chauffeurs', { corps, maintenant });

// ───────────── F1 par l'API ─────────────
describe('EF-CHF-11 — chauffeur créé : 201 { id }, disponible, 0 course, et attribuable', () => {
  test('201 { id } ; profil public disponible, 0 course ; connexion avec le rôle chauffeur', async () => {
    const r = await inscrire(CHAUFFEUR);
    expect(r.statut).toBe(201);
    const p = (await api('GET', `/api/chauffeurs/${r.donnees.id}`)).donnees;
    const c = await api('POST', '/api/auth/connexion', { corps: { telephone: CHAUFFEUR.telephone, motDePasse: CHAUFFEUR.motDePasse } });
    expect({ disponible: p.disponible, nbCourses: p.nbCourses, statut: c.statut, role: c.donnees.role, id: c.donnees.id })
      .toEqual({ disponible: true, nbCourses: 0, statut: 200, role: 'chauffeur', id: r.donnees.id });
  });
  test('disponible, non suspendu, nouveau : il est attribué à une course qui part de sa position', async () => {
    const id = (await inscrire(CHAUFFEUR)).donnees.id;
    const pas = await jetonPassager(0);
    const course = await api('POST', '/api/courses', { corps: { depart: LOIN, arrivee: { lat: 4.21, lon: 9.6 } }, jeton: pas, maintenant: JOUR });
    const r = await api('POST', `/api/courses/${course.donnees.id}/attribuer`, { jeton: pas, maintenant: JOUR });
    const lu = await api('GET', `/api/courses/${course.donnees.id}`, { jeton: pas });
    expect({ statut: r.statut, chauffeurId: lu.donnees.chauffeurId }).toEqual({ statut: 200, chauffeurId: id });
  });
});

describe('EF-CHF-09 / 10 — erreurs et doublons', () => {
  test('tous les champs invalides → 400 { erreur, erreurs } listant exactement les 8 champs', async () => {
    const r = await inscrire({ nom: '1' });
    expect(r.statut).toBe(400);
    expect(typeof r.donnees.erreur).toBe('string');
    expect(Object.keys(r.donnees.erreurs).sort())
      .toEqual(['anneeMoto', 'dateNaissance', 'motDePasse', 'nom', 'permis', 'plaque', 'position', 'telephone']);
  });
  test('un seul champ invalide (permis) → 400, erreurs = { permis } seulement', async () => {
    const r = await inscrire({ ...CHAUFFEUR, permis: 'lt1234567' });
    expect({ statut: r.statut, champs: Object.keys(r.donnees.erreurs ?? {}) }).toEqual({ statut: 400, champs: ['permis'] });
  });
  test.each([
    { compte: 'passager pas-1', telephone: DEMO.passagers[0].telephone },
    { compte: 'chauffeur chf-1', telephone: DEMO.chauffeurs[0].telephone },
    { compte: 'administrateur', telephone: DEMO.admin.telephone },
  ])('téléphone déjà utilisé par le $compte → 409', async ({ telephone }) => {
    expect((await inscrire({ ...CHAUFFEUR, telephone })).statut).toBe(409);
  });
});

describe('EF-CHF-06 / ENF-HOR-01 — âge à la date de Douala, horloge de la requête', () => {
  // Né le 24/11/2005 : 21 ans le 24/11/2026 à 00:00 Douala = 23/11/2026 23:00 UTC.
  test('à 00:00:00 Douala le 24/11/2026 (23:00 UTC le 23) → 201', async () => {
    expect((await inscrire({ ...CHAUFFEUR, dateNaissance: '2005-11-24' }, '2026-11-23T23:00:00Z')).statut).toBe(201);
  });
  test('ANO-EF-CHF-06 à 23:59:59 Douala le 23/11/2026 → 400 (exemple du CdC)', async () => {
    const r = await inscrire({ ...CHAUFFEUR, dateNaissance: '2005-11-24' }, '2026-11-23T22:59:59Z');
    expect({ statut: r.statut, champs: Object.keys(r.donnees.erreurs ?? {}) }).toEqual({ statut: 400, champs: ['dateNaissance'] });
  });
});

describe('EF-CHF-01 — nom accentué par l\'API', () => {
  test('ANO-EF-CHF-01 « Hervé Kamga » → 201', async () => {
    expect((await inscrire({ ...CHAUFFEUR, nom: 'Hervé Kamga' })).statut).toBe(201);
  });
});

// ───────────── F9 — back-office ─────────────
describe('EF-ADM-01 / 02 — accès réservé à l\'administrateur', () => {
  test.each([
    { route: '/api/admin/courses', qui: 'administrateur', statut: 200 },
    { route: '/api/admin/courses', qui: 'passager', statut: 403 },
    { route: '/api/admin/courses', qui: 'chauffeur', statut: 403 },
    { route: '/api/admin/courses', qui: 'sans jeton', statut: 401 },
    { route: '/api/admin/stats', qui: 'administrateur', statut: 200 },
    { route: '/api/admin/stats', qui: 'passager', statut: 403 },
    { route: '/api/admin/stats', qui: 'chauffeur', statut: 403 },
    { route: '/api/admin/stats', qui: 'sans jeton', statut: 401 },
  ])('$route par $qui → $statut', async ({ route, qui, statut }) => {
    const jeton = qui === 'administrateur' ? await jetonAdmin() : qui === 'passager' ? await jetonPassager(0)
      : qui === 'chauffeur' ? await jetonChauffeur('chf-1') : undefined;
    expect((await api('GET', route, { jeton })).statut).toBe(statut);
  });
});

describe('EF-ADM-01 — filtre par état et recherche', () => {
  /** Une course DEMANDEE de pas-1 en plus de la course démo crs-demo-1 (PAYEE, Aïcha / Paul Ngô). */
  async function lister(params: string) {
    await amenerA('DEMANDEE');
    const r = await api('GET', `/api/admin/courses${params}`, { jeton: await jetonAdmin() });
    expect(r.statut).toBe(200);
    return r.donnees as { id: string; etat: string }[];
  }
  test('statut=PAYEE → seulement des courses PAYEE, dont crs-demo-1', async () => {
    const l = await lister('?statut=PAYEE');
    expect({ etats: [...new Set(l.map(c => c.etat))], demo: l.some(c => c.id === 'crs-demo-1') }).toEqual({ etats: ['PAYEE'], demo: true });
  });
  test('statut=DEMANDEE → seulement des courses DEMANDEE, pas crs-demo-1', async () => {
    const l = await lister('?statut=DEMANDEE');
    expect({ etats: [...new Set(l.map(c => c.etat))], demo: l.some(c => c.id === 'crs-demo-1'), nb: l.length })
      .toEqual({ etats: ['DEMANDEE'], demo: false, nb: 1 });
  });
  test.each([
    { q: 'aïcha', trouve: true, verifie: 'passager, minuscules' },
    { q: 'MBARGA', trouve: true, verifie: 'passager, majuscules' },
    { q: 'paul ngô', trouve: true, verifie: 'chauffeur, minuscules' },
    { q: 'NGÔ', trouve: true, verifie: 'chauffeur, majuscules accentuées' },
    { q: 'essomba', trouve: false, verifie: 'passager sans course' },
  ])('q=« $q » → crs-demo-1 trouvée : $trouve ($verifie)', async ({ q, trouve }) => {
    const l = await lister(`?statut=PAYEE&q=${encodeURIComponent(q)}`);
    expect(l.some(c => c.id === 'crs-demo-1')).toBe(trouve);
  });
  test.each([
    { q: '.*', verifie: 'joker d\'expression régulière' },
    { q: '(', verifie: 'expression régulière invalide' },
    { q: '[a-z]', verifie: 'classe de caractères' },
  ])('q=« $q » traité comme du texte → 200, aucune course ($verifie)', async ({ q }) => {
    const l = await lister(`?q=${encodeURIComponent(q)}`);
    expect(l.length).toBe(0);
  });
});

describe('EF-ADM-02 — statistiques sur les courses PAYEE', () => {
  test('données de démonstration : 1 course, 600, 90, chf-1 { 1 course, 510 nets }', async () => {
    const s = (await api('GET', '/api/admin/stats', { jeton: await jetonAdmin() })).donnees;
    const chf1 = s.parChauffeur.find((x: { id: string }) => x.id === 'chf-1');
    expect({ nbCourses: s.nbCourses, chiffreAffaires: s.chiffreAffaires, commissions: s.commissions, chf1 })
      .toEqual({ nbCourses: 1, chiffreAffaires: 600, commissions: 90, chf1: { id: 'chf-1', nom: 'Paul Ngô', nbCourses: 1, revenusNets: 510 } });
  });
  test('une course TERMINEE (non payée) ne change pas les statistiques', async () => {
    const admin = await jetonAdmin();
    const avant = (await api('GET', '/api/admin/stats', { jeton: admin })).donnees;
    await amenerA('TERMINEE');
    expect((await api('GET', '/api/admin/stats', { jeton: admin })).donnees).toEqual(avant);
  });
});
