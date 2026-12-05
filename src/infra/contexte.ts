import { CacheEstimations } from './cache';
import type { Depot } from './depot';
import { DepotMemoire } from './depotMemoire';
import { DepotMongo } from './depotMongo';
import { PasserelleSimulee } from './passerelle';

export interface Horloge { maintenant(): Date }
export const horlogeSysteme: Horloge = { maintenant: () => new Date() };

export interface Contexte {
  depot: Depot;
  passerelle: PasserelleSimulee;
  cache: CacheEstimations<unknown>;
  donneesChargees: boolean;
}

const g = globalThis as unknown as { __bendskin?: Contexte };

/** Contexte partagé (une instance par processus). MongoDB si MONGODB_URI est défini, sinon mémoire. */
export function contexte(): Contexte {
  if (!g.__bendskin) {
    const uri = process.env.MONGODB_URI;
    g.__bendskin = {
      depot: uri ? new DepotMongo(uri) : new DepotMemoire(),
      passerelle: new PasserelleSimulee(),
      cache: new CacheEstimations(),
      donneesChargees: false,
    };
  }
  return g.__bendskin;
}

/** Remplace le contexte (tests). */
export function definirContexte(c: Partial<Contexte>) {
  const actuel = contexte();
  g.__bendskin = { ...actuel, ...c };
  return g.__bendskin;
}

export function reinitialiserContexte() {
  g.__bendskin = undefined;
}
