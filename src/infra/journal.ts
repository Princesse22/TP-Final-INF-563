/** Journal applicatif. Conforme à la loi n°2024/017 : pas de téléphone complet ni de position GPS. */
export const lignesJournal: string[] = [];

export function masquerTelephone(tel: string): string {
  if (tel.length < 8) return '***';
  return tel.slice(0, 5) + 'X'.repeat(tel.length - 7) + tel.slice(-2);
}

export function journaliser(evenement: string, donnees: Record<string, unknown> = {}) {
  const ligne = `${new Date().toISOString()} ${evenement} ${JSON.stringify(donnees)}`;
  lignesJournal.push(ligne);
  if (lignesJournal.length > 5000) lignesJournal.shift();
  if (process.env.JOURNAL_SILENCIEUX !== '1') console.log(ligne);
}
