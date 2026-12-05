import type { Chauffeur, Course, EtatCourse, Ecriture, Utilisateur } from '@/domain/modeles';
import type { Depot } from './depot';

const copie = <T>(x: T): T => structuredClone(x);
/** Rend la main à la boucle d'événements, comme le ferait une vraie base de données. */
const tic = () => new Promise<void>(r => setImmediate(r));

export class DepotMemoire implements Depot {
  lectures = 0;
  private utilisateurs = new Map<string, Utilisateur>();
  private _chauffeurs = new Map<string, Chauffeur>();
  private _courses = new Map<string, Course>();
  private _ecritures: Ecriture[] = [];

  async ajouterUtilisateur(u: Utilisateur) { await tic(); this.utilisateurs.set(u.id, copie(u)); }
  async utilisateurParTelephone(tel: string) {
    await tic(); this.lectures++;
    for (const u of this.utilisateurs.values()) if (u.telephone === tel) return copie(u);
    return null;
  }

  async utilisateur(id: string) { await tic(); this.lectures++; const u = this.utilisateurs.get(id); return u ? copie(u) : null; }

  async ajouterChauffeur(c: Chauffeur) { await tic(); this._chauffeurs.set(c.id, copie(c)); }
  async chauffeur(id: string) { await tic(); this.lectures++; const c = this._chauffeurs.get(id); return c ? copie(c) : null; }
  async chauffeurs() { await tic(); this.lectures++; return [...this._chauffeurs.values()].map(copie); }
  async majChauffeur(id: string, champs: Partial<Chauffeur>) {
    await tic();
    const c = this._chauffeurs.get(id);
    if (c) this._chauffeurs.set(id, { ...c, ...copie(champs) });
  }

  async ajouterCourse(c: Course) { await tic(); this._courses.set(c.id, copie(c)); }
  async course(id: string) { await tic(); this.lectures++; const c = this._courses.get(id); return c ? copie(c) : null; }
  async courses() { await tic(); this.lectures++; return [...this._courses.values()].map(copie); }
  async majCourse(id: string, champs: Partial<Course>) {
    await tic();
    const c = this._courses.get(id);
    if (c) this._courses.set(id, { ...c, ...copie(champs) });
  }
  async transitionCourse(id: string, de: EtatCourse, vers: EtatCourse, champs: Partial<Course> = {}) {
    await tic();
    // lecture et écriture dans le même tour de boucle : opération atomique
    const c = this._courses.get(id);
    if (!c || c.etat !== de) return false;
    this._courses.set(id, { ...c, ...copie(champs), etat: vers });
    return true;
  }

  async ajouterEcritures(e: Ecriture[]) { await tic(); this._ecritures.push(...copie(e)); }
  async ecritures() { await tic(); this.lectures++; return copie(this._ecritures); }

  async vider() {
    this.utilisateurs.clear(); this._chauffeurs.clear(); this._courses.clear(); this._ecritures = []; this.lectures = 0;
  }
}
