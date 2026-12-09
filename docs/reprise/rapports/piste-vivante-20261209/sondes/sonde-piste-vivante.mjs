// Sonde p64 — piste vivante (L4) : ce que la carte de caoutchouc change à la conduite.
// Tout en temps simulé (pas 1/120 s, aucune horloge murale dans les mesures physiques, seul le
// budget de pas est chronométré, c'est sa nature). Famille `temps` jouée à l'identique dans
// l'arbre p63 (clone de la base 433c818f, sans carte) et dans l'arbre p64 : la comparaison
// avant/après se lit entre les deux sorties. Les familles carte/budget/dépôt réclament les
// exports du lot et ne tournent que dans l'arbre p64 (garde `possede` ci-dessous).
//   gommage   : la vraie IA de course.js roule lap par lap ; couverture sous la trajectoire
//               réellement suivie et 4 m hors d'elle — la trajectoire se gomme-t-elle au fil de la
//               séance ?
//   virage    : virage établi R ≈ 83 m à vitesse égale, carte morte contre carte gommée (et,
//               même carte gommée, trajectoire contre hors trajectoire) — le g se lit à la limite.
//   temps     : course de douze voitures à l'IA, temps au tour par voiture — l'influence sur
//               une IA de référence, p63 contre p64.
//   budget    : µs par lecture/dépôt et ms par seconde de séance pour douze voitures.
//   determinisme : deux séances à même graine, même carte bit pour bit, même fin de séance.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const RACINE = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['pneus', 'usure-pneus', 'circuit', 'couverts', 'chaussee', 'conduite', 'degats', 'contacts', 'course'])
  require(RACINE + f + '.js');
const B = globalThis.BITUME, C = B.conduite, CH = B.chaussee;
const DT = 1 / 120;
const c = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const cNeuf = () => B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const possede = typeof CH.deposerGomme === 'function' && typeof CH.lirePiste === 'function';
const dumper = carte => [...carte.cellules].map(([cle, cell]) => [cle, cell.gomme]);

// ---------------------------------------------------------------- gommage : lap par lap
function gommage(tours) {
  const circuit = cNeuf();
  // Voiture de référence : la vraie IA de course.js — elle conduit sa ligne réellement, et elle est
  // aveugle à la gomme (course.js lit chaussee.lire sans le champ gomme, comme dans le jeu) : la
  // trajectoire se gomme sous elle, lap après lap. Mesure passive : lecture tous les 50 m, sous la
  // trajectoire (d = 0) et 4 m hors d'elle.
  B.meteo = { actuel: { pluie: 0, mouille: 0, neigeSol: 0, fixe: true } };
  const co = B.course.creer(circuit, { mode: 'chrono', rivaux: 0, graine: 11 });
  const paliers = [];
  // Échantillonnage sous la trajectoire réellement suivie : la voiture lit sa propre couverture
  // tous les 30 pas, et celle 4 m plus haut de son décalage (hors d'elle). Le premier passage de
  // la ligne (départ à 40 m de la ligne en chrono) n'est pas un tour : les paliers sont les tours
  // réels, du premier complet au nième demandé.
  let dernierS = 0, premierPassage = false, toursFaits = 0, sommeSous = 0, sommeHors = 0, nEch = 0;
  const total = Math.round(700 * 120);
  for (let k = 0; k < total && toursFaits < tours; k++) {
    B.course.pas(co, B.course.commandesIA(co, co.joueur), DT);
    const et = co.joueur.etat, s = et.s;
    if (k % 30 === 0) {
      sommeSous += CH.lirePiste(circuit, s, et.d);
      sommeHors += CH.lirePiste(circuit, s, et.d + (et.d >= 0 ? 4 : -4));
      nEch++;
    }
    if (s < dernierS - 100) {
      if (!premierPassage) premierPassage = true;   // le départ des 40 m : pas un tour
      else {
        toursFaits++;
        paliers.push({ tour: toursFaits, cellules: CH.etatPiste().cellules.size,
          sousTrajectoire: +(sommeSous / nEch).toFixed(4), horsTrajectoire: +(sommeHors / nEch).toFixed(4) });
        sommeSous = sommeHors = nEch = 0;
      }
    }
    dernierS = s;
  }
  B.meteo = null;
  return { toursDemandes: tours, paliers };
}

