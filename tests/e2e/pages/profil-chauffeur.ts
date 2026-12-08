/**
 * Lot 6 — Page object de la page publique d'un chauffeur (/chauffeurs/:id, F8, EF-NOT-02 et EF-NOT-03).
 * Auteur : Jovanny (G03).
 *
 * Page rendue par le serveur : son contenu est complet dès la fin du chargement.
 */
import type { Locator, Page } from '@playwright/test';

export class PageProfilChauffeur {
  readonly nom: Locator;
  /** Note moyenne affichée à une décimale, ou « — » pour un chauffeur sans note. */
  readonly note: Locator;
  /** Ligne « Plaque : … · Courses : N » : le nombre de courses n'a pas de data-testid dans l'interface. */
  readonly ligneCourses: Locator;
  readonly aucunAvis: Locator;
  readonly avis: Locator;
  readonly introuvable: Locator;

  constructor(readonly page: Page) {
    this.nom = page.getByTestId('nom-chauffeur');
    this.note = page.getByTestId('note-chauffeur');
    this.ligneCourses = page.getByText(/^Plaque :/);
    this.aucunAvis = page.getByTestId('aucun-avis');
    this.avis = page.getByTestId('avis');
    this.introuvable = page.getByTestId('chauffeur-introuvable');
  }

  async ouvrir(id: string): Promise<void> {
    await this.page.goto(`/chauffeurs/${encodeURIComponent(id)}`);
  }

  /**
   * Note le texte de chaque boîte de dialogue (alert, confirm…) que la page ouvre, puis la ferme.
   * À appeler avant `ouvrir` : un script injecté dans un avis et exécuté (EF-NOT-03) se trahit ainsi.
   */
  surveillerDialogues(): string[] {
    const messages: string[] = [];
    this.page.on('dialog', d => {
      messages.push(d.message());
      void d.dismiss();
    });
    return messages;
  }
}
