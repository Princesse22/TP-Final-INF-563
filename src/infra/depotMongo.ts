import { MongoClient, type Collection, type Db } from 'mongodb';
import type { Chauffeur, Course, EtatCourse, Ecriture, Utilisateur } from '@/domain/modeles';
import type { Depot } from './depot';

type AvecId<T> = T & { _id: string };

/** Implémentation MongoDB. Chaque document utilise `id` comme `_id`. */
export class DepotMongo implements Depot {
  lectures = 0;
  private db!: Db;
  private pret: Promise<void>;

  constructor(uri: string, nomBase = 'bendskin') {
    const client = new MongoClient(uri);
    this.pret = client.connect().then(async () => {
      this.db = client.db(nomBase);
      await this.db.collection('utilisateurs').createIndex({ telephone: 1 }, { unique: true });
    });
  }

  private async col<T>(nom: string): Promise<Collection<AvecId<T>>> {
    await this.pret;
    return this.db.collection<AvecId<T>>(nom);
  }
  private static sansId<T>(doc: AvecId<T> | null): T | null {
    if (!doc) return null;
    const { _id, ...reste } = doc as AvecId<T> & Record<string, unknown>;
    void _id;
    return reste as T;
  }

  async ajouterUtilisateur(u: Utilisateur) { await (await this.col<Utilisateur>('utilisateurs')).insertOne({ ...u, _id: u.id }); }
  async utilisateurParTelephone(tel: string) {
    this.lectures++;
    return DepotMongo.sansId(await (await this.col<Utilisateur>('utilisateurs')).findOne({ telephone: tel }));
  }

  async utilisateur(id: string) { this.lectures++; return DepotMongo.sansId(await (await this.col<Utilisateur>('utilisateurs')).findOne({ _id: id })); }

  async ajouterChauffeur(c: Chauffeur) { await (await this.col<Chauffeur>('chauffeurs')).insertOne({ ...c, _id: c.id }); }
  async chauffeur(id: string) { this.lectures++; return DepotMongo.sansId(await (await this.col<Chauffeur>('chauffeurs')).findOne({ _id: id })); }
  async chauffeurs() {
    this.lectures++;
    return (await (await this.col<Chauffeur>('chauffeurs')).find({}).toArray()).map(d => DepotMongo.sansId(d) as Chauffeur);
  }
  async majChauffeur(id: string, champs: Partial<Chauffeur>) {
    await (await this.col<Chauffeur>('chauffeurs')).updateOne({ _id: id }, { $set: champs });
  }

  async ajouterCourse(c: Course) { await (await this.col<Course>('courses')).insertOne({ ...c, _id: c.id }); }
  async course(id: string) { this.lectures++; return DepotMongo.sansId(await (await this.col<Course>('courses')).findOne({ _id: id })); }
  async courses() {
    this.lectures++;
    return (await (await this.col<Course>('courses')).find({}).sort({ creeeLe: -1 }).toArray()).map(d => DepotMongo.sansId(d) as Course);
  }
  async majCourse(id: string, champs: Partial<Course>) {
    await (await this.col<Course>('courses')).updateOne({ _id: id }, { $set: champs });
  }
  async transitionCourse(id: string, de: EtatCourse, vers: EtatCourse, champs: Partial<Course> = {}) {
    // findOneAndUpdate conditionnel : atomique côté serveur
    const r = await (await this.col<Course>('courses')).findOneAndUpdate({ _id: id, etat: de }, { $set: { ...champs, etat: vers } });
    return r !== null;
  }

  async ajouterEcritures(e: Ecriture[]) {
    if (e.length) await (await this.col<Ecriture>('ecritures')).insertMany(e.map(x => ({ ...x, _id: x.id })));
  }
  async ecritures() {
    this.lectures++;
    return (await (await this.col<Ecriture>('ecritures')).find({}).toArray()).map(d => DepotMongo.sansId(d) as Ecriture);
  }

  async vider() {
    await this.pret;
    for (const n of ['utilisateurs', 'chauffeurs', 'courses', 'ecritures']) await this.db.collection(n).deleteMany({});
    this.lectures = 0;
  }
}
