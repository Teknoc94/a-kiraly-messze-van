// SPDX-License-Identifier: AGPL-3.0-only
/** Az 1241-es kampány állapota, lépései és hírei. Minden szöveg kulcs: a mondat a felület nyelvi fájljában van. */
import type { PlayerId } from '../engine/types';

export type HatarFajta = 'nyilt' | 'duna' | 'tisza' | 'hago' | 'hegy' | 'tenger';
export type OszlopId = 'batu' | 'kadan' | 'bocsek' | 'orda';
export type CelFajta = 'kiraly' | 'sereg' | 'elelem' | 'gyenge' | 'egyesul' | 'pihen';
export type FogasFajta = 'csali' | 'bekerites' | 'foglyok';
export type Allas = 'tabor' | 'orseg' | 'roham';
export type JelenetId = 'tanacs' | 'kunok' | 'kijev' | 'denes' | 'ugrin' | 'pest' | 'szokott' | 'frigyes' | 'futas' | 'csata1' | 'csata2' | 'csata3' | 'keres' | 'megtagad' | 'kan' | 'menekultek' | 'jeg' | 'sziget' | 'kivonulas' | 'hazater' | 'varurak' | 'halics' | 'lajta' | 'kunvissza' | 'johannita' | 'ellenajanlat' | 'igeret' | 'hainburg' | 'erzsebet' | 'fogadalom' | 'rosszpenz'
  | 'level' | 'szekek' | 'kunbe' | 'foldker' | 'vetes' | 'megteres' | 'kettore' | 'rusz' | 'pereg' | 'uthaza' | 'margit' | 'budahegy' | 'gyoztesar' | 'kunhos' | 'titok1' | 'titok2' | 'haditanacs' | 'so' | 'fegyver' | 'eskutetel' | 'kiralyfi' | 'hodolat' | 'kincstar' | 'kompok' | 'ehinseg' | 'rabok' | 'telepes' | 'kronika' | 'varosjog' | 'eskud' | 'eskuter' | 'ketur';
export type Ut = 'kard' | 'ko' | 'kovet';
export type TervId = 'felderitok' | 'ijaszok' | 'hagoorseg' | 'gyakorlat' | 'nehezlovasok' | 'kunbarat' | 'szekervar' | 'javitas' | 'szamszerijak' | 'raktarak' | 'orhelyek' | 'pestfala' | 'menekites' | 'varengedely' | 'hirszerzes' | 'roma' | 'udvar' | 'frigyeskotes' | 'csehek' | 'halicsut' | 'kozosugy';
/** Az 1285-ös támadás útja a játékos várai közt. `tart`: ott megállították őket. */
export interface Hullam { ut: { p: number; tart: boolean }[]; dult: number; pest: boolean; fok: 0 | 1 | 2 }
export type EpitMi = 'sanc' | 'foldvar' | 'kovar' | 'hegyivar' | 'torony' | 'arok' | 'kut' | 'magtar';
export type Kieg = 'torony' | 'arok' | 'kut' | 'magtar';
export type OrszagId = 'ausztria' | 'cseh' | 'szilezia' | 'krakko' | 'mazovia' | 'halics' | 'velence' | 'szerbia' | 'bulgaria' | 'bosznia' | 'papa' | 'csaszar';
export type KerId = 'sereg' | 'lovagok' | 'szamszerij' | 'penz' | 'gabona' | 'menedek' | 'nepmenedek' | 'atvonulas' | 'nemtamad' | 'feltart';
/** A lovagrendek nem országok: a királyságban ülnek, és a hadba hívásra jönnek. */
export type RendId = 'templomos' | 'johannita';
export type AdId = 'penz' | 'zalog' | 'fold' | 'hazassag' | 'kereskedelem' | 'huberesku' | 'kesobb';
export interface Ad { f: AdId; tart?: number }
export type Kimenet = 'elfogva' | 'megallitva' | 'karpatTart' | 'tiszaTart' | 'dunaTart' | 'hodolt' | 'megmaradt' | 'romokon' | 'szetesett';

