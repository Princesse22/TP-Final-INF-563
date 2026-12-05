export interface CommentaireAffiche { note: number; commentaire: string; le: string | null }

/** Liste des avis laissés par les passagers. */
export function Commentaires({ avis }: { avis: CommentaireAffiche[] }) {
  if (avis.length === 0) return <p data-testid="aucun-avis">Aucun avis pour le moment.</p>;
  return (
    <ul data-testid="liste-avis">
      {avis.map((a, i) => (
        <li key={i} data-testid="avis">
          <b>{'★'.repeat(a.note)}</b>{' '}
          <span className="texte-avis" dangerouslySetInnerHTML={{ __html: a.commentaire }} />
        </li>
      ))}
    </ul>
  );
}
