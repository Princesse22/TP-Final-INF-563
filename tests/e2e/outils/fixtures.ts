/**
 * Lot 6 — Fixtures communes des parcours de bout en bout.
 * Auteur : Jovanny (G03).
 *
 * - Données isolées : les données de démonstration (CdC § 5) sont remises avant chaque test
 *   (séance 12, diapo 284) ; aucun test ne dépend d'un autre.
 * - Acteurs : la session (jeton) est rangée dans le localStorage du navigateur. Chaque acteur
 *   supplémentaire (chauffeur, visiteur…) a donc son propre contexte, fermé en fin de test ; ce
 *   contexte reprend la configuration (baseURL, en-tête X-Test-Now, traces).
 */
import { test as base, type BrowserContext, type Page } from '@playwright/test';
import { reinitialiser } from './api';

export { expect } from '@playwright/test';

interface FixturesLot6 {
  /** Remise à zéro automatique des données de démonstration avant chaque test. */
  donneesDemo: void;
  /** Ouvre une page pour un autre acteur, dans un nouveau contexte de navigateur. */
  nouvelActeur: () => Promise<Page>;
}

export const test = base.extend<FixturesLot6>({
  donneesDemo: [async ({ request }, use) => {
    await reinitialiser(request);
    await use();
  }, { auto: true }],

  nouvelActeur: async ({ browser }, use) => {
    const contextes: BrowserContext[] = [];
    await use(async () => {
      const contexte = await browser.newContext();
      contextes.push(contexte);
      return contexte.newPage();
    });
    await Promise.all(contextes.map(c => c.close()));
  },
});
