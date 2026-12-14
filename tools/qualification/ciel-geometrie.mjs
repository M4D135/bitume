#!/usr/bin/env node
// C1 : cadrage mathématique des astres depuis les vrais tracés et les vraies caméras.
// Aucun rendu : les arbres, le relief devant l'astre, les nuages et le HUD restent à lire sur les captures.
// Usage : node tools/qualification/ciel-geometrie.mjs [racine-du-depot] > geometrie.json
// Un autre checkout peut servir de racine pour mesurer l'avant avec exactement le même calcul.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const borner = x => Math.max(-1, Math.min(1, x));
const scalaire = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const capDeg = a => (a * DEG % 360 + 360) % 360;

// Ces fonctions pures restent privées dans jeu.js. On exécute leur source au lieu d'une copie du cadrage.
// Le compteur convient à ces fonctions (accolades équilibrées jusque dans leurs commentaires).
function fonction(source, nom) {
  const debut = source.indexOf('  function ' + nom + '(');
  if (debut < 0) throw new Error('Fonction de production introuvable : ' + nom);
  let fin = source.indexOf('{', debut), niveau = 1;
  for (fin++; niveau && fin < source.length; fin++) {
    if (source[fin] === '{') niveau++;
    else if (source[fin] === '}') niveau--;
  }
  if (niveau) throw new Error('Fonction incomplète : ' + nom);
  return source.slice(debut, fin);
}
function entre(source, debut, fin) {
  const a = source.indexOf(debut), b = source.indexOf(fin, a);
  if (a < 0 || b < 0) throw new Error('Bloc de production introuvable : ' + debut);
  return source.slice(a, b);
}
function constante(source, nom) {
  const m = source.match(new RegExp('^  const ' + nom + ' = [^\\n]+;', 'm'));
  if (!m) throw new Error('Constante de production introuvable : ' + nom);
  return m[0];
}

