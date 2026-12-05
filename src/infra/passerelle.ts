/** Passerelle Mobile Money simulée (Orange Money / MTN MoMo). */
export type ModePasserelle = 'ok' | 'echec' | 'delai';

export class PaiementRefuseError extends Error { constructor() { super('paiement refusé par l\'opérateur'); } }
export class DelaiDepasseError extends Error { constructor() { super('délai de la passerelle dépassé'); } }

export interface Debit { telephone: string; montant: number; operateur: 'ORANGE' | 'MTN'; le: string }

export interface Passerelle {
  debiter(telephone: string, montant: number, operateur: 'ORANGE' | 'MTN'): Promise<{ reference: string }>;
}

export class PasserelleSimulee implements Passerelle {
  mode: ModePasserelle = 'ok';
  latenceMs = 0;
  /** Débits réellement acceptés par l'opérateur (observabilité). */
  debits: Debit[] = [];

  constructor(public timeoutMs: number = Number(process.env.PASSERELLE_TIMEOUT_MS ?? 5000)) {}

  configurer(mode: ModePasserelle, latenceMs = 0) { this.mode = mode; this.latenceMs = latenceMs; }

  async debiter(telephone: string, montant: number, operateur: 'ORANGE' | 'MTN') {
    const reponse = new Promise<{ reference: string }>((ok, ko) => {
      const attente = this.mode === 'delai' ? this.timeoutMs * 2 : this.latenceMs;
      setTimeout(() => {
        if (this.mode === 'echec') return ko(new PaiementRefuseError());
        this.debits.push({ telephone, montant, operateur, le: new Date().toISOString() });
        ok({ reference: `${operateur}-${Date.now()}-${this.debits.length}` });
      }, attente);
    });
    let minuteur: NodeJS.Timeout | undefined;
    const delai = new Promise<never>((_, ko) => { minuteur = setTimeout(() => ko(new DelaiDepasseError()), this.timeoutMs); });
    try {
      return await Promise.race([reponse, delai]);
    } finally {
      clearTimeout(minuteur);
    }
  }
}
