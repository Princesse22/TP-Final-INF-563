'use client';
import { use, useCallback, useEffect, useState } from 'react';
import { appel } from '../../client';

type Course = Record<string, unknown> & { etat: string; depart: { lat: number; lon: number }; arrivee: { lat: number; lon: number } };

/** Trace simulée : 20 points en ligne droite entre départ et arrivée. */
function traceSimulee(c: Course) {
  return Array.from({ length: 21 }, (_, i) => ({
    lat: c.depart.lat + ((c.arrivee.lat - c.depart.lat) * i) / 20,
    lon: c.depart.lon + ((c.arrivee.lon - c.depart.lon) * i) / 20,
  }));
}

export default function PageCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [course, setCourse] = useState<Course | null>(null);
  const [message, setMessage] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [note, setNote] = useState('5');
  const [commentaire, setCommentaire] = useState('');

  const charger = useCallback(async () => {
    const r = await appel('GET', `/api/courses/${id}`);
    if (r.statut === 200) setCourse(r.donnees); else setMessage(r.donnees.erreur ?? 'erreur');
  }, [id]);
  useEffect(() => { setRole(localStorage.getItem('role')); void charger(); }, [charger]);

  async function action(nom: string, corps?: unknown) {
    const r = await appel('POST', `/api/courses/${id}/${nom}`, corps ?? {});
    setMessage(r.statut === 200 ? `« ${nom} » effectué` : String(r.donnees.erreur));
    await charger();
  }

  if (!course) return <p data-testid="message-course">{message || 'Chargement…'}</p>;
  return (
    <>
      <h1>Course</h1>
      <div className="carte">
        <p>État : <b data-testid="etat-course">{course.etat}</b></p>
        <p>Chauffeur : <span data-testid="chauffeur-course">{String(course.chauffeurNom ?? '—')}</span></p>
        <p>Distance : {String(course.distanceM ?? '—')} m · Montant : <b data-testid="montant-course">{String(course.montant ?? '—')}</b> FCFA</p>
        {course.fraisAnnulation !== null && <p>Frais d&apos;annulation : <span data-testid="frais-annulation">{String(course.fraisAnnulation)}</span> FCFA</p>}
      </div>
      {role === 'passager' && (
        <div>
          <button data-testid="action-attribuer" onClick={() => action('attribuer')}>Trouver un chauffeur</button>
          <button data-testid="action-annuler" onClick={() => action('annuler')}>Annuler</button>
          <button data-testid="action-payer-mtn" onClick={() => action('payer', { operateur: 'MTN' })}>Payer (MTN MoMo)</button>
          <button data-testid="action-payer-orange" onClick={() => action('payer', { operateur: 'ORANGE' })}>Payer (Orange Money)</button>
          {course.etat === 'PAYEE' && course.note === null && (
            <div className="carte">
              <label htmlFor="note">Note</label>
              <select id="note" data-testid="note" value={note} onChange={e => setNote(e.target.value)}>
                {[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}
              </select>
              <label htmlFor="commentaire">Commentaire</label>
              <input id="commentaire" data-testid="commentaire" value={commentaire} onChange={e => setCommentaire(e.target.value)} />
              <button data-testid="action-noter" onClick={() => action('noter', { note: Number(note), commentaire })}>Noter</button>
            </div>
          )}
        </div>
      )}
      {role === 'chauffeur' && (
        <div>
          <button data-testid="action-arriver" onClick={() => action('arriver')}>Je suis arrivé</button>
          <button data-testid="action-demarrer" onClick={() => action('demarrer')}>Démarrer</button>
          <button data-testid="action-terminer" onClick={() => action('terminer', { trace: traceSimulee(course), attenteSec: 0 })}>Terminer</button>
          <button data-testid="action-annuler-chauffeur" onClick={() => action('annuler')}>Annuler</button>
        </div>
      )}
      {message && <p data-testid="message-action">{message}</p>}
    </>
  );
}
