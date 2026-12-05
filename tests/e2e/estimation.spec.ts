/**
 * EXEMPLE — test de bout en bout (Playwright, séance 12).
 * Lancer l'application (npm run dev ou docker compose up) puis : npm run test:e2e
 */
import { expect, test } from '@playwright/test';

test('un visiteur estime une course depuis la page d\'accueil', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('bouton-estimer').click();
  await expect(page.getByTestId('resultat-estimation')).toBeVisible();
  await expect(page.getByTestId('montant')).toHaveText(/^\d+$/);
});
