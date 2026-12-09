// Sonde p63 — vibreurs bombés et ondulés + patch de contact : la même rampe dessinée (maillage
// identique, décor intact) est lue de deux façons, dans le même binaire :
//   rampe-seule  : drapeau de vibreur absent, rampette taguée piste — la suspension ne voit qu'une
//                  rampe droite plate dans la marche (comportement p62) ;
//   bombé-ondulé : drapeau posé, rampette taguée vibreur — la suspension lit le profil réel
//                  (chaussee.hauteurVibreur) et le patch de trois sondes fusionne charge et
//                  centre de pression (comportement p63).
// Mesures : charge moyenne/écart/rugosité des roues droites dans la section, hauteur de caisse et
// accélération verticale (réaction mesurée), nombre de points au sol par roue, budget ms/pas.
// Le script tourne à l'identique dans l'arbre p63 et dans l'arbre baseline (main 237b8426) :
// même scénario, mêmes nombres produit par chaque binaire.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const RACINE = new URL('../../../../../src/', import.meta.url).pathname;
for (const f of ['circuit', 'conduite', 'degats', 'contacts', 'obstacles', 'course', 'solides-physx', 'physique'])
  require(RACINE + f + '.js');
const { chargerPhysX } = await import(new URL('../../../../../verifications/helpers/physx-runtime.mjs', import.meta.url).href);
const B = globalThis.BITUME, X = globalThis.FPhysX = await chargerPhysX(), DT = 1 / 120;
const NEUTRE = { gaz: 0, frein: 0, volant: 0, aide: 0, guidage: 0, boite: 'auto' };

const N = 500, PAS = 2, LONGUEUR = N * PAS;
function tracé(drapeau) {
  const c = { n: N, pas: PAS, longueur: LONGUEUR, largeur: 14, graine: 7, theme: 'foret', depart: 0 };
  for (const k of ['x', 'y', 'z', 'cap', 'courbure', 'pente', 'devers', 'ligne', 'vitesse', 'limiteG', 'limiteD'])
    c[k] = new Float64Array(N);
  c.vibreur = new Uint8Array(N);
  for (let i = 0; i < N; i++) { c.x[i] = i * PAS; c.vitesse[i] = 75; c.limiteG[i] = c.limiteD[i] = 100; }
  if (drapeau) for (let i = 150; i < 190; i++) c.vibreur[i] = 2;
  return c;
}
function decor(rampetteVibreur) {
  const rangs = [[-40, 0], [-8.2, 0], [8.2, 0], [40, 0]];
  const nx = 28, sommets = [], indices = [], surfaces = [];
  for (let ix = 0; ix < nx; ix++) for (const [z, y] of rangs)
    sommets.push(-50 + ix * 20, y, z, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
  const no = (ix, iz) => ix * rangs.length + iz;
  for (let ix = 0; ix < nx - 1; ix++) for (let iz = 0; iz < rangs.length - 1; iz++) {
    const a = no(ix, iz), b = no(ix, iz + 1), c0 = no(ix + 1, iz), d = no(ix + 1, iz + 1);
    indices.push(a, b, c0, b, d, c0);
    const z0 = rangs[iz][0], z1 = rangs[iz + 1][0];
    const herbe = Math.max(z0, z1) <= -8.2 || Math.min(z0, z1) >= 8.2;
    surfaces.push(herbe ? 3 : 1, herbe ? 3 : 1);
  }
  if (rampetteVibreur !== null) {
    const x0 = 290, x1 = 390, base = sommets.length / 13;
    sommets.push(x0, 0, 7, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    sommets.push(x0, .05, 8.2, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    sommets.push(x1, 0, 7, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    sommets.push(x1, .05, 8.2, 0, 1, 0, 0, 0, 0, 14, .16, .16, .17);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    surfaces.push(rampetteVibreur ? 2 : 1, rampetteVibreur ? 2 : 1);
  }
  return { nappes: [{ sommets: new Float32Array(sommets), indices: new Uint32Array(indices),
    surfaceType: 'accotement', surfacesPhysX: new Uint8Array(surfaces) }], lots: [], obstacles: [] };
}
function seance(rampetteVibreur, drapeau) {
  const c = tracé(drapeau);
  const decorFixe = decor(rampetteVibreur);
  c.obstacles = B.obstacles.creer([]);
  const co = B.course.creer(c, { mode: 'chrono', rivaux: 0, tours: 10, graine: 1 });
  co.phase = 'course';
  const v = co.voitures[0];
  v.etat.s = 250; v.etat.d = 7.0; v.etat.v = 30; v.joueur = true;
  B.physique.installer(co, decorFixe);
  return { co, ph: v.etat._physx };
}
function mesurer(seconde, pas) {
  const cmd = { ...NEUTRE, gaz: .35 };
  for (let k = 0; k < 120; k++) B.course.pas(seconde.co, cmd, DT);   // chauffe
  const charges = [], hauteurs = [];
  const t0 = performance.now();
  for (let k = 0; k < pas; k++) {
    B.course.pas(seconde.co, cmd, DT);
    const w = seconde.ph.contacts;
    charges.push({ s: seconde.ph.e.s, ar: (w[1].load + w[3].load) / 2, av: (w[0].load + w[2].load) / 2,
      surface: w[1].surface, touches: w.reduce((t, r) => t + (r.sondes ? r.sondes.filter(h => h.hit).length : 1), 0) });
    hauteurs.push(seconde.ph.pose[1]);
  }
  const msParPas = (performance.now() - t0) / pas;
  B.physique.liberer(seconde.co);
  const dans = charges.filter(x => x.s >= 300 && x.s <= 380);
  const hDans = hauteurs.filter((_, i) => charges[i].s >= 300 && charges[i].s <= 380);
  const stat = (tab, ordre) => {
    if (!tab.length) return null;
    let m = 0; for (const x of tab) m += x; m /= tab.length;
    let v = 0; for (const x of tab) v += (x - m) ** 2;
    let d2 = 0; for (let i = 2; i < tab.length; i++) { d2 += (tab[i] - 2 * tab[i - 1] + tab[i - 2]) ** 2; }
    const dec = ordre === 'hauteur' ? 4 : 2;
    return { moyenne: +m.toFixed(dec), ecart: +Math.sqrt(v / tab.length).toFixed(dec),
      rugosite: +Math.sqrt(d2 / Math.max(1, tab.length - 2)).toFixed(dec),
      min: +Math.min(...tab).toFixed(dec), max: +Math.max(...tab).toFixed(dec), n: tab.length };
  };
  return { pas, msParPas: +msParPas.toFixed(3),
    chargeDroite: stat(dans.map(x => x.ar)), chargeAvant: stat(dans.map(x => x.av)),
    hauteurCaisse: stat(hDans, 'hauteur'),
    surfacesVibreur: dans.filter(x => x.surface === 'vibreur').length,
    pointsAuSolParRoue: charges.length ? Math.round(charges.reduce((t, x) => t + x.touches, 0) / charges.length / 4 * 10) / 10 : 0 };
}

const resultat = { date: '2026-12-09', lot: 'physique-p63', sonde: 'vibreur bombé/ondulé et patch',
  binaire: { hauteurVibreur: typeof B.chaussee?.hauteurVibreur === 'function' },
  rampeSeule: mesurer(seance(false, false), 600),
  bombeOndule: mesurer(seance(true, true), 600) };
writeFileSync(new URL('./resultats-vibreur-' + (resultat.binaire.hauteurVibreur ? 'p63' : 'p62') + '.json', import.meta.url),
  JSON.stringify(resultat, null, 1) + '\n');
console.log(JSON.stringify(resultat, null, 1));