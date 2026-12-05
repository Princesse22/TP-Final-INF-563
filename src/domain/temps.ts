import { FUSEAU } from './constantes';

const fmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** Composantes de la date dans le fuseau de Douala. */
export function enDouala(d: Date): { annee: number; mois: number; jour: number; heure: number; minute: number } {
  const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value]));
  return { annee: +p.year, mois: +p.month, jour: +p.day, heure: +p.hour, minute: +p.minute };
}

/** Heure (0-23) de prise en charge, telle qu'utilisée par la majoration de nuit. */
export function heureLocale(d: Date): number {
  return d.getHours();
}

/** Parse une date AAAA-MM-JJ stricte. */
export function parseDateIso(s: unknown): { annee: number; mois: number; jour: number } | null {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [annee, mois, jour] = s.split('-').map(Number);
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) return null;
  return { annee, mois, jour };
}

/** Âge en années révolues à la date (Douala) `maintenant`. */
export function ageRevolu(naissance: { annee: number; mois: number; jour: number }, maintenant: Date): number {
  const auj = enDouala(maintenant);
  return auj.annee - naissance.annee;
}
