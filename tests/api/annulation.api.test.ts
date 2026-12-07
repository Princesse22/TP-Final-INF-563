/**
 * Lot 4 — API, annulation d'une course (F6, règles R1 à R5) et ses effets (EF-ATT-03, EF-ATT-04).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 2.6 (table de décision).
 * Conception : docs/lot4/etape5-annulation-api.md.
 *
 * Modèle du cours (séance 3) :
 *   DE  : une course amenée dans un état (acceptation à T0), qui annule, à T0 + délai
 *   g   : POST /api/courses/:id/annuler (horloge de test : en-tête X-Test-Now)
 *   RA  : { statut, état, fraisAnnulation, chf-1 disponible } d'après la table R1 à R5
 *   N   : égalité de l'objet ; Tol = 0 (FCFA entiers)
 *
 * Observation par l'API seulement : le profil public GET /api/chauffeurs/:id expose `disponible`
 * (pas les avertissements). « Redevient disponible » ⇒ disponible: true ; « suspendu à 3
 * avertissements » ⇒ disponible: false ET plus attribuable. `annuleePar` n'est pas vérifié :
 * le CdC ne nomme pas ce champ (il nomme `fraisAnnulation`).
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { api, reinitialiser } from '../helpers/api';
import { agir, amenerA, etatDe, T0, type CourseTest, type Etat } from '../helpers/courses';

beforeEach(reinitialiser);

const plus = (s: number) => new Date(new Date(T0).getTime() + s * 1000).toISOString();
const disponible = async (id = 'chf-1') => (await api('GET', `/api/chauffeurs/${id}`)).donnees.disponible as boolean;

/** Annule la course au nom de `qui`, `delai` secondes après l'acceptation (faite à T0). */
async function annuler(c: CourseTest, qui: 'passager' | 'chauffeur', delai: number) {
  const jeton = qui === 'passager' ? c.jetons.passager : c.jetons.chauffeur!;
  return api('POST', `/api/courses/${c.id}/annuler`, { jeton, maintenant: plus(delai) });
}
async function lire(c: CourseTest) {
  return (await api('GET', `/api/courses/${c.id}`, { jeton: c.jetons.admin })).donnees;
}

// ───────────── Cas unitaires : un par règle, limites du délai de 120 s ─────────────
interface Cas {
  id: string; regle: string; qui: 'passager' | 'chauffeur'; etat: Etat; delai: number; frais: number; verifie: string;
  /** Posée APRÈS exécution sur G03 si le cas échoue (jamais déduite du code). */
  ano?: string;
}
describe('F6 — table de décision R1 à R5', () => {
  const CAS: Cas[] = [
    { id: 'A1', regle: 'R1', qui: 'passager', etat: 'DEMANDEE', delai: 0, frais: 0, verifie: 'aucun chauffeur concerné' },
    { id: 'A2', regle: 'R2', qui: 'passager', etat: 'ACCEPTEE', delai: 0, frais: 0, verifie: 'annulation immédiate' },
    { id: 'A3', regle: 'R2', qui: 'passager', etat: 'ACCEPTEE', delai: 119, frais: 0, verifie: 'dernière seconde gratuite' },
    { id: 'A4', regle: 'R3', qui: 'passager', etat: 'ACCEPTEE', delai: 120, frais: 200, verifie: 'limite exacte ≥ 120 s' },
    { id: 'A5', regle: 'R3', qui: 'passager', etat: 'ACCEPTEE', delai: 121, frais: 200, verifie: 'après la limite' },
    { id: 'A6', regle: 'R4', qui: 'passager', etat: 'ARRIVEE', delai: 0, frais: 300, verifie: 'délai sans importance', ano: 'ANO-F6-R4' },
    { id: 'A7', regle: 'R4', qui: 'passager', etat: 'ARRIVEE', delai: 600, frais: 300, verifie: 'délai sans importance', ano: 'ANO-F6-R4' },
    { id: 'A8', regle: 'R5', qui: 'chauffeur', etat: 'ACCEPTEE', delai: 10, frais: 0, verifie: '1 avertissement, reste disponible' },
    { id: 'A9', regle: 'R5', qui: 'chauffeur', etat: 'ACCEPTEE', delai: 300, frais: 0, verifie: 'pas 200 : R3 ne vise que le passager' },
    { id: 'A10', regle: 'R5', qui: 'chauffeur', etat: 'ARRIVEE', delai: 600, frais: 0, verifie: 'pas 300 : R4 ne vise que le passager' },
  ];
  const verifier = async ({ qui, etat, delai, frais }: Cas) => {
    const c = await amenerA(etat);
    if (etat !== 'DEMANDEE') expect(await disponible()).toBe(false);     // précondition EF-ATT-04 : chf-1 est pris
    const r = await annuler(c, qui, delai);
    const course = await lire(c);
    expect({ statut: r.statut, etat: course.etat, frais: course.fraisAnnulation, chf1Disponible: await disponible() })
      .toEqual({ statut: 200, etat: 'ANNULEE', frais, chf1Disponible: true });
  };
  const titre = '$id $regle — $qui en $etat à +$delai s → frais $frais ($verifie)';
  test.each(CAS.filter(c => !c.ano))(titre, verifier);
  test.each(CAS.filter(c => c.ano))(`ANO-F6-R4 ${titre}`, verifier);
});

