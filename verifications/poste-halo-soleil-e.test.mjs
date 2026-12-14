import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halo-soleil-e.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/halo-soleil-e.js' });
const rad = x => x*Math.PI/180;
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 2000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, ...contexte.BITUME.poste['halo-soleil-e'] };
}
const { profil, scintille } = charger();
function rgb(c) {
  assert.ok(Array.isArray(c) && c.length === 3 && Object.isFrozen(c));
  for(const v of c) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
  assert.ok(c[0] >= c[1] && c[1] >= c[2], 'halo chaud');
  return c;
}

test('halo : enveloppe autonome, registre isolé, taille', () => {
  const { contexte } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['halo-soleil-e','temoin']);
  assert.equal(typeof profil, 'function');
  assert.equal(typeof scintille, 'function');
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|Math\s*\.\s*random|\bimport\s*\(/);
});

test('halo : canaux finis et bornés, symétrie, domaine extrême', () => {
  for(let h=-.08;h<=.8;h+=.0073) for(let a=0;a<.48;a+=.0017) {
    const c=rgb(profil(a,h));
    assert.equal(c,profil(-a,h));
  }
  for(const v of [NaN,Infinity,-Infinity,undefined,null,'0',{},[]]) {
    assert.deepEqual(Array.from(rgb(profil(v,.1))),[0,0,0]);
    assert.deepEqual(Array.from(rgb(profil(.01,v))),[0,0,0]);
    assert.equal(scintille(v),.95);
  }
  for(const v of [Number.MAX_VALUE,-Number.MAX_VALUE,Number.MIN_VALUE,1e16,-1e16]) {
    rgb(profil(v,.1)); rgb(profil(.01,v));
    assert.ok(scintille(v)>=.89 && scintille(v)<=1);
  }
});

test('halo : disque quasi blanc, or du sous-bois, diffusion et extinction', () => {
  const h=rad(6), centre=profil(0,h), bord=profil(rad(1.5),h);
  assert.ok(centre[0]>.97 && centre[1]>.9 && centre[2]>.82);
  assert.ok(bord[0]>.1 && bord[0]<.25 && bord[1]/bord[0]>.42 && bord[1]/bord[0]<.72);
  assert.ok(bord[2]/bord[0]<.3);
  assert.ok(profil(rad(6),h)[0]>.015 && profil(rad(6),h)[0]<.07);
  assert.ok(profil(rad(15),h)[0]<.006);
  assert.deepEqual(Array.from(profil(rad(24),h)),[0,0,0]);
  assert.deepEqual(Array.from(profil(0,rad(-4))),[0,0,0]);
  for(const haut of [rad(-2),0,rad(6),rad(25),rad(65)]) {
    let avant=profil(0,haut);
    for(let i=1;i<=8000;i++) {
      const c=profil(i*.0000575,haut);
      for(let k=0;k<3;k++) assert.ok(c[k]<=avant[k]+1e-12 && avant[k]-c[k]<.037);
      avant=c;
    }
  }
  assert.ok(profil(rad(1.5),rad(30))[2]/profil(rad(1.5),rad(30))[0]>bord[2]/bord[0]);
});

test('halo : transitions de table sans saut supérieur à 4 % linéaires', () => {
  // Balayage à pas inférieur aux cases, y compris les raccords du pas angulaire.
  for(const a of [0,.0034,.0094,.015625,.045,.140625,.20,.40625]) {
    let avant=profil(a,-.08);
    for(let j=1;j<=4800;j++) {
      const c=profil(a,-.08+j*.00016);
      for(let k=0;k<3;k++) assert.ok(Math.abs(c[k]-avant[k])<.04);
      avant=c;
    }
  }
});

test('halo : scintillement lent, borné, non constant, raccords C1', () => {
  let min=1,max=0,avant=scintille(-60);
  for(let i=1;i<=24000;i++) {
    const v=scintille(-60+i*.01);
    assert.ok(Number.isFinite(v)&&v>=.89&&v<=1);
    assert.ok(Math.abs(v-avant)<.00025,'variation inférieure à 2,5 % par seconde');
    min=Math.min(min,v);max=Math.max(max,v);avant=v;
  }
  assert.ok(max-min>.09);
  for(const t of [(0-.21)*13,(.5-.21)*13,(1-.21)*13,(0-.63)*23,(.5-.63)*23]) {
    const dt=1e-4, a=scintille(t-dt),b=scintille(t),c=scintille(t+dt);
    assert.ok(Math.abs((c-b)/dt-(b-a)/dt)<1e-5);
  }
});

test('halo : déterminisme inter-VM, résultat immuable et sans allocation par appel', () => {
  const autre=charger();
  const a=profil(.01,.12), b=profil(.15,.12);
  assert.notEqual(a,b);
  const signature=empreinte(a);
  assert.throws(()=>{a[0]=42;},TypeError);
  for(let i=0;i<2000;i++) {
    const angle=i*.00023,haut=-.04+i*.00035;
    const c=profil(angle,haut);
    assert.equal(c,profil(angle,haut),'même entrée : même triplet précalculé');
    assert.equal(empreinte(c),empreinte(autre.profil(angle,haut)));
    assert.equal(scintille(i*.11),autre.scintille(i*.11));
  }
  assert.equal(a,profil(.01,.12));
  assert.equal(empreinte(a),signature);
});
