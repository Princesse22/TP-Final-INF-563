'use client';
import { useState } from 'react';
import { appel } from '../../client';

export default function PageNouvelleCourse() {
  const [f, setF] = useState({ depLat: '4.0511', depLon: '9.7679', arrLat: '4.0612', arrLon: '9.7861' });
  const [erreur, setErreur] = useState('');
  async function commander(e: React.FormEvent) {
    e.preventDefault();
    const r = await appel('POST', '/api/courses', {
      depart: { lat: Number(f.depLat), lon: Number(f.depLon) }, arrivee: { lat: Number(f.arrLat), lon: Number(f.arrLon) },
    });
    if (r.statut === 201) window.location.href = `/courses/${r.donnees.id}`;
    else setErreur(r.donnees.erreur ?? 'erreur');
  }
  const champ = (k: keyof typeof f, libelle: string) => (
    <div><label htmlFor={k}>{libelle}</label><input id={k} data-testid={k} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>
  );
  return (
    <>
      <h1>Commander une course</h1>
      <form onSubmit={commander}>
        <div className="ligne">{champ('depLat', 'Départ — latitude')}{champ('depLon', 'Départ — longitude')}</div>
        <div className="ligne">{champ('arrLat', 'Arrivée — latitude')}{champ('arrLon', 'Arrivée — longitude')}</div>
        <button type="submit" data-testid="bouton-commander">Commander</button>
      </form>
      {erreur && <p className="erreur" data-testid="erreur-commande">{erreur}</p>}
    </>
  );
}
