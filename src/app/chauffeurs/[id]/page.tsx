import { profilChauffeur } from '@/services/services';
import { contexte } from '@/infra/contexte';
import { chargerDonneesDemo } from '@/api/donneesDemo';
import { Commentaires } from './Commentaires';

export const dynamic = 'force-dynamic';

export default async function PageChauffeur({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = contexte();
  if (!ctx.donneesChargees) { ctx.donneesChargees = true; await chargerDonneesDemo(false); }
  let p;
  try { p = await profilChauffeur(id); } catch { return <p data-testid="chauffeur-introuvable">Chauffeur introuvable.</p>; }
  return (
    <>
      <h1 data-testid="nom-chauffeur">{p.nom}</h1>
      <div className="carte">
        <p>Plaque : {p.plaque} · Courses : {p.nbCourses}</p>
        <p>Note moyenne : <b data-testid="note-chauffeur">{p.note === null ? '—' : p.note.toFixed(1)}</b></p>
      </div>
      <h2>Avis des passagers</h2>
      <Commentaires avis={p.commentaires} />
    </>
  );
}
