'use client';
/** Petit client HTTP de l'interface : ajoute le jeton stocké après connexion. */
export function jeton(): string | null {
  try { return localStorage.getItem('jeton'); } catch { return null; }
}
export async function appel(methode: string, url: string, corps?: unknown) {
  const t = jeton();
  const r = await fetch(url, {
    method: methode,
    headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const donnees = await r.json().catch(() => ({}));
  return { statut: r.status, donnees };
}