/** Egy tartomány 1241-es tulajdonságai (a motor `Province` rekordja mellé). */
export interface Tart {
  /** 0 semmi, 1 sánc és palánk, 2 földvár, 3 kővár, 4 hegyi kővár */
  szint: number;
  /** 0–2: mocsár, hegy, sziget. Többet ért a kőnél (kutatas/tatar_terkep.md 4.1). */
  termeszet: number;
  orseg: number;
  ijasz: boolean;
  /** Hány körre való élelem van a várban. */
  raktar: number;
  /** A nép százalékban; az összeg mindig 100. */
  otthon: number; rejtve: number; elveszett: number;
  /** 0–3: gabona és legelő. A te seregedet és a tatár lovait is ez tartja el. */
  elelem: number;
  /** 0–3: mennyire dúlták fel. */
  dult: number;
  /** Elesett a vár. */
  elesett: boolean;
  /** Az ostrom állása, 1 = elesik. */
  ostrom: number;
  /** Fatorlaszok a hágón, 0–2. */
  torlasz: number;
  /** Mi épül, mennyi munka kell hozzá, és mennyi van kész. */
  epul: { mi: EpitMi; kell: number; kesz: number } | null;
  kieg: Kieg[];
}
export interface Ur {
  /** Hiszi-e, hogy jönnek? 0–100. */
  hisz: number;
  /** Alapvélemény a királyról, a tettek nélkül. */
  alap: number;
  /** I., II. vagy III. rang. */
  rang: 1 | 2 | 3;
  hivtad: boolean;
  igert: number;
  /** A had, amelyik elindult hozzád. */
  sereg: number | null;
  /** Hova tart; null, ha megérkezett. */
  cel: number | null;
  /** Hány köre vár a táborban tétlenül. */
  var: number;
  el: boolean;
}
export interface Oszlop {
  id: OszlopId;
  fo: number; portya: number;
  /** A fősereg helye akkor is megvan, ha már megsemmisült. */
  hol: number;
  belep: number; kapu: number;
  kezdo: number;
  cel: CelFajta; megtorpan: number;
  /** Hányszor tartották fel a hágóban? Háromszor után máshol keres prédát. */
  fel?: number; elment?: boolean;
  /** Melyik körben tért ki utoljára a csata elől? */
  kitert?: number;
}
export interface Fogas { f: FogasFajta; oszlop: OszlopId; hol: number; kor: number }
export type LevelJegy = 'pecset' | 'kelt' | 'kez' | 'futar';
/** Levél egy messzi seregről. `n`: amennyit állít; `gyanus`: ami nem stimmel rajta; `tudod`: kiderült már. */
export interface Level { kor: number; p: number; sereg: number; ki: 'ispan' | 'apat' | 'biro'; n: number; hamis: boolean; gyanus: LevelJegy[]; tudod?: boolean }
export interface Jel { f: FogasFajta | 'level' | 'jelentes' | 'kozel' | 'atkeles' | 'tiszaAt' | 'jeg'; hol: number; biztos: boolean }
export interface Hir { f: string; p?: number; ki?: PlayerId; n?: number; m?: number; ok?: string; honnan?: number; oszlop?: OszlopId; orszag?: OrszagId; fontos?: boolean; /** Csatában: ennyien álltak ott a mieink és az övék, a csata előtt. */ mi?: number; ti?: number }
export interface Vege { kimenet: Kimenet; nep: number; kelet: number; nyugat: number; varak: number; oszlopVeszt: Record<OszlopId, number>; nyomas: { mi: string; n: number }[]; epult: { kovar: number; elotte: number; nep: number; fok: 0 | 1 | 2 }; hullam?: Hullam; donto?: Donto[] }
/** Mi döntötte el a háborút? A legfontosabb elöl. */
export interface Donto { mi: 'fogoly' | 'hodolat' | 'oszlop' | 'fordult' | 'karpat' | 'tisza' | 'duna' | 'var' | 'atkelt' | 'sereg0' | 'varveszt' | 'nep'; n: number }
/** Hogyan végződött a háború. A játék utána az újjáépítéssel folytatódik. */
export interface Haboru { kimenet: Kimenet; kor: number; nep: number; kelet: number; nyugat: number; varak: number; oszlopVeszt: Record<OszlopId, number>; donto?: Donto[] }
/** Egy döntésre váró csata a királyi sereggel. */
export interface Csata { hol: number; honnan: number; tatarTamadt: boolean; oszlop: OszlopId; tatarok: number[]; fosereg: boolean; bek: boolean; csali: boolean; mult: number; hatral: 'valodi' | 'szinlelt'; terv: number[] }
export interface Kul {
  kedv: number; felelem: number;
  /** Hány csapatot tudna küldeni. */
  ero: number;
  viszony: 'szovetseg' | 'semleges' | 'ellenseg';
  /** Úton lévő követed az ajánlattal; `kor`: ekkor jön a válasz. */
  kovet: { ker: KerId[]; ad: Ad[]; kor: number; fordulo: number } | null;
  /** Amit megígért, és mikorra. `valodi`: mennyi jön tényleg (a játékos nem látja). */
  jon: { kor: number; ker: KerId[]; igert: number; valodi: number }[];
  menedek: boolean; bekes: boolean; atvonulas: boolean;
  /** Mit ígértél neki későbbre? */
  tartozol: boolean;
  /** Ekkor kéri számon a későbbre ígért segítséget. Régi mentésben nincs: ott nem kéri. */
  szamon?: number;
  /** Vállalta, hogy a maga földjén feltartja Ordát. Egyszer lehet kérni. */
  feltart?: boolean;
  naplo: { kor: number; f: string }[];
}

