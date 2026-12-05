import { CACHE_MAX, CACHE_TTL_MS } from '@/domain/constantes';

/** Cache LRU borné avec durée de vie. */
export class CacheEstimations<V> {
  private entrees = new Map<string, { v: V; expire: number }>();

  constructor(private max = CACHE_MAX, private ttlMs = CACHE_TTL_MS) {}

  get taille() { return this.entrees.size; }

  lire(cle: string, maintenant: number): V | undefined {
    const e = this.entrees.get(cle);
    if (!e) return undefined;
    if (e.expire <= maintenant) { this.entrees.delete(cle); return undefined; }
    this.entrees.delete(cle); this.entrees.set(cle, e); // plus récemment utilisée
    return e.v;
  }

  ecrire(cle: string, v: V, maintenant: number) {
    this.entrees.delete(cle);
    this.entrees.set(cle, { v, expire: maintenant + this.ttlMs });
  }

  vider() { this.entrees.clear(); }
}
