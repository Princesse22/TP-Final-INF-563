/**
 * Lot 3 — Tests unitaires de la validation F1 (inscription chauffeur) et EF-AUT-01 (passager).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, EF-CHF-01 à 09, EF-AUT-01.
 *
 * Modèle du cours (séance 3), commun à tous les cas de ce fichier :
 *   SC  : un champ dans une classe d'équivalence (ou sur une valeur limite), les autres valides
 *         (« une seule classe invalide par cas », séance 4)
 *   DE  : la demande d'inscription + la date d'inscription `maintenant` (horloge injectée)
 *   g   : validerChauffeur(d, maintenant) / validerPassager(d)  (src/domain/validation.ts)
 *   RA  : l'ensemble des champs invalides, déduit du cahier des charges (EF-CHF-09 : tous les
 *         champs invalides, et seulement eux)
 *   N   : différence symétrique entre les champs signalés et RA (champs en trop + champs manquants)
 *   Tol : ∅ — une règle de validation est booléenne, aucun écart n'est acceptable
 *   res : PASS si N = ∅
 * Le texte des messages n'est pas spécifié : on vérifie seulement que c'est une chaîne non vide.
 *
 * Les tests préfixés ANO- échouent sur la version G03 : leur oracle vient du cahier des charges,
 * le préfixe est posé après exécution pour les classer (job séparé, npm run test:ano).
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { validerChauffeur, validerPassager } from '@/domain/validation';

type Demande = Record<string, unknown>;

// Demande valide de référence : uniquement des caractères ASCII, pour qu'un défaut sur un
// champ (ex. les accents du nom) ne fasse pas échouer les cas qui portent sur un autre champ.
const VALIDE: Demande = {
  nom: 'Jean Mbarga',
  telephone: '+237699123456',
  motDePasse: 'motdepasse',
  permis: 'LT1234567',
  plaque: 'LT 123 AB',
  dateNaissance: '1990-05-15',
  anneeMoto: 2022,
  position: { lat: 4.0511, lon: 9.7679 },
};
const CHAMPS = Object.keys(VALIDE);

// Horloges (Douala = UTC+1 sans heure d'été ; le processus de test tourne en TZ=UTC)
const J = new Date('2026-11-23T09:00:00Z');                    // 23/11/2026 10:00 à Douala
const VEILLE_MINUIT = new Date('2026-11-23T22:59:59Z');        // 23/11/2026 23:59:59 à Douala
const MINUIT = new Date('2026-11-23T23:00:00Z');               // 24/11/2026 00:00:00 à Douala (déjà le 23 en UTC)
const VEILLE_NOUVEL_AN = new Date('2026-12-31T22:59:59Z');     // 31/12/2026 23:59:59 à Douala
const NOUVEL_AN = new Date('2026-12-31T23:00:00Z');            // 01/01/2027 00:00:00 à Douala (encore 2026 en UTC)

const avec = (champ: string, valeur: unknown): Demande => ({ ...VALIDE, [champ]: valeur });

/** Oracle : N = différence symétrique (champs signalés Δ RA), Tol = ∅ ; messages non vides. */
function verifier(erreurs: Record<string, string>, attendus: string[]) {
  const obtenus = Object.keys(erreurs);
  const N = [
    ...obtenus.filter(c => !attendus.includes(c)).map(c => `en trop : ${c}`),
    ...attendus.filter(c => !obtenus.includes(c)).map(c => `manquant : ${c}`),
  ];
  expect(N).toEqual([]);
  for (const c of obtenus) {
    expect(typeof erreurs[c]).toBe('string');
    expect(erreurs[c].length).toBeGreaterThan(0);
  }
}
const chauffeur = (d: Demande, maintenant = J) => validerChauffeur(d as never, maintenant);

// ───────────────────────────── EF-CHF-09 / 11 : forme de la réponse ─────────────────────────────
describe('EF-CHF-09 — liste de tous les champs invalides', () => {
  test('CHF-09-1 demande entièrement valide → aucune erreur', () => {
    verifier(chauffeur(VALIDE), []);
  });
  test('CHF-09-2 demande vide → les 8 champs sont signalés', () => {
    verifier(chauffeur({}), CHAMPS);
  });
  test('CHF-09-3 tous les champs invalides → les 8 champs sont signalés', () => {
    verifier(chauffeur({
      nom: '1', telephone: '0699', motDePasse: 'court', permis: 'X', plaque: 'X',
      dateNaissance: '1990-13-45', anneeMoto: 1990, position: { lat: 91, lon: 0 },
    }), CHAMPS);
  });
  test('CHF-09-4 deux champs invalides → exactement ces deux champs', () => {
    verifier(chauffeur({ ...VALIDE, permis: 'lt1234567', plaque: 'LT123AB' }), ['permis', 'plaque']);
  });
});

