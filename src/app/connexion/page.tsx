'use client';
import { useState } from 'react';
import { appel } from '../client';

export default function PageConnexion() {
  const [telephone, setTelephone] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [message, setMessage] = useState('');
  async function connecter(e: React.FormEvent) {
    e.preventDefault();
    const r = await appel('POST', '/api/auth/connexion', { telephone, motDePasse });
    if (r.statut === 200) {
      localStorage.setItem('jeton', r.donnees.token);
      localStorage.setItem('role', r.donnees.role);
      setMessage(`Connecté (${r.donnees.role})`);
    } else setMessage(r.donnees.erreur ?? 'échec');
  }
  return (
    <>
      <h1>Connexion</h1>
      <form onSubmit={connecter}>
        <label htmlFor="telephone">Téléphone</label>
        <input id="telephone" data-testid="telephone" value={telephone} onChange={e => setTelephone(e.target.value)} placeholder="+2376XXXXXXXX" />
        <label htmlFor="motDePasse">Mot de passe</label>
        <input id="motDePasse" type="password" data-testid="mot-de-passe" value={motDePasse} onChange={e => setMotDePasse(e.target.value)} />
        <button type="submit" data-testid="bouton-connexion">Se connecter</button>
      </form>
      {message && <p data-testid="message-connexion">{message}</p>}
    </>
  );
}
