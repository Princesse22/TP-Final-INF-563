'use client';
import { useCallback, useEffect, useState } from 'react';
import { appel } from '../client';

type Ligne = { id: string; etat: string; passagerNom: string; chauffeurNom: string | null; montant: number | null };
type Stats = { nbCourses: number; chiffreAffaires: number; commissions: number; parChauffeur: { id: string; nom: string; nbCourses: number; revenusNets: number }[] };

export default function PageAdmin() {
  const [statut, setStatut] = useState('');
  const [q, setQ] = useState('');
  const [courses, setCourses] = useState<Ligne[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(async () => {
    const params = new URLSearchParams();
    if (statut) params.set('statut', statut);
    if (q) params.set('q', q);
    const r = await appel('GET', `/api/admin/courses?${params}`);
    if (r.statut !== 200) { setErreur(r.donnees.erreur ?? 'erreur'); return; }
    setErreur(''); setCourses(r.donnees);
    const s = await appel('GET', '/api/admin/stats');
    if (s.statut === 200) setStats(s.donnees);
  }, [statut, q]);
  useEffect(() => { void charger(); }, [charger]);

  return (
    <>
      <h1>Back-office</h1>
      {erreur && <p className="erreur" data-testid="erreur-admin">{erreur}</p>}
      {stats && (
        <div className="carte" data-testid="stats">
          <p>Courses payées : <b data-testid="stat-nb">{stats.nbCourses}</b> · Chiffre d&apos;affaires : <b data-testid="stat-ca">{stats.chiffreAffaires}</b> FCFA · Commissions : <b data-testid="stat-commissions">{stats.commissions}</b> FCFA</p>
        </div>
      )}
      <div className="ligne">
        <div>
          <label htmlFor="statut">État</label>
          <select id="statut" data-testid="filtre-statut" value={statut} onChange={e => setStatut(e.target.value)}>
            <option value="">Tous</option>
            {['DEMANDEE', 'ACCEPTEE', 'ARRIVEE', 'EN_COURS', 'TERMINEE', 'PAIEMENT_EN_COURS', 'PAYEE', 'ANNULEE'].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="q">Recherche (nom)</label>
          <input id="q" data-testid="recherche" value={q} onChange={e => setQ(e.target.value)} />
        </div>
      </div>
      <table data-testid="table-courses">
        <thead><tr><th>Course</th><th>État</th><th>Passager</th><th>Chauffeur</th><th>Montant</th></tr></thead>
        <tbody>
          {courses.map(c => (
            <tr key={c.id} data-testid="ligne-course">
              <td><a href={`/courses/${c.id}`}>{c.id.slice(0, 8)}</a></td><td>{c.etat}</td><td>{c.passagerNom}</td><td>{c.chauffeurNom ?? '—'}</td><td>{c.montant ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