// ───────────────────────────── EF-CHF-01 : nom ─────────────────────────────
// Classes : longueur [2 ; 50] (limites 1|2 et 50|51), 1er caractère lettre, alphabet autorisé
// (lettres Unicode, espace, tiret, apostrophe), type chaîne.
describe('EF-CHF-01 — nom', () => {
  test.each([
    { id: 'CHF-01-V1', nom: 'Jo', raison: 'longueur minimale 2' },
    { id: 'CHF-01-V2', nom: 'Jea', raison: 'min + 1' },
    { id: 'CHF-01-V3', nom: 'J' + 'a'.repeat(48), raison: 'max − 1 = 49' },
    { id: 'CHF-01-V4', nom: 'J' + 'a'.repeat(49), raison: 'longueur maximale 50' },
    { id: 'CHF-01-V5', nom: 'Jean-Paul', raison: 'tiret (exemple du CdC)' },
    { id: 'CHF-01-V6', nom: "O'Neil Kamga", raison: 'apostrophe et espace' },
    { id: 'CHF-01-V7', nom: 'jean paul', raison: 'minuscule initiale : une lettre' },
  ])('$id nom « $nom » valide ($raison)', ({ nom }) => {
    verifier(chauffeur(avec('nom', nom)), []);
  });

  test.each([
    { id: 'CHF-01-I1', nom: '', raison: 'vide' },
    { id: 'CHF-01-I2', nom: 'J', raison: 'min − 1 = 1' },
    { id: 'CHF-01-I3', nom: 'J' + 'a'.repeat(50), raison: 'max + 1 = 51' },
    { id: 'CHF-01-I4', nom: 'é'.repeat(51), raison: 'max + 1 = 51, accentué' },
    { id: 'CHF-01-I5', nom: '-Paul', raison: 'commence par un tiret' },
    { id: 'CHF-01-I6', nom: ' Paul', raison: 'commence par une espace' },
    { id: 'CHF-01-I7', nom: "'Paul", raison: 'commence par une apostrophe' },
    { id: 'CHF-01-I8', nom: 'Paul2', raison: 'chiffre' },
    { id: 'CHF-01-I9', nom: 'Jean_Paul', raison: 'souligné' },
    { id: 'CHF-01-I10', nom: 'Jean P.', raison: 'point' },
    { id: 'CHF-01-I11', nom: '<script>', raison: 'chevrons' },
  ])('$id nom « $nom » refusé ($raison)', ({ nom }) => {
    verifier(chauffeur(avec('nom', nom)), ['nom']);
  });

  test.each([
    { id: 'CHF-01-T1', nom: null }, { id: 'CHF-01-T2', nom: 42 }, { id: 'CHF-01-T3', nom: undefined },
  ])('$id nom de type non chaîne ($nom) refusé', ({ nom }) => {
    verifier(chauffeur(avec('nom', nom)), ['nom']);
  });

  // Lettres Unicode accentuées : le CdC les autorise explicitement et donne ces exemples.
  test.each([
    { id: 'CHF-01-A1', nom: 'Paul Ngô', raison: 'exemple du CdC' },
    { id: 'CHF-01-A2', nom: "Hervé N'Diaye", raison: 'exemple du CdC' },
    { id: 'CHF-01-A3', nom: 'Éric', raison: 'commence par une lettre accentuée' },
    { id: 'CHF-01-A4', nom: 'François Bétí', raison: 'ç, é, í' },
    { id: 'CHF-01-A5', nom: 'é'.repeat(50), raison: 'longueur maximale 50, accentué' },
  ])('ANO-EF-CHF-01 $id nom « $nom » valide ($raison)', ({ nom }) => {
    verifier(chauffeur(avec('nom', nom)), []);
  });
});

