/**
 * Lot 6 — Page object de l'inscription d'un chauffeur (/inscription-chauffeur, F1, EF-CHF-01 à 11).
 * Auteur : Jovanny (G03).
 *
 * L'interface envoie d'office la position (4,0511 ; 9,7679) : seuls les sept champs du formulaire se saisissent.
 */
import type { Locator, Page } from '@playwright/test';

export const CHAMPS_INSCRIPTION = ['nom', 'telephone', 'motDePasse', 'permis', 'plaque', 'dateNaissance', 'anneeMoto'] as const;
export type ChampInscription = (typeof CHAMPS_INSCRIPTION)[number];
export type SaisieInscription = Partial<Record<ChampInscription, string>>;

/** Corps des réponses décrites par le CdC : 201 { id } (EF-CHF-11) ; 400 { erreur, erreurs } (EF-CHF-09). */
export interface ReponseInscription {
  statut: number;
  corps: { id?: string; erreur?: string; erreurs?: Record<string, string> } | null;
}

export class PageInscriptionChauffeur {
  readonly bouton: Locator;
  /** « Inscription enregistrée. » (réponse 201). */
  readonly confirmation: Locator;
  /** Message général, affiché pour toute réponse autre que 201. */
  readonly erreurGenerale: Locator;
  /** Tous les messages d'erreur rattachés à un champ (data-testid « erreur-<champ> »). */
  readonly erreursDeChamp: Locator;

  constructor(readonly page: Page) {
    this.bouton = page.getByTestId('bouton-inscrire');
    this.confirmation = page.getByTestId('inscription-ok');
    this.erreurGenerale = page.getByTestId('inscription-erreur');
    this.erreursDeChamp = page.locator('[data-testid^="erreur-"]');
  }

  champ(k: ChampInscription): Locator {
    return this.page.getByTestId(`champ-${k}`);
  }

  erreur(k: ChampInscription): Locator {
    return this.page.getByTestId(`erreur-${k}`);
  }

  async ouvrir(): Promise<void> {
    await this.page.goto('/inscription-chauffeur');
  }

  /** Saisit les champs donnés (les autres gardent leur valeur), envoie le formulaire et attend la réponse de l'API. */
  async inscrire(saisie: SaisieInscription): Promise<ReponseInscription> {
    for (const k of CHAMPS_INSCRIPTION) {
      const valeur = saisie[k];
      if (valeur !== undefined) await this.champ(k).fill(valeur);
    }
    const reponse = this.page.waitForResponse(r =>
      r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/chauffeurs');
    await this.bouton.click();
    const r = await reponse;
    return { statut: r.status(), corps: await r.json().catch(() => null) };
  }
}
