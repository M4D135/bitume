import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-tonnerre-loin.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-tonnerre-loin.js' });
const nom = 'son-tonnerre-loin';
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit, performance: { now: interdit }, fetch: interdit, require: interdit,
    Image: interdit, XMLHttpRequest: interdit, WebSocket: interdit, setTimeout: interdit
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom,'temoin']);
  return contexte.BITUME.poste[nom].creer;
}
function verifier(son, taux, force) {
  assert.deepEqual(Object.keys(son).sort(), ['droite','gauche']);
  let crete=0;
  for(const x of [son.gauche,son.droite]) {
    assert.equal(Object.prototype.toString.call(x), '[object Float32Array]');
    assert.equal(x.length,10*taux);
    assert.ok(x[0]===0 && x[x.length-1]===0);
    let somme=0, energie=0, debut=0, fin=0, delta=0;
    for(let i=0;i<x.length;i++) {
      const a=x[i];
      assert.ok(Number.isFinite(a));
      crete=Math.max(crete,Math.abs(a)); somme+=a; energie+=a*a;
      if(i<taux*.05) debut+=a*a;
      if(i>=x.length-taux*.05) fin+=a*a;
      if(i) delta+=(a-x[i-1])**2;
    }
    assert.ok(Math.abs(somme/x.length)<1e-7,'pas de continu');
    if(force>0) {
      assert.ok(energie/x.length>1e-5*force*force,'signal non muet');
      assert.ok(debut<energie*.0001 && fin<energie*.0001,'bords doux');
      if(taux>=8000) assert.ok(delta/energie<.15,'grondement, non claquement');
    }
  }
  assert.ok(Math.abs(crete-.82*force)<1e-6 && crete<.9);
  assert.notEqual(son.gauche.buffer,son.droite.buffer);
}
test('module autonome, taille et options par défaut', () => {
  const creer=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random\b/);
  const son=creer(); verifier(son,48000,.7);
  assert.equal(empreinte(son),empreinte(creer({taux:NaN,graine:Infinity,force:NaN,variante:99})));
});
test('durée, crête, continuité et absence de NaN pour trois variantes et plusieurs taux', () => {
  const creer=charger();
  for(const taux of [8000,44100,48000,96000]) for(const variante of [0,1,2]) {
    verifier(creer({taux,variante,graine:'orage',force:1}),taux,1);
  }
  verifier(creer({taux:8000,force:-1}),8000,0);
  verifier(creer({taux:8000,force:2}),8000,1);
});
test('trois roulements distincts, plusieurs bosses sans attaque sèche', () => {
  const creer=charger(), hashes=new Set();
  for(const variante of [0,1,2]) {
    const son=creer({taux:8000,variante,graine:20,force:1});
    hashes.add(empreinte(son));
    const x=son.gauche, y=son.droite, rms=[];
    let xy=0, xx=0, yy=0;
    for(let j=0;j<20;j++) {
      let e=0;
      for(let i=j*4000;i<(j+1)*4000;i++){e+=x[i]**2;xx+=x[i]**2;yy+=y[i]**2;xy+=x[i]*y[i];}
      rms.push(Math.sqrt(e/4000));
    }
    const max=Math.max(...rms);
    const pics=rms.filter((a,i)=>i>0&&i<19&&a>rms[i-1]&&a>rms[i+1]&&a>.16*max);
    assert.ok(pics.length>=3,'plusieurs bosses');
    assert.ok(rms[0]<max*.2 && rms[19]<max*.02);
    const correlation=xy/Math.sqrt(xx*yy);
    assert.ok(correlation>.65 && correlation<.99,'stéréo diffuse et centre cohérent');
  }
  assert.equal(hashes.size,3);
});
test('graine, force et déterminisme entre VM, sans partage de mémoire', () => {
  const creer=charger(), autre=charger();
  const o=Object.freeze({taux:8000,graine:'orage',force:1,variante:2});
  const a=creer(o), hash=empreinte(a);
  assert.notEqual(hash,empreinte(creer({...o,graine:0})));
  assert.equal(hash,empreinte(autre(o)));
  const b=creer({...o,force:.5}); verifier(b,8000,.5);
  for(let i=0;i<a.gauche.length;i++) assert.ok(Math.abs(a.gauche[i]*.5-b.gauche[i])<1e-7);
  a.gauche.fill(0); assert.equal(hash,empreinte(creer(o)));
});
test('budget de calcul : moins de 60 ms par seconde de son', () => {
  const creer=charger();
  creer({taux:8000});
  for(const taux of [44100,48000,96000,192000]) {
    const t=performance.now(); creer({taux,force:1,variante:2});
    const ms=(performance.now()-t)/10;
    assert.ok(ms<60,`${taux} Hz : ${ms.toFixed(2)} ms/s`);
  }
});