// ───────────────────────────── EF-CHF-02 : téléphone ─────────────────────────────
// Classes : préfixe « +237 », nombre de chiffres = 9 (limites 8|9|10), 1er chiffre ∈ {6, 2},
// pas d'espace, type chaîne.
describe('EF-CHF-02 — téléphone', () => {
  test.each([
    { id: 'CHF-02-V1', tel: '+237699123456', raison: 'exemple du CdC, commence par 6' },
    { id: 'CHF-02-V2', tel: '+237222123456', raison: 'commence par 2' },
  ])('$id « $tel » valide ($raison)', ({ tel }) => {
    verifier(chauffeur(avec('telephone', tel)), []);
  });

  test.each([
    { id: 'CHF-02-I1', tel: '+2376991234567', raison: '10 chiffres (max + 1)' },
    { id: 'CHF-02-I2', tel: '+237599123456', raison: '1er chiffre 5' },
    { id: 'CHF-02-I3', tel: '+237799123456', raison: '1er chiffre 7' },
    { id: 'CHF-02-I4', tel: '237699123456', raison: 'sans +' },
    { id: 'CHF-02-I5', tel: '00237699123456', raison: 'préfixe 00' },
    { id: 'CHF-02-I6', tel: '+237 699123456', raison: 'espace' },
    { id: 'CHF-02-I7', tel: '699123456', raison: 'sans indicatif' },
    { id: 'CHF-02-I8', tel: '+23769912345a', raison: 'lettre' },
    { id: 'CHF-02-I9', tel: '', raison: 'vide' },
    { id: 'CHF-02-I10', tel: null, raison: 'non chaîne' },
    { id: 'CHF-02-I11', tel: ['+237699123456'], raison: 'tableau contenant un numéro valide (non chaîne)' },
    { id: 'CHF-02-I12', tel: 'x+237699123456', raison: 'caractère avant +237' },
  ])('$id « $tel » refusé ($raison)', ({ tel }) => {
    verifier(chauffeur(avec('telephone', tel)), ['telephone']);
  });

  test.each([
    { id: 'CHF-02-A1', tel: '+23769912345', raison: '8 chiffres (min − 1), 1er chiffre 6' },
    { id: 'CHF-02-A2', tel: '+23722212345', raison: '8 chiffres (min − 1), 1er chiffre 2' },
  ])('ANO-EF-CHF-02 $id « $tel » refusé ($raison)', ({ tel }) => {
    verifier(chauffeur(avec('telephone', tel)), ['telephone']);
  });
});

// ───────────────────────────── EF-CHF-03 : mot de passe ─────────────────────────────
describe('EF-CHF-03 — mot de passe (8 caractères au moins)', () => {
  test.each([
    { id: 'CHF-03-V1', mdp: 'abcdefgh', raison: 'limite 8' },
    { id: 'CHF-03-V2', mdp: 'abcdefghi', raison: '9' },
  ])('$id longueur valide ($raison)', ({ mdp }) => {
    verifier(chauffeur(avec('motDePasse', mdp)), []);
  });
  test.each([
    { id: 'CHF-03-I1', mdp: 'abcdefg', raison: '7 (limite − 1)' },
    { id: 'CHF-03-I2', mdp: '', raison: 'vide' },
    { id: 'CHF-03-I3', mdp: null, raison: 'non chaîne' },
    { id: 'CHF-03-I4', mdp: 12345678, raison: 'nombre à 8 chiffres, non chaîne' },
  ])('$id refusé ($raison)', ({ mdp }) => {
    verifier(chauffeur(avec('motDePasse', mdp)), ['motDePasse']);
  });
});

// ───────────────────────────── EF-CHF-04 : permis ─────────────────────────────
describe('EF-CHF-04 — permis (2 majuscules + 7 chiffres)', () => {
  test('CHF-04-V1 « LT1234567 » valide (exemple du CdC)', () => {
    verifier(chauffeur(avec('permis', 'LT1234567')), []);
  });
  test.each([
    { id: 'CHF-04-I1', permis: 'LT123456', raison: '6 chiffres' },
    { id: 'CHF-04-I2', permis: 'LT12345678', raison: '8 chiffres' },
    { id: 'CHF-04-I3', permis: 'lt1234567', raison: 'minuscules' },
    { id: 'CHF-04-I4', permis: 'Lt1234567', raison: '2e lettre minuscule' },
    { id: 'CHF-04-I5', permis: 'L1234567', raison: '1 seule lettre' },
    { id: 'CHF-04-I6', permis: 'LTA123456', raison: '3 lettres' },
    { id: 'CHF-04-I7', permis: 'LT 1234567', raison: 'espace' },
    { id: 'CHF-04-I8', permis: '1234567LT', raison: 'ordre inversé' },
    { id: 'CHF-04-I9', permis: '', raison: 'vide' },
    { id: 'CHF-04-I10', permis: ['LT1234567'], raison: 'tableau contenant un permis valide (non chaîne)' },
    { id: 'CHF-04-I11', permis: 'xLT1234567', raison: 'caractère avant les lettres' },
  ])('$id « $permis » refusé ($raison)', ({ permis }) => {
    verifier(chauffeur(avec('permis', permis)), ['permis']);
  });
});

