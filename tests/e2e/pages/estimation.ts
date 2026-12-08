/**
 * Lot 6 — Page object de l'estimation (/, F3, EF-TAR-01 à 09).
 * Auteur : Jovanny (G03).
 *
 * Le formulaire propose déjà un départ et une arrivée (DEPART, ARRIVEE_FORMULAIRE) et une attente de 0 s ;
 * `estimer` ne change que les champs donnés.
 */
import type { Locator, Page } from '@playwright/test';
import type { Point } from '../outils/donnees';

export class PageEstimation {
  readonly depLat: Locator;
  readonly depLon: Locator;
  readonly arrLat: Locator;
  readonly arrLon: Locator;
  readonly attente: Locator;
  readonly bouton: Locator;
  readonly resultat: Locator;
  readonly distance: Locator;
  readonly montant: Locator;
  readonly erreur: Locator;

  constructor(readonly page: Page) {
    this.depLat = page.getByTestId('depLat');
    this.depLon = page.getByTestId('depLon');
    this.arrLat = page.getByTestId('arrLat');
    this.arrLon = page.getByTestId('arrLon');
    this.attente = page.getByTestId('attente');
    this.bouton = page.getByTestId('bouton-estimer');
    this.resultat = page.getByTestId('resultat-estimation');
    this.distance = page.getByTestId('distance');
    this.montant = page.getByTestId('montant');
    this.erreur = page.getByTestId('erreur-estimation');
  }

  async ouvrir(): Promise<void> {
    await this.page.goto('/');
  }

  /** Remplit les champs donnés, clique sur « Estimer » et attend la réponse de l'API, dont il renvoie le statut. */
  async estimer(saisie: { depart?: Point; arrivee?: Point; attenteSec?: number } = {}): Promise<number> {
    if (saisie.depart) {
      await this.depLat.fill(String(saisie.depart.lat));
      await this.depLon.fill(String(saisie.depart.lon));
    }
    if (saisie.arrivee) {
      await this.arrLat.fill(String(saisie.arrivee.lat));
      await this.arrLon.fill(String(saisie.arrivee.lon));
    }
    if (saisie.attenteSec !== undefined) await this.attente.fill(String(saisie.attenteSec));
    const reponse = this.page.waitForResponse(r =>
      r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/estimations');
    await this.bouton.click();
    return (await reponse).status();
  }
}
