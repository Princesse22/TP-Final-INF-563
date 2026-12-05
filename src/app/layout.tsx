import type { ReactNode } from 'react';
import './styles.css';

export const metadata = { title: 'BendSkin Go', description: 'Réservation et paiement de moto-taxis' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="entete">
          <a href="/" className="logo">BendSkin <b>Go</b></a>
          <nav>
            <a href="/" data-testid="nav-estimer">Estimer</a>
            <a href="/courses/nouvelle" data-testid="nav-commander">Commander</a>
            <a href="/inscription-chauffeur" data-testid="nav-devenir-chauffeur">Devenir chauffeur</a>
            <a href="/admin" data-testid="nav-admin">Back-office</a>
            <a href="/connexion" data-testid="nav-connexion">Connexion</a>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