// ───────────────────────────── EF-CHF-05 : plaque ─────────────────────────────
// La longueur maximale valide du motif est 10 (« CE 4567 CD ») : la borne de 12 caractères ne peut
// pas être atteinte par une plaque au bon format (noté comme observation, pas comme défaut).
describe('EF-CHF-05 — plaque', () => {
  test.each([
    { id: 'CHF-05-V1', plaque: 'LT 123 AB', raison: '3 chiffres (exemple du CdC)' },
    { id: 'CHF-05-V2', plaque: 'CE 4567 CD', raison: '4 chiffres (exemple du CdC)' },
  ])('$id « $plaque » valide ($raison)', ({ plaque }) => {
    verifier(chauffeur(avec('plaque', plaque)), []);
  });
  test.each([
    { id: 'CHF-05-I1', plaque: 'LT 12 AB', raison: '2 chiffres' },
    { id: 'CHF-05-I2', plaque: 'LT 12345 AB', raison: '5 chiffres' },
    { id: 'CHF-05-I3', plaque: 'LT123AB', raison: 'sans espaces' },
    { id: 'CHF-05-I4', plaque: 'lt 123 ab', raison: 'minuscules' },
    { id: 'CHF-05-I5', plaque: 'LT  123 AB', raison: 'double espace' },
    { id: 'CHF-05-I6', plaque: 'LT 123 AB ', raison: 'espace finale' },
    { id: 'CHF-05-I7', plaque: 'LTX 123 AB', raison: '3 lettres au début' },
    { id: 'CHF-05-I8', plaque: 'LT 123 A', raison: '1 lettre à la fin' },
    { id: 'CHF-05-I9', plaque: '', raison: 'vide' },
    { id: 'CHF-05-I10', plaque: 'LT 1234 ABCDE', raison: '13 caractères (> 12), ajouté après la couverture' },
  ])('$id « $plaque » refusée ($raison)', ({ plaque }) => {
    verifier(chauffeur(avec('plaque', plaque)), ['plaque']);
  });
});

