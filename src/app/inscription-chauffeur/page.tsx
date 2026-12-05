'use client';
import { useState } from 'react';
import { appel } from '../client';

const CHAMPS = [
  ['nom', 'Nom complet'], ['telephone', 'Téléphone (+237…)'], ['motDePasse', 'Mot de passe'], ['permis', 'N° de permis'],
  ['plaque', 'Plaque (ex. LT 123 AB)'], ['dateNaissance', 'Date de naissance (AAAA-MM-JJ)'], ['anneeMoto', 'Année de la moto'],
] as const;

export default function PageInscriptionChauffeur() {
  const [f, setF] = useState<Record<string, string>>({});
  const [res, setRes] = useState<{ statut: number; donnees: Record<string, unknown> } | null>(null);
  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setRes(await appel('POST', '/api/chauffeurs', {
      ...f, anneeMoto: Number(f.anneeMoto), position: { lat: 4.0511, lon: 9.7679 },
    }));
  }
  const erreurs = (res?.donnees.erreurs ?? {}) as Record<string, string>;
  return (
    <>
      <h1>Devenir chauffeur</h1>
      <form onSubmit={envoyer}>
        {CHAMPS.map(([k, libelle]) => (
          <div key={k}>
            <label htmlFor={k}>{libelle}</label>
            <input id={k} data-testid={`champ-${k}`} type={k === 'motDePasse' ? 'password' : 'text'} value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} />
            {erreurs[k] && <div className="erreur" data-testid={`erreur-${k}`}>{erreurs[k]}</div>}
          </div>
        ))}
        <button type="submit" data-testid="bouton-inscrire">S&apos;inscrire</button>
      </form>
      {res?.statut === 201 && <p className="ok" data-testid="inscription-ok">Inscription enregistrée.</p>}
      {res && res.statut !== 201 && <p className="erreur" data-testid="inscription-erreur">{String(res.donnees.erreur)}</p>}
    </>
  );
}
