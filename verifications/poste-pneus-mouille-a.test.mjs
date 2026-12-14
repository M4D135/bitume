import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'pneus-mouille-a';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext("Math.random = () => { throw new Error('Math.random interdit'); }; Object.freeze(Math);", contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  const poste = contexte.BITUME.poste[nom];
  assert.equal(typeof poste.creer, 'function');
  return poste.creer;
}
function empreinte({ gauche, droite }) {
  const h = createHash('sha256');
  for (const canal of [gauche, droite]) h.update(new Uint8Array(canal.buffer, canal.byteOffset, canal.byteLength));
  return h.digest('hex');
}
function mesures(canal) {
  let somme = 0, e = 0, pic = 0, delta = 0;
  for (let i = 0; i < canal.length; i++) {
    const v = canal[i];
    if (!Number.isFinite(v)) assert.fail('NaN/Inf à ' + i);
    somme += v; e += v*v; pic = Math.max(pic, Math.abs(v));
    if (i) delta += (v - canal[i-1])**2;
  }
  return { dc: somme/canal.length, rms: Math.sqrt(e/canal.length), pic,
    saut: Math.abs(canal[0]-canal[canal.length-1]), pente: Math.sqrt(delta/(canal.length-1)) };
}
function verifier(son, taux, force=1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const { gauche, droite } = son;
  assert.notEqual(gauche.buffer, droite.buffer);
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, taux*5, 'cinq secondes exactes');
    const m = mesures(canal);
    assert.ok(m.pic <= .821*force && m.pic < .9, 'crête bornée');
    assert.ok(Math.abs(m.dc) < 1e-7, 'pas de composante continue');
    if (!force) { assert.equal(m.rms, 0); continue; }
    assert.ok(m.rms > .035*force && m.rms < .35*force, 'signal audible sans écrêtage');
    assert.ok(m.saut < .045*force && m.saut < m.pente*.6, 'jonction sans impulsion');
    // Pas de fondu vers le silence aux bornes : le roulement continue.
    const k = Math.floor(taux*.025);
    for (const bloc of [canal.subarray(0,k), canal.subarray(canal.length-k)])
      assert.ok(mesures(bloc).rms > m.rms*.4, 'énergie maintenue au raccord');
  }
  if (force) {
    let gg=0,dd=0,gd=0;
    for(let i=0;i<gauche.length;i++){gg+=gauche[i]**2;dd+=droite[i]**2;gd+=gauche[i]*droite[i];}
    const correlation=gd/Math.sqrt(gg*dd);
    assert.ok(correlation>.15 && correlation<.85, 'caisse commune, roues stéréo distinctes');
    assert.ok(Math.abs(Math.log(gg/dd))<.4, 'équilibre des deux flancs');
  }
}

test('pneus mouillés : registre isolé, source autonome sous 14 Ko', () => {
  charger();
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
test('pneus mouillés : durée, amplitudes, DC, stéréo et boucle pour plusieurs taux et graines', () => {
  const creer=charger();
  for(const taux of [8000,22050,44100,48000,96000,192000])
    for(const graine of [0,350,-17,'pluie']) verifier(creer({taux,graine}),taux);
});
test('pneus mouillés : déterminisme intercalé, entre VM, variantes et tampons indépendants', () => {
  const creer=charger(), second=charger();
  const options=Object.freeze({taux:22050,graine:'flanc',force:.8,variante:3});
  const a=creer(options), hash=empreinte(a);
  assert.notEqual(hash,empreinte(creer({...options,graine:1})));
  assert.notEqual(hash,empreinte(creer({...options,variante:4})));
  assert.equal(hash,empreinte(creer(options)));
  const b=second(options);
  assert.equal(hash,empreinte(b));
  a.gauche[0]=42; a.droite[0]=42;
  assert.equal(hash,empreinte(b));
  assert.equal(hash,empreinte(creer(options)));
});
test('pneus mouillés : force proportionnelle, silence et options hors domaine', () => {
  const creer=charger(), o={taux:8000,graine:12};
  const plein=creer(o), faible=creer({...o,force:.25});
  verifier(faible,o.taux,.25);
  for(const k of ['gauche','droite']) for(let i=0;i<faible[k].length;i++)
    assert.ok(Math.abs(faible[k][i]-.25*plein[k][i])<1e-7);
  verifier(creer({...o,force:0}),o.taux,0);
  verifier(creer({...o,force:-1}),o.taux,0);
  assert.equal(empreinte(plein),empreinte(creer({...o,force:2})));
  assert.equal(empreinte(plein),empreinte(creer({...o,force:NaN})));
  const defaut=empreinte(creer());
  for(const opt of [null,false,{}, {taux:NaN,graine:Infinity,force:NaN,variante:null}])
    assert.equal(empreinte(creer(opt)),defaut);
  verifier(creer({taux:1}),8000);
});
test('pneus mouillés : budget CPU inférieur à 60 ms par seconde de son', () => {
  const creer=charger();
  creer({taux:48000,graine:0});
  for (const taux of [48000,96000]) {
    const temps=[];
    for(let i=0;i<3;i++) {
      const debut=performance.now();
      creer({taux,graine:i+1});
      temps.push((performance.now()-debut)/5);
    }
    const mediane=temps.sort((a,b)=>a-b)[1];
    console.log(taux + " Hz : " + mediane.toFixed(2) + " ms/s de son (médiane)");
    assert.ok(mediane<60,'budget de synthèse dépassé');
  }
});