// ───────────────────────────── EF-CHF-06 : date de naissance et âge ─────────────────────────────
// Classes : format AAAA-MM-JJ valide / invalide ; âge ≥ 21 révolus / < 21 ; date de Douala.
// Limites à 3 valeurs autour du 21e anniversaire (veille, jour J, lendemain) et autour de minuit
// à Douala (qui n'est pas minuit UTC).
describe('EF-CHF-06 — date de naissance', () => {
  test.each([
    { id: 'CHF-06-V1', naissance: '2005-11-22', le: J, raison: '21 ans depuis la veille' },
    { id: 'CHF-06-V2', naissance: '2005-11-23', le: J, raison: '21e anniversaire le jour même' },
    { id: 'CHF-06-V3', naissance: '2005-10-24', le: J, raison: 'mois antérieur' },
    { id: 'CHF-06-V4', naissance: '2004-02-29', le: J, raison: '29 février d\'une année bissextile' },
    { id: 'CHF-06-V5', naissance: '1900-01-01', le: J, raison: 'aucun âge maximum dans le CdC' },
    { id: 'CHF-06-V6', naissance: '2005-11-24', le: MINUIT, raison: 'à 00:00 Douala le 24/11 (23:00 UTC le 23/11)' },
    { id: 'CHF-06-V7', naissance: '2006-01-01', le: NOUVEL_AN, raison: 'à 00:00 Douala le 01/01/2027 (encore 2026 en UTC)' },
  ])('$id né le $naissance : accepté ($raison)', ({ naissance, le }) => {
    verifier(chauffeur(avec('dateNaissance', naissance), le), []);
  });

  test.each([
    { id: 'CHF-06-I1', naissance: '2006-11-23', le: J, raison: '20 ans' },
    { id: 'CHF-06-I2', naissance: '2006-01-01', le: VEILLE_NOUVEL_AN, raison: 'veille du 21e anniversaire à Douala' },
    { id: 'CHF-06-I3', naissance: '2027-01-01', le: J, raison: 'date future' },
  ])('$id né le $naissance : refusé ($raison)', ({ naissance, le }) => {
    verifier(chauffeur(avec('dateNaissance', naissance), le), ['dateNaissance']);
  });

  test.each([
    { id: 'CHF-06-F1', naissance: '2005-02-29', raison: '29/02 d\'une année non bissextile' },
    { id: 'CHF-06-F2', naissance: '2005-04-31', raison: '31 avril' },
    { id: 'CHF-06-F3', naissance: '2005-13-01', raison: 'mois 13' },
    { id: 'CHF-06-F4', naissance: '2005-00-10', raison: 'mois 0' },
    { id: 'CHF-06-F5', naissance: '2005-11-00', raison: 'jour 0' },
    { id: 'CHF-06-F6', naissance: '1990-5-15', raison: 'mois sur un chiffre' },
    { id: 'CHF-06-F7', naissance: '15/05/1990', raison: 'format JJ/MM/AAAA' },
    { id: 'CHF-06-F8', naissance: '', raison: 'vide' },
    { id: 'CHF-06-F9', naissance: null, raison: 'non chaîne' },
    { id: 'CHF-06-F10', naissance: 19900515, raison: 'nombre' },
    { id: 'CHF-06-F11', naissance: ['1990-05-15'], raison: 'tableau contenant une date valide (non chaîne)' },
  ])('$id format invalide « $naissance » ($raison)', ({ naissance }) => {
    verifier(chauffeur(avec('dateNaissance', naissance)), ['dateNaissance']);
  });

  // Le CdC donne ce cas mot pour mot : né le 24/11/2005, il n'a pas 21 ans le 23/11/2026.
  test.each([
    { id: 'CHF-06-A1', naissance: '2005-11-24', le: J, raison: 'exemple du CdC : la veille du 21e anniversaire' },
    { id: 'CHF-06-A2', naissance: '2005-12-31', le: J, raison: 'même année de naissance, anniversaire pas encore passé' },
    { id: 'CHF-06-A3', naissance: '2005-11-24', le: VEILLE_MINUIT, raison: '23:59:59 Douala le 23/11' },
  ])('ANO-EF-CHF-06 $id né le $naissance : refusé ($raison)', ({ naissance, le }) => {
    verifier(chauffeur(avec('dateNaissance', naissance), le), ['dateNaissance']);
  });
});

// ───────────────────────────── EF-CHF-07 : année de la moto ─────────────────────────────
// Intervalle [année courante − 9 ; année courante] à Douala. En 2026 : [2017 ; 2026].
describe('EF-CHF-07 — année de la moto', () => {
  test.each([
    { id: 'CHF-07-V1', annee: 2017, le: J, raison: 'borne basse 2026 − 9' },
    { id: 'CHF-07-V2', annee: 2018, le: J, raison: 'borne basse + 1' },
    { id: 'CHF-07-V3', annee: 2025, le: J, raison: 'borne haute − 1' },
    { id: 'CHF-07-V4', annee: 2026, le: J, raison: 'borne haute' },
    { id: 'CHF-07-V5', annee: 2027, le: NOUVEL_AN, raison: 'déjà 2027 à Douala' },
    { id: 'CHF-07-V6', annee: 2018, le: NOUVEL_AN, raison: 'nouvelle borne basse 2027 − 9' },
  ])('$id $annee acceptée ($raison)', ({ annee, le }) => {
    verifier(chauffeur(avec('anneeMoto', annee), le), []);
  });
  test.each([
    { id: 'CHF-07-I1', annee: 2016, le: J, raison: 'borne basse − 1' },
    { id: 'CHF-07-I2', annee: 2027, le: J, raison: 'borne haute + 1' },
    { id: 'CHF-07-I3', annee: 2027, le: VEILLE_NOUVEL_AN, raison: 'encore 2026 à Douala' },
    { id: 'CHF-07-I4', annee: 2017, le: NOUVEL_AN, raison: '2027 − 10 à Douala' },
    { id: 'CHF-07-I5', annee: 2020.5, le: J, raison: 'non entier' },
    { id: 'CHF-07-I6', annee: Number.NaN, le: J, raison: 'NaN' },
    { id: 'CHF-07-I7', annee: null, le: J, raison: 'absente' },
  ])('$id $annee refusée ($raison)', ({ annee, le }) => {
    verifier(chauffeur(avec('anneeMoto', annee), le), ['anneeMoto']);
  });
});

