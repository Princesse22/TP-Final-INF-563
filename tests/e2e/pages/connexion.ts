/**
 * Lot 6 — Page object de la connexion (/connexion, F2, EF-AUT-02).
 * Auteur : Jovanny (G03).
 *
 * Sélecteurs stables : data-testid de l'interface, jamais de XPath ni de classe CSS (séance 12, diapo 282).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import type { Compte } from '../outils/donnees';

export class PageConnexion {
  readonly telephone: Locator;
  readonly motDePasse: Locator;
  readonly bouton: Locator;
  /** « Connecté (rôle) » après succès, sinon le message d'erreur de l'API. */
  readonly message: Locator;

  constructor(readonly page: Page) {
    this.telephone = page.getByTestId('telephone');
    this.motDePasse = page.getByTestId('mot-de-passe');
    this.bouton = page.getByTestId('bouton-connexion');
    this.message = page.getByTestId('message-connexion');
  }

  async ouvrir(): Promise<void> {
    await this.page.goto('/connexion');
  }

  async seConnecter(telephone: string, motDePasse: string): Promise<void> {
    await this.telephone.fill(telephone);
    await this.motDePasse.fill(motDePasse);
    await this.bouton.click();
  }
}

/**
 * Connecte `compte` dans `page` par l'écran de connexion, puis attend la confirmation : la session
 * (jeton et rôle) est alors rangée dans le localStorage de ce contexte de navigateur.
 */
export async function connecter(page: Page, compte: Compte): Promise<void> {
  const connexion = new PageConnexion(page);
  await connexion.ouvrir();
  await connexion.seConnecter(compte.telephone, compte.motDePasse);
  await expect(connexion.message, `connexion de ${compte.nom}`).toHaveText(/^Connecté \(/);
}