export type Nehezseg = 'konnyu' | 'kozepes' | 'nehez';
export interface K1241 {
  /** Régi mentésben hiányzik: az közepes. */
  nehezseg?: Nehezseg;
  lepes: number;
  kiraly: { hol: number; sereg: number | null; szabad: boolean };
  gyuleko: number;
  t: Tart[];
  urak: Record<number, Ur>;
  nador: PlayerId | null;
  horda: { oszlopok: Oszlop[]; tudas: Record<number, { kor: number; db: number }>; kiralyTudas: { hol: number; kor: number } | null; fogas: Fogas | null };
  jelek: Jel[];
  /** Meddig lát a felderítő: tartomány → az utolsó kör, amíg friss a hír. */
  latja: Record<number, number>;
  dunaOr: boolean;
  /** Gyenge pontot találtak az őrségen: a következő körben ott átkelhetnek. A jele egy körrel előbb látszik. */
  dunaRes: boolean;
  /** Honnan kelhetnek át a résen. */
  dunaHol: number;
  tiszaOr: boolean; tiszaRes: boolean; tiszaHol: number; tiszaAt: boolean;
  karpatOr: boolean;
  /** Hányadik körben fagy be a Duna. A forrásokban is vitatott: karácsony és január vége között. */
  jegTol: number;
  /** Melyik körben törték utoljára a jeget? Körönként egyszer lehet. */
  jegKor?: number;
  haboru: Haboru | null; csata: Csata | null;
  /** Batu követe úton: ekkor jön a válasz. */
  kovetKor: number | null; adofizeto: boolean;
  kul: Record<OrszagId, Kul>;
  /** Melyik lovagrendet hívtad, és melyik körben ér oda. */
  rendek?: Partial<Record<RendId, number>>;
  /** Zálogba vagy végleg átadott tartományok. */
  atadva: { p: number; ki: OrszagId; vegleg: boolean }[];
  /** Kihez és mikor ment követ: aki sokfelé kér, annak híre megy. */
  kertek?: { kor: number; ki: OrszagId }[];
  /** Külföldi segédhad a királyi seregben. */
  segedhad: { ki: OrszagId; db: number; meddig: number }[];
  /** Ki kért utoljára? Ugyanaz kétszer egymás után nem kér. */
  utolsoKero?: PlayerId;
  /** Hányszor rontottad a pénzt? Hiányzik: egyszer sem. */
  rontas?: number;
  /** Ispotályt fogadtál Erzsébet emlékére. */
  fogadalom?: boolean;
  /** A király esküje: a kunok védelme (0) vagy kővárak az uraknak (1; `alap`: ennyi állt akkor). Számon kérik. */
  esku?: { mi: 0 | 1; kor: number; alap: number } | null;
  /** Pápa és császár a te kérésedre félretette a pert. A valóságban ez nem sikerült. JÁTÉKRAJZ. */
  egyhazBeke?: boolean;
  vamKedv: number; lany: number; kovarElotte: number;
  atkelt: boolean;
  /** `kivul`: még nem engedted be őket. */
  kunok: 'vendeg' | 'veled' | 'elment' | 'pusztit' | 'kivul';
  /** 1238: a hosszú hadjárat. Hiányzik: 1240 őszén kezdődött. */
  kezdet?: 1238;
  /** A király terve: mi fut most, melyik kör elejére lesz kész, és mi van már meg. */
  terv?: { id: TervId; kesz: number } | null;
  tervek?: TervId[];
  levelek?: Level[];
  /** Az udvar titka: melyik ügy, a három gyanúsított közül ki tette, és hány nyomod van. */
  titok?: { mi: 0 | 1 | 2; ki: 0 | 1 | 2; nyom: 0 | 1 | 2 };
  pecset: boolean;
  hamisLevel: boolean;
  allas: Allas;
  jelenetek: { id: JelenetId; p?: number; n?: number; ki?: PlayerId; orszag?: OrszagId; ad?: Ad }[];
  lezajlott: string[];
  /** A nagy fogadalmak és a semmibe vett tanácsok, a krónikának. */
  dontesek: { kor: number; mi: string; p?: number; ki?: PlayerId; orszag?: OrszagId }[];
  /** Hol és mekkora elfogási veszélyt vállalt a király legutóbb? Ugyanezért nem szólnak megint. */
  vallalt?: { hol: number; e: number; zsold: boolean };
  /** Ebben a körben elhasználta-e a sereg az ingyenes vonulást? (a kör száma) */
  vonult?: number;
  /** Több körös út célja: a sereg körönként magától megy tovább. */
  utcel?: number | null;
  /** Amit a táborban maradásért ígértél egy úrnak; `kor`: eddig vár a földre. */
  igeretek?: { ur: PlayerId; kor: number; fold: number }[];
  /** Ebben a körben már elhangzott figyelmeztetések. */
  szolt: string[];
  hirek: Hir[];
  nyomas: Record<string, number>;
  csatak: number;
  vege: Vege | null;
}

