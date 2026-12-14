import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/brume-sousbois-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/brume-sousbois-d.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), document: undefined,
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 2000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['brume-sousbois-d','temoin']);
  return contexte.BITUME.poste['brume-sousbois-d'];
}
const { densite, couleur } = charger();
const rgb = v => { assert.equal(v.length,3); for(const c of v) assert.ok(Number.isFinite(c) && c>=0 && c<=1); };

test('brume : autonomie, enveloppe et taille', () => {
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  assert.equal(typeof densite,'function'); assert.equal(typeof couleur,'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require|import|export)\b|\bMath\s*\.\s*random/);
});

test('brume : densité bornée, cotes verticales et cas non finis', () => {
  let bas=0, haut=0, max=0, min=Infinity, n=0;
  for(let x=-42;x<=42;x+=3) for(let z=-40;z<=40;z+=4) {
    for(const t of [-30,0,45]) {
      const d = densite(x,.35,z,t);
      assert.ok(Number.isFinite(d) && d>=0 && d<=.172);
      min=Math.min(min,d); max=Math.max(max,d); bas+=d; haut+=densite(x,1.8,z,t); n++;
      for(const y of [-.01,0,3.2,4,50]) assert.equal(densite(x,y,z,t),0);
      for(const y of [.01,.1,.7,1.1,1.5,2,2.5,3.19]) {
        const a=densite(x,y,z,t); assert.ok(Number.isFinite(a) && a>=0 && a<=.172);
      }
    }
  }
  assert.ok(max-min>.055, 'nappes différenciées');
  assert.ok(bas/n>.006 && haut < bas*.23, 'brume concentrée sous les troncs');
  for(const v of [NaN,Infinity,-Infinity,undefined,null,'2']) {
    assert.equal(densite(v,.4,0,0),0); assert.equal(densite(0,v,0,0),0); assert.equal(densite(0,.4,v,0),0);
    if(v!==undefined) assert.equal(densite(0,.4,0,v),0);
  }
  assert.equal(densite(1e100,.4,0,0),0);
  assert.equal(densite(0,.4,0),densite(0,.4,0,0));
});

test('brume : glissement lent, sans saut spatial ni temporel', () => {
  let difference=0;
  for(let x=-24;x<=24;x+=2) for(let z=-23;z<=23;z+=3) for(const y of [.12,.4,.8,1.4]) {
    const d = densite(x,y,z,0), t = 14;
    assert.ok(Math.abs(d-densite(x+t*(.12+.015*y),y,z+t*.047,t))<1e-12,'transport par advection');
    difference += Math.abs(d-densite(x,y,z,t));
    for(const a of [densite(x+.001,y,z,0),densite(x,y+.001,z,0),densite(x,y,z+.001,0),densite(x,y,z,.01)]) {
      assert.ok(Math.abs(d-a)<.001,'continuité locale');
    }
  }
  assert.ok(difference>1,'mouvement mesurable');
});

test('brume : lumière dorée, profondeur, nuit et entrées dégradées', () => {
  const proche=couleur(0,.18), loin=couleur(80,.18), nuit=couleur(80,-.5), midi=couleur(80,1);
  assert.ok(loin[0]>proche[0] && loin[1]>proche[1]);
  assert.ok(loin[0]>loin[1] && loin[1]>loin[2]);
  assert.ok(loin[0]-loin[2]>midi[0]-midi[2]);
  assert.ok(nuit[0]<proche[0]*.2 && nuit[2]>nuit[0]);
  for(const d of [-100,0,1,25,100,150,1e8,NaN,Infinity,undefined]) {
    for(const s of [-1,-.15,0,.2,.6,1,NaN,Infinity,undefined,null,{},[0,0,0],[.7,.2,.4],{x:.7,y:.2,z:.4}]) rgb(couleur(d,s));
  }
  assert.deepEqual(couleur(20,[.7,.2,.4]),couleur(20,{x:.7,y:.2,z:.4}));
  assert.deepEqual(couleur(20,[.7,.2,.4]),couleur(20,new Float32Array([.7,.2,.4])));
  assert.deepEqual(couleur(20,[.7,.2,.4]),couleur(20,[7,2,4]));
  assert.deepEqual(couleur(-10,.2),couleur(0,.2));
  assert.deepEqual(couleur(200,.2),couleur(150,.2));
});

test('brume : palette sans allocation par appel, tampon facultatif continu', () => {
  const sortie = new Float64Array(3), suivant = new Float64Array(3);
  for(let d=0;d<=150;d+=2.5) for(let s=-.2;s<=1;s+=.015) {
    const c=couleur(d,s); assert.equal(c,couleur(d,s)); assert.ok(Object.isFrozen(c));
    assert.equal(couleur(d,s,sortie),sortie); rgb(sortie);
    couleur(d+.0001,s+.00001,suivant);
    for(let i=0;i<3;i++) {
      assert.ok(Math.abs(sortie[i]-c[i])<.021,'erreur de quantification bornée');
      assert.ok(Math.abs(sortie[i]-suivant[i])<.0001,'teinte analytique continue');
    }
  }
  assert.throws(()=>{couleur(20,.2)[0]=9;},TypeError);
});

test('brume : déterminisme entre VM, sans état mutable ni dépendance aux appels', () => {
  const soleil=Object.freeze([.7,.23,.4]);
  const echantillon = p => { const a=[]; for(let i=0;i<100;i++) {
    a.push(p.densite(i-50,(i%13)*.15,i*.7-27,i*.9),p.couleur(i,soleil));
  } return empreinte(a); };
  const a=charger(), b=charger(), avant=echantillon(a);
  a.densite(-999,.34,1,272); a.couleur(999,-.9);
  assert.equal(echantillon(a),avant); assert.equal(echantillon(b),avant);
  assert.deepEqual(soleil,[.7,.23,.4]);
});