// ---------------------------------------------------------------- virage : g à vitesse égale
// Dépôt SYNTHÉTIQUE gelé au virage mesuré (même méthode que le tapis gelé du lot p63) : la ligne
// d'axe de s ∈ [1985, 2065] reçoit `passes` passages de la voiture de référence simulée pas à pas,
// jusqu'à la couverture visée. Les variantes roulent sur le MÊME dépôt : l'écart ne porte que sur
// la lecture. La progression organique, elle, est mesurée par la famille `gommage`.
function gommerVirage(circuit, couvertureVisee) {
  if (!(couvertureVisee > 0)) return;
  // Une cellule de 3 m reçoit trois passages de 1 m : chaque passage dépose couverture/3.
  for (let s = 1985; s <= 2065; s += 1) CH.deposerGomme(circuit, s, 0, couvertureVisee / 3);
}
function virage(vitesse, couvertureVisee, dVise) {
  const circuit = cNeuf();
  // La voiture naît avant le dépôt : sa naissance est une séance neuve, la carte repart de vierge.
  const etat = C.creer(1990, dVise || 0);
  gommerVirage(circuit, couvertureVisee);
  Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
  etat.v = vitesse; etat.rapport = 5;
  const couverture = possede ? CH.lirePiste(circuit, etat.s, etat.d) : 0;
  let gSomme = 0, n = 0, gMax = 0, glisseMax = 0;
  for (let k = 0; k < 360; k++) {
    const kk = B.circuit.echantillon(circuit, etat.s).courbure;
    C.pas(etat, { gaz: 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, circuit, DT);
    if (k < 240) { const g = Math.abs(etat.alat) / 9.81; gSomme += g; gMax = Math.max(gMax, g); n++; }
    glisseMax = Math.max(glisseMax, etat.glisse);
  }
  return { couvertureVisee, couvertureDepart: +couverture.toFixed(4), vitesse, dVise: dVise || 0,
    gLatéralMax: +gMax.toFixed(3), gLatéralMoyen: +(gSomme / n).toFixed(3), glisseMax: +glisseMax.toFixed(3) };
}

// ---------------------------------------------------------------- temps : course à l'IA
function temps(secondesMax, toursVise) {
  B.meteo = { actuel: { pluie: 0, mouille: 0, neigeSol: 0, fixe: true } };
  const circuit = B.circuit.creer(1401, { theme: 'foret', longueur: 4200 });
  const co = B.course.creer(circuit, { mode: 'course', tours: 3, difficulte: 1, rivaux: 11, graine: 1401, placeJoueur: 8 });
  for (const v of co.voitures) v.etat.pneus = v.etat.pneusProchainArret = v.livree.pneus = 'slicks';
  let contacts = 0;
  const total = Math.round(secondesMax * 120);
  for (let k = 0; k < total; k++) {
    const ev = B.course.pas(co, B.course.commandesIA(co, co.joueur), DT);
    for (const e of ev) if (e.type === 'contact') contacts++;
    if (co.voitures.every(v => v.tours >= toursVise)) break;
  }
  const tempsTours = co.voitures.map(v => v.tempsTours.slice(0, toursVise).map(t => +t.toFixed(3)));
  const tous = tempsTours.flat();
  const sortie = { phase: co.phase, horloge: +co.horloge.toFixed(1), toursJoues: co.voitures.map(v => v.tours),
    contacts, vMax: +Math.max(...co.voitures.map(v => v.etat.v)).toFixed(2),
    tempsToursParVoiture: tempsTours,
    meilleurTour: +Math.min(...tous).toFixed(3), moyenneTours: +(tous.reduce((a, b) => a + b, 0) / tous.length).toFixed(3) };
  B.meteo = null;
  return sortie;
}

// ---------------------------------------------------------------- budget et déterminisme
function budget() {
  const circuit = cNeuf();
  for (let k = 0; k < 4000; k++) CH.deposerGomme(circuit, (k * .9) % c.longueur, (k % 7) - 3, .05);
  const mesure = fn => { const t0 = process.hrtime.bigint(); for (let k = 0; k < 20000; k++) fn(k); return +(Number(process.hrtime.bigint() - t0) / 1000 / 20000).toFixed(3); };
  const lecture = mesure(k => CH.lirePiste(circuit, (k * 1.1) % c.longueur, (k % 5) - 2));
  const depot = mesure(k => CH.deposerGomme(circuit, (k * 1.3) % c.longueur, (k % 5) - 2, .001));
  const chaussee = mesure(k => C.lireChaussee({ s: (k * 1.1) % c.longueur, d: (k % 5) - 2 }, circuit));
  return { lecturePiste_us: lecture, depotGomme_us: depot, lireChaussee_us: chaussee,
    seance12Voitures_msParSeconde: +(12 * 120 * (lecture + depot) / 1000).toFixed(3),
    cellules: CH.etatPiste().cellules.size };
}
function determinisme() {
  const rejouer = () => {
    const circuit = cNeuf();
    const etat = C.creer(0, 0);
    Object.assign(etat, B.pneus.creerEtat('slicks', { seance: 11, voiture: 0 }));
    for (let k = 0; k < 4800; k++) {
      const kk = B.circuit.echantillon(circuit, etat.s).courbure;
      C.pas(etat, { gaz: etat.v < 25 ? .7 : etat.v < 27 ? .2 : 0, frein: 0, volant: C.volantPour(etat, kk), aide: 0, guidage: 0, boite: 'auto' }, circuit, DT);
    }
    return { carte: JSON.stringify(dumper(CH.etatPiste())), fin: [etat.s, etat.d, etat.v, etat.distance] };
  };
  const a = rejouer(), b = rejouer();
  return { identique: a.carte === b.carte && JSON.stringify(a.fin) === JSON.stringify(b.fin), cellules: JSON.parse(a.carte).length };
}

const resultat = { date: '2026-12-09', lot: 'piste-vivante-20261209', sonde: 'piste vivante',
  arbre: possede ? 'p64' : 'p63 (base 433c818f, sans carte)', node: process.version };
if (possede) {
  resultat.gommage = gommage(4);
  for (const vitesse of [37, 39, 41])
    for (const couv of [0, .25, .5, .75, 1])
      resultat[`virage_v${vitesse}_c${couv}`] = virage(vitesse, couv, 0);
  // Même carte pleine qu'à v39/c1, mais 4 m hors de la trajectoire gommée : la gomme morte.
  resultat.virage_hors_ligne = virage(39, 1, -4);
  resultat.budget = budget();
  resultat.determinisme = determinisme();
}
resultat.temps = temps(320, 2);
writeFileSync(new URL('./resultats-piste-vivante' + (possede ? '' : '-p63') + '.json', import.meta.url),
  JSON.stringify(resultat, null, 1) + '\n');
console.log(JSON.stringify(resultat, null, 1));