export function chargerCiel(racine = RACINE) {
  racine = path.resolve(racine);
  // Une racine par processus : les modules du jeu exposent les mêmes globaux que dans la page assemblée.
  for (const nom of ['ferro/render-shared', 'ferro/webgpu-shaders', 'circuit', 'circuit-raccords',
    'route-des-cimes', 'marseille', 'destinations', 'decor', 'route-sans-fin',
    'route-sans-fin-fenetre', 'ambiance', 'carene', 'main', 'ferro/vehicle-dynamics',
    'usure-pneus', 'pneus', 'conduite', 'voiture']) require(path.join(racine, 'src', nom + '.js'));
  const B = globalThis.BITUME, ferro = globalThis.FRender.shared;
  const jeu = readFileSync(path.join(racine, 'src/jeu.js'), 'utf8');
  const decor = readFileSync(path.join(racine, 'src/decor.js'), 'utf8');
  const catalogueSource = jeu.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/);
  if (!catalogueSource) throw new Error('Catalogue introuvable');
  const catalogue = new Function('return (' + catalogueSource[1] + ');')();
  const circuit = new Function('B', 'CATALOGUE', 'const circuits=[];\n' + fonction(jeu, 'circuit') + '\nreturn circuit;')(B, catalogue);

  // La sélection inclut c.soleil, l'exception Larche et la palette photographique. Le décor lourd n'est pas généré.
  const selection = entre(decor, '    const baseTheme =', '    const g =');
  const palettes = entre(decor, '  const PALETTES_PHOTO =', '  function appliquerPalettePhoto(');
  const aideSoleil = decor.includes('  function directionSoleil(') ? fonction(decor, 'directionSoleil') : '';
  const larche = decor.includes('  const SOLEIL_LARCHE =') ? constante(decor, 'SOLEIL_LARCHE') : '';
  const theme = new Function('B', `
    const THEMES=B.decor.THEMES;
    ${aideSoleil}\n${larche}\n${palettes}
    ${fonction(decor, 'appliquerPalettePhoto')}\n${fonction(decor, 'normaliserQualite')}
    return function(c, options={}) { ${selection}\nreturn th; };
  `)(B);
  const cameras = new Function('B', `
    const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
    ${constante(jeu, 'PORTEE_VUE')}
    const estTactile=false,canvas={clientWidth:1280,clientHeight:720};
    // Sans géométrie de décor, sol=-Infinity signifie qu'aucun relèvement anticollision n'est simulé.
    const scene={decor:{sol:()=>-Infinity}},reglages={champ:60,secousses:0},session={type:'course'};
    const modeRetroEffectif=()=> 'normal';
    ${constante(jeu, 'INCLINAISON_COCKPIT')}
    ${entre(jeu, '  const ANCRAGES_CAMERAS =', '  function cameraEmbarquee(')}
    ${['champCockpit', 'cameraCockpit', 'champAdapte', 'cameraEmbarquee', 'cameraPoursuite', 'porteeGlace', 'cameraReflet'].map(n => fonction(jeu, n)).join('\n')}
    return {cameraCockpit,cameraEmbarquee,cameraPoursuite,cameraReflet,session,canvas,reglages};
  `)(B);
  const profondeurOmbre = new Function(fonction(jeu, 'profondeurOmbre') + '\nreturn profondeurOmbre;')();
  const shader = globalThis.FRenderWebGPUShaders.programs.sky.fragment;
  // FERRO 0.3.69 : au couchant, le disque du soleil se resserre (mix). On retient son rayon de plein jour, le plus grand.
  const disques = [...shader.matchAll(/smoothstep\((?:mix\()?(0\.999\d+)f,\s*0\.999\d+f,/g)];
  if (disques.length !== 2) throw new Error('Rayons du soleil/de la lune à relire dans le shader FERRO');
  const rayons = { soleil: Math.acos(Number(disques[0][1])) * DEG, lune: Math.acos(Number(disques[1][1])) * DEG };
  return { racine, B, ferro, catalogue, circuit, theme, cameras, profondeurOmbre, rayons };
}

export function orientation(direction) {
  return { azimut: capDeg(Math.atan2(direction[0], -direction[2])),
    hauteur: Math.atan2(direction[1], Math.hypot(direction[0], direction[2])) * DEG };
}

// Distance angulaire exacte du centre à chacun des quatre plans du cadre. Un disque entier doit tenir
// dans les quatre demi-espaces ; un simple test du centre accepterait à tort un astre coupé par le bord.
export function projeter(ctx, direction, camera, aspect, rayon = ctx.rayons.soleil) {
  const d = ctx.ferro.environmentInfo({ sunDirection: direction }).sunDirection;
  const axes = ctx.ferro.cameraAxes(camera), x = scalaire(d, axes.right), y = scalaire(d, axes.up), z = scalaire(d, axes.forward);
  const tv = Math.tan(Math.max(10, Math.min(110, camera.fov)) * RAD / 2), th = tv * aspect;
  const plans = [(z * th - x) / Math.hypot(1, th), (z * th + x) / Math.hypot(1, th),
    (z * tv - y) / Math.hypot(1, tv), (z * tv + y) / Math.hypot(1, tv)];
  const marge = Math.asin(borner(Math.min(...plans))) * DEG;
  return { x: x / (z * th), y: y / (z * tv), devant: z > 0, margeDeg: marge,
    centre: z > 0 && marge > 0, disque: z > 0 && marge > rayon, fov: camera.fov, pitch: camera.pitch * DEG };
}

export function vues(ctx, point, format = 'solo', vitesse = 30) {
  const C = ctx.cameras, B = ctx.B;
  C.session.type = format === 'solo' ? 'course' : 'duo';
  C.canvas.clientWidth = format === 'cote' ? 640 : 1280;
  C.canvas.clientHeight = format === 'haut' ? 360 : 720;
  const pose = { x: point.x, y: point.y, z: point.z, cap: point.cap,
    tangage: Math.atan(point.pente || 0), roulis: point.devers || 0 };
  const etat = { v: vitesse, alat: 0, along: 0, volant: 0, surface: 'route', rapport: 3 };
  const etatVue = () => ({ type: C.session.type, camCap: null, tRendu: 0 });
  const cameras = {
    cockpit: C.cameraCockpit(etatVue(), pose, etat, 0, 0),
    poursuite: C.cameraPoursuite(etatVue(), pose, etat, 0),
    proche: C.cameraPoursuite(etatVue(), pose, etat, 0, 'poursuite-proche'),
    arceau: C.cameraEmbarquee(pose, etat, 'arceau'),
    nez: C.cameraEmbarquee(pose, etat, 'nez'),
    'aileron-avant': C.cameraEmbarquee(pose, etat, 'aileron-avant'),
  };
  // La taille du rendu des glaces dépend de leur projection : 160×90 est un cas de comparaison déclaré,
  // pas une prétendue taille unique du jeu. Les vrais reflets et leur taille sont consignés par ciel-captures.mjs.
  const glaces = B.voiture.glacesCockpit({ p: [pose.x, pose.y, pose.z], cap: pose.cap, tangage: pose.tangage, roulis: pose.roulis });
  const reflets = glaces.map(g => C.cameraReflet(g, cameras.cockpit, pose, 160, 90, { pos: [0, 0, 0] }));
  return { cameras, reflets, aspect: C.canvas.clientWidth / C.canvas.clientHeight };
}

export function echantillons(ctx, c, distanceCourse = c.longueur) {
  const points = [];
  for (let i = 0; i < c.n && i * c.pas <= distanceCourse; i += 5) {
    const s = i * c.pas, p = ctx.B.circuit.echantillon(c, s);
    points.push({ s, x: p.x, y: p.y, z: p.z, cap: p.cap,
      pente: p.pente || c.pente[i] || 0, devers: p.devers || 0,
      couvert: !!ctx.B.circuit.dansCouvert(c, s, 30), poids: 5 * c.pas / Math.max(10, c.vitesse?.[i] || c.vitesses?.[i] || 30) });
  }
  return points;
}

export function analyserCircuit(ctx, index) {
  const k = ctx.catalogue[index], c = ctx.circuit(index), th = ctx.theme(c), direction = th.atmosphere.sunDirection;
  const points = echantillons(ctx, c, k.distanceCourse), directionDeg = orientation(direction);
  const comptages = {}, candidats = [], hist = Array.from({ length: 72 }, (_, i) => ({ azimut: i * 5, poids: 0, face: 0 }));
  let total = 0;
  for (const p of points) {
    total += p.poids;
    for (const h of hist) {
      const ecart = Math.abs(angle(h.azimut * RAD - p.cap - Math.PI / 2));
      if (ecart < 10 * RAD) h.poids += p.poids;
      if (ecart < 51 * RAD) h.face += p.poids;
    }
    const sortie = { s: p.s, position: [p.x, p.y, p.z], azimutRoute: capDeg(p.cap + Math.PI / 2),
      pente: p.pente, roulis: p.devers, couvert: p.couvert };
    for (const format of ['solo', 'haut', 'cote']) {
      const { cameras, aspect, reflets } = vues(ctx, p, format);
      const projections = {};
      for (const [nom, camera] of Object.entries(cameras)) {
        const q = projeter(ctx, direction, camera, aspect), cle = format + '-' + nom;
        const compte = comptages[cle] || (comptages[cle] = { centre: 0, disque: 0, disqueHorsTunnel: 0 });
        if (q.centre) compte.centre += p.poids;
        if (q.disque) { compte.disque += p.poids; if (!p.couvert) compte.disqueHorsTunnel += p.poids; }
        projections[nom] = q;
      }
      sortie[format] = projections;
      if (format === 'solo') sortie.reflets160x90 = reflets.map(cam => projeter(ctx, direction, cam, 160 / 90));
    }
    if (!p.couvert && sortie.solo.cockpit.disque && sortie.solo.poursuite.disque) candidats.push(sortie);
  }
  const classement = candidats.sort((a, b) => Math.min(b.solo.cockpit.margeDeg, b.solo.poursuite.margeDeg)
    - Math.min(a.solo.cockpit.margeDeg, a.solo.poursuite.margeDeg));
  const positions = [], ecartMinimum = k.id === 'ovale-des-forges' ? 35 : 300;
  for (const q of classement) if (positions.every(p => Math.abs(p.s - q.s) > ecartMinimum)) {
    positions.push(q); if (positions.length === 3) break;
  }
  for (const compte of Object.values(comptages)) for (const cle of Object.keys(compte)) compte[cle] = compte[cle] / total * 100;
  const dominant = hist.reduce((a, b) => a.poids > b.poids ? a : b);
  const droite = c.ligneDroite ? { ...c.ligneDroite,
    azimut: capDeg(ctx.B.circuit.echantillon(c, (c.ligneDroite.debut + c.ligneDroite.fin) / 2).cap + Math.PI / 2) } : null;
  const ambiance = ctx.B.ambiance.creer(th.atmosphere, c.theme === 'montagne');
  const cycle = { duree: ctx.B.ambiance.DUREE_CYCLE, hauteurMin: Infinity, hauteurMax: -Infinity,
    ombres: [68, 96].map(etendue => ({ etendue, profondeurMin: Infinity, profondeurMax: -Infinity })) };
  for (let t = 0; t <= cycle.duree; t++) {
    ctx.B.ambiance.appliquer(ambiance, 'cycle', t);
    const h = orientation(ctx.ferro.environmentInfo(ambiance.atmosphere).sunDirection).hauteur;
    cycle.hauteurMin = Math.min(cycle.hauteurMin, h); cycle.hauteurMax = Math.max(cycle.hauteurMax, h);
    for (const o of cycle.ombres) {
      const profondeur = ctx.profondeurOmbre(ambiance.atmosphere.sunDirection, o.etendue);
      o.profondeurMin = Math.min(o.profondeurMin, profondeur); o.profondeurMax = Math.max(o.profondeurMax, profondeur);
    }
  }
  return { index, id: k.id, theme: c.theme, longueur: c.longueur, distanceCourse: k.distanceCourse || c.longueur,
    direction: direction.slice(), ...directionDeg, capDominant: dominant.azimut,
    ecartCapDominant: angle((directionDeg.azimut - dominant.azimut) * RAD) * DEG,
    droite, ecartDroite: droite ? angle((directionDeg.azimut - droite.azimut) * RAD) * DEG : null,
    histogramme: hist.map(h => ({ azimut: h.azimut, tempsRelatif: h.poids / total, face51Deg: h.face / total })),
    ombres: [68, 96].map(etendue => ({ etendue, profondeur: ctx.profondeurOmbre(direction, etendue) })), cycle,
    comptages, positions };
}

export function analyserCiel(ctx) {
  return { format: 'bitume-ciel-c1-geometrie-v1',
    hypotheses: { toile: [1280, 720], vitesse: 30, champCockpit: 60, secousses: 0, espacement: 'cinq sommets du tracé',
      ponderation: 'distance / consigne IA ; indicateur de cadrage, pas un temps de course mesuré',
      filtreTunnel: 'ouvrage et marge de 30 m', rayonsDeg: ctx.rayons },
    limites: ['Aucun pixel rendu ; les projections ne prouvent ni dégagement de l’astre, ni contraste, ni performances.',
      'Relief anticollision de la poursuite, secousses, tête du pilote, télé et modèle 205 à examiner en jeu.',
      'Les demi-écrans sont mesurés séparément ; une poursuite en partage haut/bas peut laisser midi au-dessus du cadre.',
      'Les reflets sont calculés avec la caméra réelle et un rectangle déclaré de 160×90, à confirmer à leur taille réelle.',
      'La profondeur des ombres indiquée vaut à midi ; crénelage et couverture au lever/coucher demandent les captures.'],
    circuits: ctx.catalogue.map((_, i) => analyserCircuit(ctx, i)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ctx = chargerCiel(process.argv[2] || RACINE);
  process.stdout.write(JSON.stringify(analyserCiel(ctx), null, 2) + '\n');
}
