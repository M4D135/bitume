// Captures les empreintes de référence du box AVANT extraction de l'assistant (src/equipe-stands.js d'origine).
// Même scenario que le test « box inchangé » ajouté dans verifications/pilote-en-feu.test.mjs.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createHash } from 'node:crypto';

const req = createRequire(import.meta.url);
const ROOT = '/home/m4d135/work/bitume-agents/x3-pilote';
for (const f of ['circuit', 'pneus', 'mouvements-stand', 'equipe-stands', 'feu-moteur', 'carene', 'main', 'humain-donnees',
  'humain-corps', 'voiture']) req(path.join(ROOT, 'src', f + '.js'));
const B = globalThis.BITUME, E = B.equipeStands, S = E.SORTIE, PF = B.feuMoteur.PARAMS;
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
function arret(feu, { fps = 30, chaque, ...options } = {}) {
  const r = equipe(feu, options), { eq, st, ctx } = r, duree = st.duree;
  let feuVoiture = feu, finFeu = null;
  r.flashs = [];
  for (let i = 0; i <= Math.round((duree + .5) * fps); i++) {
    const tt = i / fps;
    st.t = tt; st.phase = tt < duree ? 'service' : 'sortie';
    if (tt >= PF.arrivee && feuVoiture > 0) { st.poudre = 1; feuVoiture = Math.max(0, feuVoiture - 1 / fps / PF.eteindre); if (feuVoiture === 0) finFeu = tt; }
    else st.poudre = finFeu !== null && tt < finFeu + PF.poudre ? 1 : 0;
    const sortie = [];
    E.animer(eq, 100 + tt, ctx, sortie);
    if (!eq.flash.fait) { r.flashs.push({ tt, ...eq.flash }); eq.flash.fait = true; }
    if (chaque) chaque(eq, tt, sortie);
  }
  r.P = eq.pilote.plan;
  return r;
}
const objet = o => [o.shape, o.p, o.r, o.s, o.color ?? null, o.alpha ?? 0, o.emissive ?? 0, o.fxFire ? 1 : 0, o.fxSmoke ? 1 : 0, o.fxSpark ? 1 : 0];
const ARRETS = [[1, 2, 12, undefined], [.45, 5, 12, undefined], [1, 2, 12, '205'], [.9, 0, 9.5, undefined]];
for (const [feu, k, duree, type] of ARRETS) {
  const h = createHash('sha256');
  arret(feu, { k, duree, type, fps: 120, chaque(eq, tt, sortie) {
    h.update(String(eq.piloteDehors) + '|');
    const lampes = [];
    E.lumieres(eq, 100 + tt, lampes);
    for (const l of lampes) h.update(JSON.stringify([l.p, l.power, l.color]) + '|');
    for (const o of sortie) h.update(JSON.stringify(objet(o)) + '|');
    h.update('\n');
  } });
  console.log(JSON.stringify({ feu, k, duree, type: type || null, empreinte: h.digest('hex') }));
}