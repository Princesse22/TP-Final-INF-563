/**
 * Lot 6 — Page object du suivi d'une course (/courses/:id : F4, F5, F6, F7, F8 ; lecture EF-CYC-02).
 * Auteur : Jovanny (G03).
 *
 * La page lit la course (GET /api/courses/:id) et montre les boutons du rôle connecté, passager ou
 * chauffeur. Elle relit la course après chaque action, mais ne se rafraîchit jamais seule : l'autre
 * acteur doit recharger sa page pour voir un changement.
 */
import type { Locator, Page, Response } from '@playwright/test';

/** Boutons d'action de la page ; « payer-… » et « annuler-chauffeur » appellent les routes payer et annuler. */
export type ActionCourse = 'attribuer' | 'annuler' | 'payer-mtn' | 'payer-orange' | 'noter'
  | 'arriver' | 'demarrer' | 'terminer' | 'annuler-chauffeur';

const ROUTE: Record<ActionCourse, string> = {
  attribuer: 'attribuer', annuler: 'annuler', 'payer-mtn': 'payer', 'payer-orange': 'payer', noter: 'noter',
  arriver: 'arriver', demarrer: 'demarrer', terminer: 'terminer', 'annuler-chauffeur': 'annuler',
};

export class PageCourse {
  readonly etat: Locator;
  readonly chauffeur: Locator;
  readonly montant: Locator;
  /** Ligne « Distance : N m · Montant : … FCFA » : la distance n'a pas de data-testid dans l'interface. */
  readonly ligneDistance: Locator;
  readonly fraisAnnulation: Locator;
  /** « Chargement… », puis le message d'erreur si la lecture de la course échoue. */
  readonly messageCourse: Locator;
  /** « « action » effectué » après succès, sinon le message d'erreur de l'API. */
  readonly messageAction: Locator;
  /** Formulaire de notation : présent pour le passager tant que sa course PAYEE n'est pas notée. */
  readonly note: Locator;
  readonly commentaire: Locator;

  constructor(readonly page: Page) {
    this.etat = page.getByTestId('etat-course');
    this.chauffeur = page.getByTestId('chauffeur-course');
    this.montant = page.getByTestId('montant-course');
    this.ligneDistance = page.getByText(/^Distance :/);
    this.fraisAnnulation = page.getByTestId('frais-annulation');
    this.messageCourse = page.getByTestId('message-course');
    this.messageAction = page.getByTestId('message-action');
    this.note = page.getByTestId('note');
    this.commentaire = page.getByTestId('commentaire');
  }

  /** Ouvre la page de la course et attend que l'interface l'ait lue ; renvoie le statut de cette lecture. */
  async ouvrir(id: string): Promise<number> {
    const lecture = this.attendreLecture();
    await this.page.goto(`/courses/${encodeURIComponent(id)}`);
    return (await lecture).status();
  }

  /** Recharge la page (l'autre acteur a fait avancer la course) ; renvoie le statut de la lecture. */
  async recharger(): Promise<number> {
    const lecture = this.attendreLecture();
    await this.page.reload();
    return (await lecture).status();
  }

  bouton(action: ActionCourse): Locator {
    return this.page.getByTestId(`action-${action}`);
  }

  /** Clique sur le bouton d'une action et attend la réponse de l'API, dont il renvoie le statut. */
  async agir(action: ActionCourse): Promise<number> {
    const reponse = this.page.waitForResponse(r => r.request().method() === 'POST'
      && /^\/api\/courses\/[^/]+\/[^/]+$/.test(new URL(r.url()).pathname)
      && new URL(r.url()).pathname.endsWith(`/${ROUTE[action]}`));
    await this.bouton(action).click();
    return (await reponse).status();
  }

  /** Remplit le formulaire de notation et l'envoie ; renvoie le statut de la réponse. */
  async noter(note: number, commentaire: string): Promise<number> {
    await this.note.selectOption(String(note));
    await this.commentaire.fill(commentaire);
    return this.agir('noter');
  }

  private attendreLecture(): Promise<Response> {
    return this.page.waitForResponse(r => r.request().method() === 'GET'
      && /^\/api\/courses\/[^/]+$/.test(new URL(r.url()).pathname));
  }
}