// ───────────── Séquences : avertissements et suspension (R5) ─────────────
/** Une course de pas-1 attribuée (à chf-1, seul éligible au départ), puis annulée par `qui` dans `etat`. */
async function courseAnnulee(qui: 'passager' | 'chauffeur', etat: 'ACCEPTEE' | 'ARRIVEE') {
  const c = await amenerA(etat);
  expect(c.chauffeurId).toBe('chf-1');
  expect((await annuler(c, qui, 10)).statut).toBe(200);
}
/** Nouvelle course de pas-1 : résultat de l'attribution. */
async function nouvelleAttribution() {
  const c = await amenerA('DEMANDEE');
  const r = await agir(c, 'attribuer', c.jetons.passager);
  return { statut: r.statut, etat: await etatDe(c), chauffeurId: (await lire(c)).chauffeurId as string | null };
}

describe('F6 R5 — avertissements et suspension à 3', () => {
  test('S1 3 annulations du chauffeur en ACCEPTEE : disponible après 1 et 2, suspendu après 3 (attribution suivante 409)', async () => {
    const disponibleApres: boolean[] = [];
    for (let i = 1; i <= 3; i++) { await courseAnnulee('chauffeur', 'ACCEPTEE'); disponibleApres.push(await disponible()); }
    expect(disponibleApres).toEqual([true, true, false]);
    // chf-1 suspendu ; chf-2 (note < 4), chf-3 et chf-4 (> 3 km) non éligibles : EF-ATT-03
    expect(await nouvelleAttribution()).toEqual({ statut: 409, etat: 'DEMANDEE', chauffeurId: null });
  });

  test('S2 2 annulations en ACCEPTEE + 1 en ARRIVEE : suspendu (les deux états comptent)', async () => {
    await courseAnnulee('chauffeur', 'ACCEPTEE');
    await courseAnnulee('chauffeur', 'ACCEPTEE');
    await courseAnnulee('chauffeur', 'ARRIVEE');
    expect(await disponible()).toBe(false);
    expect((await nouvelleAttribution()).statut).toBe(409);
  });

  test('S3 3 annulations du PASSAGER : aucun avertissement, chf-1 reste disponible et attribuable', async () => {
    for (let i = 1; i <= 3; i++) await courseAnnulee('passager', 'ACCEPTEE');
    expect(await disponible()).toBe(true);
    expect(await nouvelleAttribution()).toEqual({ statut: 200, etat: 'ACCEPTEE', chauffeurId: 'chf-1' });
  });
});
