// Diagnostic d'architecture : empreinte du box, image par image (mission X3, pilote-en-feu).
// Reproduit exactement equipe/arret/empreintePiece de verifications/pilote-en-feu.test.mjs
// (entrée 1 : feu 1, k 2, duree 12, fps 120). Sortie : « IMG <i> <sha256 de l'image > » par
// image ; avec BITUME_IMG=<i>, les lignes brutes de l'image i sur stderr (« LINE <n> <json> »).
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = process.env.BITUME_ROOT || '/home/m4d135/work/bitume-qwen-20261117/bitume';
const req = createRequire(import.meta.url);
for (const f of ['circuit', 'pneus', 'mouvements-stand', 'equipe-stands', 'feu-moteur', 'carene', 'main', 'humain-donnees',
  'humain-corps', 'voiture']) req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME, E = B.equipeStands, PF = B.feuMoteur.PARAMS;
const source = fs.readFileSync(path.join(ROOT, 'src', 'equipe-stands.js'), 'utf8');
const bornes = source.match(/const OBSTACLES_FUITE = (\[\[.*?\]\]), FUITE_X = ([\d.]+), FUITE_W = ([\d.]+);/);
const OBSTACLES = JSON.parse(bornes[1].replace(/(^|[,[])\s*(-?)\./g, '$1$20.'));

const circuit = B.circuit.creer(11, { theme: 'foret', longueur: 4200 });
const SB = circuit.stands, sBox = Number.isFinite(SB.sBox) ? SB.sBox : (SB.garage0 + SB.garage1) / 2;
const dBox = Number.isFinite(SB.dBox) ? SB.dBox : SB.d;
const LIVREE = { couleur: [.8, .1, .05], seconde: [.9, .9, .9], casque: [.95, .8, .1], combinaison: [.1, .15, .6] };

function equipe(feu, { type, duree = 12, k = 0, victimes = true } = {}) {
  const eq = E.creer(circuit, null, { extincteurs: true });
  const st = { phase: 'service', t: 0, duree, feuAvant: feu, poudre: 0, sService: sBox + k * .013, dService: dBox,
    carburantAvant: 30, pneus: 'slicks', pneusAvant: 'slicks' };
  const v = { id: 3, livree: { ...LIVREE, vehicule: type }, etat: { stands: null, v: 0, pneus: 'slicks', feu }, degats: { roues: [] } };
  const f = eq.fBox;
  const ctx = { course: { voitures: [v] }, nuit: 0, cameraPos: [f.x + 8, 4, f.z + 8],
    poses: { 3: { x: f.x, y: f.y, z: f.z, cap: f.cap, tangage: 0, roulis: 0 } } };
  E.animer(eq, 50, ctx, []);
  v.etat.stands = st;
  if (!victimes) { eq.arretFeu = st; eq.nAllumages = 0; }
  return { eq, st, v, ctx };
}

const empreintePiece = o => [o.shape, o.p, o.r, o.s, o.color ?? null, o.alpha ?? 0, o.emissive ?? 0,
  o.fxFire ? 1 : 0, o.fxSmoke ? 1 : 0, o.fxSpark ? 1 : 0];
const IMG = process.env.BITUME_IMG ? Number(process.env.BITUME_IMG) : -1;
const fps = 120, duree = 12;
const r = equipe(1, { k: 2, duree, type: null });
const { eq, st, ctx } = r;
let feuVoiture = 1, finFeu = null;
for (let i = 0; i <= Math.round((duree + .5) * fps); i++) {
  const tt = i / fps;
  st.t = tt; st.phase = tt < duree ? 'service' : 'sortie';
  if (tt >= PF.arrivee && feuVoiture > 0) { st.poudre = 1; feuVoiture = Math.max(0, feuVoiture - 1 / fps / PF.eteindre); if (feuVoiture === 0) finFeu = tt; }
  else st.poudre = finFeu !== null && tt < finFeu + PF.poudre ? 1 : 0;
  const sortie = [];
  E.animer(eq, 100 + tt, ctx, sortie);
  if (!eq.flash.fait) { eq.flash.fait = true; }
  const lignes = [];
  lignes.push(String(eq.piloteDehors) + '|');
  const lampes = [];
  E.lumieres(eq, 100 + tt, lampes);
  for (const l of lampes) lignes.push(JSON.stringify([l.p, l.power, l.color]) + '|');
  for (const o of sortie) lignes.push(JSON.stringify(empreintePiece(o)) + '|');
  lignes.push('\n');
  const h = createHash('sha256');
  for (const l of lignes) h.update(l);
  process.stdout.write(`IMG ${i} ${h.digest('hex')}\n`);
  if (IMG === i) {
    lignes.forEach((l, n) => process.stderr.write(`LINE ${n} ${l.replace(/\n/g, '\\n')}\n`));
  }
}
process.stdout.write(`ARCH ${process.arch} NODE ${process.version}\n`);