// ───────────────────────────── EF-CHF-08 : position ─────────────────────────────
describe('EF-CHF-08 — position', () => {
  test.each([
    { id: 'CHF-08-V1', position: { lat: -90, lon: 0 }, raison: 'lat borne basse' },
    { id: 'CHF-08-V2', position: { lat: 90, lon: 0 }, raison: 'lat borne haute' },
    { id: 'CHF-08-V3', position: { lat: 0, lon: -180 }, raison: 'lon borne basse' },
    { id: 'CHF-08-V4', position: { lat: 0, lon: 180 }, raison: 'lon borne haute' },
    { id: 'CHF-08-V5', position: { lat: 48.8566, lon: 2.3522 }, raison: 'hors Douala : aucune zone exigée' },
  ])('$id position acceptée ($raison)', ({ position }) => {
    verifier(chauffeur(avec('position', position)), []);
  });
  test.each([
    { id: 'CHF-08-I1', position: { lat: -90.000001, lon: 0 }, raison: 'lat < −90' },
    { id: 'CHF-08-I2', position: { lat: 90.000001, lon: 0 }, raison: 'lat > 90' },
    { id: 'CHF-08-I3', position: { lat: 0, lon: -180.000001 }, raison: 'lon < −180' },
    { id: 'CHF-08-I4', position: { lat: 0, lon: 180.000001 }, raison: 'lon > 180' },
    { id: 'CHF-08-I5', position: { lat: Number.NaN, lon: 0 }, raison: 'NaN' },
    { id: 'CHF-08-I6', position: { lat: 0, lon: Number.POSITIVE_INFINITY }, raison: '+∞' },
    { id: 'CHF-08-I7', position: { lat: 4.05 }, raison: 'lon absente' },
    { id: 'CHF-08-I8', position: null, raison: 'absente' },
  ])('$id refusée ($raison)', ({ position }) => {
    verifier(chauffeur(avec('position', position)), ['position']);
  });
});

// ───────────────────────────── ENF-HOR-01 : horloge injectée ─────────────────────────────
// Doublure : on fausse l'horloge système (vi.setSystemTime). La date d'inscription est celle
// passée en paramètre ; si g lisait l'horloge système, l'âge et l'année de la moto changeraient.
describe('ENF-HOR-01 — la validation utilise la date d\'inscription fournie', () => {
  afterEach(() => { vi.useRealTimers(); });
  test('CHF-HOR-1 horloge système en 2000 : la date injectée (23/11/2026) fait foi', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2000-01-01T12:00:00Z'));
    verifier(chauffeur({ ...VALIDE, dateNaissance: '2005-11-23', anneeMoto: 2026 }, J), []);
  });
});

// ───────────────────────────── EF-AUT-01 : passager (mêmes règles que EF-CHF-01 à 03) ─────────────────────────────
describe('EF-AUT-01 — validation du passager', () => {
  const PASSAGER = { nom: 'Jean Mbarga', telephone: '+237677123456', motDePasse: 'motdepasse' };
  test('AUT-01-V1 passager valide → aucune erreur', () => {
    verifier(validerPassager(PASSAGER), []);
  });
  test('AUT-01-I1 passager vide → nom, téléphone et mot de passe signalés', () => {
    verifier(validerPassager({}), ['nom', 'telephone', 'motDePasse']);
  });
  test.each([
    { id: 'AUT-01-I2', champ: 'nom', valeur: 'J' },
    { id: 'AUT-01-I3', champ: 'telephone', valeur: '+2376771234567' },
    { id: 'AUT-01-I4', champ: 'motDePasse', valeur: 'abcdefg' },
  ])('$id $champ « $valeur » refusé', ({ champ, valeur }) => {
    verifier(validerPassager({ ...PASSAGER, [champ]: valeur }), [champ]);
  });
  test("ANO-EF-AUT-01 AUT-01-A1 nom accentué « Aïcha Mbarga » (compte de démonstration) valide", () => {
    verifier(validerPassager({ ...PASSAGER, nom: 'Aïcha Mbarga' }), []);
  });
  test('ANO-EF-AUT-01 AUT-01-A2 téléphone à 8 chiffres « +23767712345 » refusé', () => {
    verifier(validerPassager({ ...PASSAGER, telephone: '+23767712345' }), ['telephone']);
  });
});
