import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-gravier.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-gravier.js' });
const graines = [0, 1, 159, -17, 0xffffffff, 'gravier humide', ''];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const creer = contexte.BITUME.poste['son-gravier'].creer;
  assert.equal(typeof creer, 'function');
  return { contexte, creer };
}
function empreinte({ gauche, droite }) {
  return createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
}
function mesurer(canal) {
  let somme=0, carres=0, derivee=0, pic=0, fortes=0;
  for (let i=0;i<canal.length;i++) {
    const x=canal[i];
    assert.ok(Number.isFinite(x), 'ni NaN ni infini');
    somme+=x; carres+=x*x; pic=Math.max(pic,Math.abs(x));
    if (i) derivee+=(x-canal[i-1])**2;
  }
  const rms=Math.sqrt(carres/canal.length);
  for(const x of canal) if(Math.abs(x)>4*rms) fortes++;
  return { moyenne:somme/canal.length, rms, pic, fortes, derivee:Math.sqrt(derivee/canal.length) };
}
function verifier(son,taux,force) {
  const { gauche:g, droite:d }=son;
  assert.ok(g instanceof Float32Array && d instanceof Float32Array);
  assert.equal(g.length,6*taux); assert.equal(d.length,6*taux);
  assert.notEqual(g.buffer,d.buffer);
  const stats=[];
  for(const canal of [g,d]) {
    const m=mesurer(canal); stats.push(m);
    assert.ok(m.pic<.9 && m.pic<=.850001*force+1e-8,'crête et force bornées');
    assert.ok(Math.abs(m.moyenne)<1e-7,'pas de composante continue');
    assert.equal(canal[0],canal.at(-1),'raccord exact');
    if(force) {
      assert.ok(m.rms>.005*force,'signal présent');
      assert.ok(m.pic>4*m.rms && m.fortes>0,'impacts secs sur le lit granulaire');
      const pente=(canal[1]-canal[0])-(canal.at(-1)-canal.at(-2));
      assert.ok(Math.abs(pente)<3*m.derivee,'pas de rupture de pente importante');
      const bloc=Math.floor(taux/10);
      for(let i=0;i+bloc<=canal.length;i+=bloc) {
        let e=0; for(let j=i;j<i+bloc;j++) e+=canal[j]**2;
        assert.ok(Math.sqrt(e/bloc)>.002*force,'pas de trou de roulement');
      }
    } else assert.equal(m.pic,0,'silence intégral');
  }
  if(force) {
    let croise=0; for(let i=0;i<g.length;i++) croise+=g[i]*d[i];
    const corr=croise/(g.length*stats[0].rms*stats[1].rms);
    assert.ok(corr>.05 && corr<.95,'stéréo corrélée mais non dupliquée');
  }
  return stats[0];
}

test('son-gravier : registre autonome et budget de source',()=>{
  const { contexte, creer }=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['son-gravier','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|AudioContext)\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(),48000,1);
});
test('son-gravier : six secondes, amplitude, boucle, densité et stéréo',()=>{
  const { creer }=charger();
  for(const taux of [8000,22050,44100,48000,96000,192000]) {
    for(const variante of [0,.5,1]) verifier(creer({ taux, graine:159, variante, force:1 }),taux,1);
  }
  for(const graine of graines) verifier(creer({taux:22050,graine,variante:.7,force:1}),22050,1);
});
test('son-gravier : intensité linéaire et silence',()=>{
  const { creer }=charger(), o={taux:22050,graine:37,variante:.8};
  const plein=creer({...o,force:1});
  for(const force of [0,.1,.25,.5,.75,1]) {
    const son=creer({...o,force}); verifier(son,o.taux,force);
    for(const k of ['gauche','droite']) for(let i=0;i<son[k].length;i++) {
      assert.ok(Math.abs(son[k][i]-plein[k][i]*force)<1e-7,'gain proportionnel');
    }
  }
});
test('son-gravier : la vitesse augmente énergie et contenu aigu relatif',()=>{
  const { creer }=charger();
  for(const graine of graines) {
    const lent=mesurer(creer({graine,variante:0}).gauche);
    const vite=mesurer(creer({graine,variante:1}).gauche);
    assert.ok(vite.rms>1.5*lent.rms);
    assert.ok(vite.derivee/vite.rms>1.25*lent.derivee/lent.rms);
  }
});
test('son-gravier : déterminisme, graines et mémoire indépendante',()=>{
  const a=charger(), b=charger(), signatures=new Set();
  for(const graine of graines) {
    const o=Object.freeze({graine,taux:8000,force:.6,variante:.7});
    const premier=a.creer(o), signature=empreinte(premier); signatures.add(signature);
    a.creer({graine:999,variante:.2,taux:8000});
    const suivant=a.creer(o);
    assert.equal(empreinte(suivant),signature);
    assert.equal(empreinte(b.creer(o)),signature);
    premier.gauche[0]=42; premier.droite[0]=42;
    assert.equal(empreinte(suivant),signature);
    assert.equal(empreinte(a.creer(o)),signature);
  }
  assert.equal(signatures.size,graines.length);
});
test('son-gravier : options hors domaine et valeurs par défaut',()=>{
  const { creer }=charger(), o={taux:8000};
  const defaut=empreinte(creer());
  for(const v of [null,false,0,'gravier',{}, {taux:NaN,force:NaN,variante:Infinity,graine:{}}]) {
    assert.equal(empreinte(creer(v)),defaut);
  }
  assert.equal(empreinte(creer({...o,force:-2})),empreinte(creer({...o,force:0})));
  assert.equal(empreinte(creer({...o,force:2})),empreinte(creer({...o,force:1})));
  assert.equal(empreinte(creer({...o,variante:-1})),empreinte(creer({...o,variante:0})));
  assert.equal(empreinte(creer({...o,variante:9})),empreinte(creer({...o,variante:1})));
  assert.equal(creer({taux:1,force:0}).gauche.length,48000);
  assert.equal(creer({taux:1e9,force:0}).gauche.length,1152000);
});
test('son-gravier : budget CPU inférieur à 60 ms par seconde de son',t=>{
  const { creer }=charger();
  for(const taux of [48000,96000,192000]) {
    const o={taux,graine:159,variante:1,force:1};
    creer(o);
    const temps=[];
    for(let i=0;i<3;i++) { const debut=performance.now(); creer(o); temps.push((performance.now()-debut)/6); }
    const mediane=temps.sort((a,b)=>a-b)[1];
    t.diagnostic(taux+' Hz : '+mediane.toFixed(2)+' ms/s (médiane)');
    assert.ok(mediane<60,'budget de synthèse dépassé à '+taux+' Hz');
  }
});
