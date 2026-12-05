'use client';
import { useState } from 'react';
import { appel } from './client';

export default function PageEstimation() {
  const [f, setF] = useState({ depLat: '4.0511', depLon: '9.7679', arrLat: '4.0612', arrLon: '9.7861', attente: '0' });
  const [res, setRes] = useState<{ statut: number; donnees: Record<string, unknown> } | null>(null);
  const champ = (k: keyof typeof f, libelle: string) => (
    <div><label htmlFor={k}>{libelle}</label><input id={k} data-testid={k} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>
  );
  async function estimer(e: React.FormEvent) {
    e.preventDefault();
    setRes(await appel('POST', '/api/estimations', {
      depart: { lat: Number(f.depLat), lon: Number(f.depLon) }, arrivee: { lat: Number(f.arrLat), lon: Number(f.arrLon) },
      attenteSec: Number(f.attente),
    }));
  }
  return (
    <>
      <h1>Estimer une course</h1>
      <form onSubmit={estimer}>
        <div className="ligne">{champ('depLat', 'Départ — latitude')}{champ('depLon', 'Départ — longitude')}</div>
        <div className="ligne">{champ('arrLat', 'Arrivée — latitude')}{champ('arrLon', 'Arrivée — longitude')}</div>
        {champ('attente', 'Attente prévue (secondes)')}
        <button type="submit" data-testid="bouton-estimer">Estimer</button>
      </form>
      {res && res.statut === 200 && (
        <div className="carte" data-testid="resultat-estimation">
          <p>Distance estimée : <b data-testid="distance">{String(res.donnees.distanceM)}</b> m</p>
          <p>Montant : <b data-testid="montant">{String(res.donnees.montant)}</b> FCFA</p>
        </div>
      )}
      {res && res.statut !== 200 && <p className="erreur" data-testid="erreur-estimation">{String(res.donnees.erreur)}</p>}
    </>
  );
}
