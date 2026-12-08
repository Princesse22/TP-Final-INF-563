/**
 * Lot 6 — Page object du back-office (/admin, F9, EF-ADM-01 et EF-ADM-02).
 * Auteur : Jovanny (G03).
 *
 * Chaque changement de filtre relance GET /api/admin/courses, puis GET /api/admin/stats. Les méthodes
 * attendent que le tableau montre la liste reçue : une vérification ne lit jamais l'affichage précédent.
 * Un filtre doit changer de valeur, sinon l'interface n'envoie aucune requête.
 */
import { expect, type Locator, type Page, type Response } from '@playwright/test';

export class PageBackOffice {
  readonly erreur: Locator;
  readonly stats: Locator;
  readonly nbCourses: Locator;
  readonly chiffreAffaires: Locator;
  readonly commissions: Locator;
  readonly filtreEtat: Locator;
  readonly recherche: Locator;
  readonly lignes: Locator;

  constructor(readonly page: Page) {
    this.erreur = page.getByTestId('erreur-admin');
    this.stats = page.getByTestId('stats');
    this.nbCourses = page.getByTestId('stat-nb');
    this.chiffreAffaires = page.getByTestId('stat-ca');
    this.commissions = page.getByTestId('stat-commissions');
    this.filtreEtat = page.getByTestId('filtre-statut');
    this.recherche = page.getByTestId('recherche');
    this.lignes = page.getByTestId('ligne-course');
  }

  /** Ouvre le back-office et attend l'affichage de la liste ; renvoie le statut de GET /api/admin/courses. */
  async ouvrir(): Promise<number> {
    const liste = this.attendreListe(() => true);
    await this.page.goto('/admin');
    return this.attendreAffichage(liste);
  }

  /** Choisit un état (« » pour Tous) et attend l'affichage de la liste filtrée. */
  async filtrerParEtat(etat: string): Promise<number> {
    const liste = this.attendreListe(u => (u.searchParams.get('statut') ?? '') === etat);
    await this.filtreEtat.selectOption({ value: etat });
    return this.attendreAffichage(liste);
  }

  /** Saisit le texte recherché (« » pour effacer) et attend l'affichage de la liste trouvée. */
  async rechercher(texte: string): Promise<number> {
    const liste = this.attendreListe(u => (u.searchParams.get('q') ?? '') === texte);
    await this.recherche.fill(texte);
    return this.attendreAffichage(liste);
  }

  /** Ligne d'une course : sa première colonne montre les 8 premiers caractères de l'identifiant. */
  ligne(idCourse: string): Locator {
    return this.lignes.filter({ has: this.page.getByRole('link', { name: idCourse.slice(0, 8), exact: true }) });
  }

  private attendreListe(condition: (u: URL) => boolean): Promise<Response> {
    return this.page.waitForResponse(r => {
      const u = new URL(r.url());
      return r.request().method() === 'GET' && u.pathname === '/api/admin/courses' && condition(u);
    });
  }

  /** Attend que le tableau compte autant de lignes que la liste reçue ; renvoie le statut de la réponse. */
  private async attendreAffichage(liste: Promise<Response>): Promise<number> {
    const r = await liste;
    if (r.status() === 200) {
      const recues = (await r.json()) as unknown[];
      await expect(this.lignes, 'le tableau doit afficher la liste reçue').toHaveCount(recues.length);
    }
    return r.status();
  }
}
