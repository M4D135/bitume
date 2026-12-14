import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/vent-champ.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/vent-champ.js' });
const TAU = 2 * Math.PI;
const champs = ['vx', 'vz', 'force'];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['temoin', 'vent-champ']);
  return contexte.BITUME.poste['vent-champ'];
}
function proche(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a-b) <= tol, `${a} != ${b} (tolérance ${tol})`);
}
function egal(a, b, tol) {
  for (const k of champs) proche(a[k], b[k], tol);
}
function verifier(s) {
  assert.deepEqual(Object.keys(s).sort(), ['force', 'vx', 'vz']);
  for (const k of champs) assert.ok(Number.isFinite(s[k]), k + ' non fini');
  assert.ok(s.force >= 0 && s.force <= 1, 'force normalisée');
}

test('vent-champ : module autonome, budget et calme', () => {
  const { champ, creer } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
  for (const options of [undefined, null, {}, false, { vitesse: -4 }, { vitesse: NaN }, { vitesse: Infinity }]) {
    const s = champ(12, -40, 100, options);
    verifier(s); egal(s, { vx: 0, vz: 0, force: 0 });
    egal(creer(options).champ(12, -40, 100), s);
  }
  for (const d of [0, Math.PI/2, Math.PI, -Math.PI/2, 4*TAU+.7]) {
    const o = { vitesse: 12, direction: d, rafales: 0 };
    egal(champ(-8, 92, 123, o), { vx: 12*Math.cos(d), vz: 12*Math.sin(d), force: 12/32 });
  }
});

test('vent-champ : bornes et entrées dégradées, même très loin', () => {
  const { champ, creer } = charger();
  for (const vitesse of [0, .05, .1, .2, .5, 1, 10, 40, 100, Number.MAX_VALUE]) {
    for (const direction of [0, .37, -2, Infinity, NaN]) {
      const o = { vitesse, direction, rafales: 1, graine: -17 };
      const rapide = creer(o);
      for (const [x,z,t] of [[0,0,0], [1e6,-1e6,-500], [NaN,Infinity,-Infinity], [Number.MAX_VALUE,-Number.MAX_VALUE,Number.MAX_VALUE]]) {
        const a = champ(x,z,t,o), b = rapide.champ(x,z,t);
        verifier(a); verifier(b);
        egal(a,b);
        const d = Number.isFinite(direction) ? direction : 0;
        const v = Math.min(vitesse, Number.MAX_VALUE/4);
        const u = a.vx*Math.cos(d)+a.vz*Math.sin(d);
        if (v > 0) assert.ok(u/v >= .34 && u/v <= 1.66, 'rafale longitudinale bornée');
      }
    }
  }
});

test('vent-champ : moyenne sur 600 s à toute origine temporelle et spatiale', () => {
  const { creer } = charger();
  const N = 2048;
  for (const vitesse of [.2, 2, 12, 35]) for (const [x,z,t0,d,graine] of [[0,0,0,0,0], [57,-129,157.25,.83,'forêt'], [-201,333,-287.61,-2.1,47]]) {
    const { champ } = creer({ vitesse, direction: d, rafales: 1, graine });
    let vx = 0, vz = 0, force = 0;
    for (let i=0;i<N;i++) {
      const s = champ(x,z,t0+(i+.5)*600/N);
      vx+=s.vx; vz+=s.vz; force+=s.force;
    }
    proche(vx/N,vitesse*Math.cos(d),1e-10);
    proche(vz/N,vitesse*Math.sin(d),1e-10);
    proche(force/N,vitesse/(vitesse+20),1e-12);
  }
});

test('vent-champ : transport exact, transversalité et turbulence', () => {
  const { champ } = charger();
  for (const vitesse of [.2,.5,10,30]) for (const direction of [0,.8,-2.1]) {
    const o = { vitesse, direction, rafales: 1, graine: 'averse' };
    for (const dt of [-631.7,-.02,0,1.3,25.9,601]) {
      const s = champ(22,-37,17,o);
      egal(s,champ(22+dt*vitesse*Math.cos(direction),-37+dt*vitesse*Math.sin(direction),17+dt,o),1e-9);
    }
  }
  const o = { vitesse: 12, direction: 0, rafales: 1, graine: 47 };
  const valeurs = Array.from({length: 120}, (_,i) => champ(i*2, i*.7, i*.2, o));
  const v = valeurs.map(s => s.vx), w = valeurs.map(s => s.vz);
  assert.ok(Math.max(...v)-Math.min(...v)>2, 'rafales visibles');
  assert.ok(Math.max(...w)-Math.min(...w)>1, 'turbulence latérale');
  const s = champ(10,20,30,o), calme = champ(10,20,30,{...o,rafales:0});
  const demi = champ(10,20,30,{...o,rafales:.5});
  for (const k of champs) proche(demi[k],(s[k]+calme[k])/2);
});

test('vent-champ : raccord C1 temporel et spatial, sans saut', () => {
  const { champ } = charger();
  const o = { vitesse: 12, direction: .6, rafales: 1, graine: 31 };
  const h = 1e-5;
  for (const [x,z,t] of [[0,0,0], [12,-13,600], [-700,125,-600], [1e4,-1e4,12.5]]) {
    egal(champ(x,z,t,o),champ(x,z,t+600,o));
    const p = [x,z,t], c = champ(...p,o);
    for (let axe=0;axe<3;axe++) {
      const a = p.slice(), b = p.slice(); a[axe]-=h;b[axe]+=h;
      const gauche = champ(...a,o), droite = champ(...b,o);
      for (const k of champs) {
        proche((c[k]-gauche[k])/h,(droite[k]-c[k])/h,3e-3);
        assert.ok(Math.abs(droite[k]-gauche[k])<.01);
      }
    }
  }
});

test('vent-champ : déterminisme, options intactes et tampon de rendu réutilisé', () => {
  const a = charger(), b = charger();
  const graines = [0,1,-17,0xffffffff,'forêt',''];
  const variantes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ vitesse: 13, direction: .83, rafales: .8, graine });
    const attendu = a.champ(13,-6,5,o);
    a.champ(-18,50,21,{ ...o,graine:99 });
    egal(attendu,a.champ(13,-6,5,o),0);
    egal(attendu,b.champ(13,-6,5,o),0);
    variantes.add(JSON.stringify(attendu));
    const rapide = a.creer(o), tampon = rapide.champ(13,-6,5);
    egal(attendu,tampon,0);
    assert.equal(rapide.champ(18,9,25),tampon,'pas d’allocation de résultat après creer');
    const distinct = { vx: 0, vz: 0, force: 0 };
    assert.equal(rapide.champ(13,-6,5,distinct),distinct);
    assert.equal(a.champ(13,-6,5,o,distinct),distinct);
    rapide.champ(0,0,0);
    egal(distinct,attendu,0);
    assert.notEqual(a.champ(13,-6,5,o),attendu,'champ pur : résultat indépendant');
    assert.notEqual(b.creer(o).champ(13,-6,5),tampon);
  }
  assert.equal(variantes.size,graines.length);
});
