/**
 * Lot 6 — Page object de la commande d'une course (/courses/nouvelle, F5, action « créer »).
 * Auteur : Jovanny (G03).
 *
 * Le formulaire propose déjà DEPART et ARRIVEE_FORMULAIRE ; `commander` ne change que les points donnés.
 * Une commande acceptée (201) mène à la page de suivi /courses/:id.
 */
import type { Locator, Page } from '@playwright/test';
import type { Point } from '../outils/donnees';

export class PageNouvelleCourse {
  readonly depLat: Locator;
  readonly depLon: Locator;
  readonly arrLat: Locator;
  readonly arrLon: Locator;
  readonly bouton: Locator;
  readonly erreur: Locator;

  constructor(readonly page: Page) {
    this.depLat = page.getByTestId('depLat');
    this.depLon = page.getByTestId('depLon');
    this.arrLat = page.getByTestId('arrLat');
    this.arrLon = page.getByTestId('arrLon');
    this.bouton = page.getByTestId('bouton-commander');
    this.erreur = page.getByTestId('erreur-commande');
  }

  async ouvrir(): Promise<void> {
    await this.page.goto('/courses/nouvelle');
  }

  /** Commande la course, attend la page de suivi et renvoie l'identifiant de la course créée. */
  async commander(saisie: { depart?: Point; arrivee?: Point } = {}): Promise<string> {
    if (saisie.depart) {
      await this.depLat.fill(String(saisie.depart.lat));
      await this.depLon.fill(String(saisie.depart.lon));
    }
    if (saisie.arrivee) {
      await this.arrLat.fill(String(saisie.arrivee.lat));
      await this.arrLon.fill(String(saisie.arrivee.lon));
    }
    await this.bouton.click();
    await this.page.waitForURL(u => /^\/courses\/[^/]+$/.test(u.pathname) && u.pathname !== '/courses/nouvelle');
    return decodeURIComponent(new URL(this.page.url()).pathname.split('/')[2]);
  }
}