export type Lepes =
  | { t: 'korVege' }
  /** A király meghallgatta a tiltakozást; `megis`: „Akkor is". Bekerül a krónikába. */
  | { t: 'szo'; id: string; megis: boolean }
  | { t: 'hivas'; hova: number }
  | { t: 'megnyer'; ur: PlayerId }
  | { t: 'adomany'; tart: number; ur: PlayerId }
  /** Hazaengedi a hadával együtt: nem sértődik meg, és újra hívható. */
  | { t: 'hazakuld'; ur: PlayerId }
  | { t: 'visszavesz'; tart: number }
  | { t: 'epit'; tart: number; mi: EpitMi; siet?: boolean }
  | { t: 'urEpit' | 'telepit' | 'orseg' | 'raktar' | 'kiurit' | 'feleget' | 'torlasz' | 'felderit'; tart: number }
  | { t: 'duna' } | { t: 'tisza' } | { t: 'karpat' } | { t: 'targyal' }
  | { t: 'rend'; rend: RendId }
  | { t: 'ajanlat'; orszag: OrszagId; ker: KerId[]; ad: Ad[] }
  | { t: 'ado' } | { t: 'penzront' } | { t: 'cafol' } | { t: 'kunElkuld' }
  | { t: 'terv'; id: TervId }
  | { t: 'kinevez'; ur: PlayerId }
  | { t: 'mozog'; hova: number }
  /** Több körös út: az első szakaszt most teszi meg, a többit körönként magától. */
  | { t: 'utba'; hova: number } | { t: 'megall' }
  /** Marasztalja a hazakészülő urat. */
  | { t: 'maraszt'; ur: PlayerId; mivel: 'penz' | 'ajandek' | 'igeret' }
  | { t: 'kiralyMegy'; hova: number }
  | { t: 'urKuld'; ur: PlayerId; hova: number }
  | { t: 'allas'; allas: Allas }
  | { t: 'valaszt'; n: number };
