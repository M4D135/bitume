import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/cursor-custom.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/cursor-custom.js' });
const modes = ['rond', 'main', 'saisie'];
const N = 96;
const proche = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) <= e, a + ' ≈ ' + b);
const empreinte = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), document: undefined,
    require: interdit('require'), setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, C: contexte.BITUME.poste['cursor-custom'] };
}
function verifier(o) {
  assert.equal(o.contour.length, 2*N);
  assert.equal(o.sommets.length, 4*N);
  assert.equal(o.indices.length, 6*N);
  for (const v of [o.contour, o.sommets, o.profil, o.depart, o.couleur]) {
    assert.ok(v.every(Number.isFinite), 'aucun NaN ni infini');
  }
  assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y));
  assert.ok(o.epaisseur >= 1.15 - 1e-10 && o.epaisseur <= 2 + 1e-10);
  assert.equal(o.opacite, 1);
  proche(o.profil[0]+o.profil[1]+o.profil[2], 1, 1e-12);
  assert.ok(o.profil.every(v => v >= 0 && v <= 1));
  assert.ok(o.couleur.every(v => v >= 0 && v <= 1));
  assert.ok(o.couleur[0] > o.couleur[1] && o.couleur[1] > o.couleur[2]);
  assert.ok(o.sommets.every(v => Math.abs(v) <= 10));
  const v = o.sommets, ix = o.indices;
  for (let i = 0; i < ix.length; i += 3) {
    assert.ok(ix[i] < 2*N && ix[i+1] < 2*N && ix[i+2] < 2*N);
    const a=2*ix[i], b=2*ix[i+1], c=2*ix[i+2];
    assert.ok((v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a]) >= -1e-10);
  }
}
function cotes(o) {
  let x0=Infinity, x1=-Infinity, y0=Infinity, y1=-Infinity;
  for (let i=0; i<o.sommets.length; i+=2) {
    x0=Math.min(x0,o.sommets[i]); x1=Math.max(x1,o.sommets[i]);
    y0=Math.min(y0,o.sommets[i+1]); y1=Math.max(y1,o.sommets[i+1]);
  }
  return [x1-x0,y1-y0];
}
function sansCroisement(p) {
  const croix = (a,b,c) => (p[2*b]-p[2*a])*(p[2*c+1]-p[2*a+1])-(p[2*b+1]-p[2*a+1])*(p[2*c]-p[2*a]);
  for (let i=0;i<N;i++) for (let j=i+2;j<N;j++) {
    const a=(i+1)%N,b=(j+1)%N;
    if (i===b) continue;
    assert.ok(!(croix(i,a,j)*croix(i,a,b)<-1e-10 && croix(j,b,i)*croix(j,b,a)<-1e-10), 'contour sans intersection propre');
  }
}

test('curseur : registre isolé, code autonome, choix contextuel', () => {
  const { contexte, C } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['cursor-custom','temoin']);
  assert.equal(C.modePour(false,false),'rond');
  assert.equal(C.modePour(true,false),'main');
  assert.equal(C.modePour(false,true),'saisie');
  assert.equal(C.modePour(true,true),'saisie');
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});

test('curseur : anneau 12 px, contour 2 px, main et I distincts', () => {
  const { C } = charger(), o = C.creer();
  verifier(o);
  const [w,h] = cotes(o);
  proche(w,12,.003); proche(h,12,.003); proche(o.epaisseur,2);
  for (let i=0;i<N;i++) {
    proche(Math.hypot(o.contour[2*i],o.contour[2*i+1]),5,1e-6);
    proche(Math.hypot(o.sommets[4*i],o.sommets[4*i+1]),6,.003);
    proche(Math.hypot(o.sommets[4*i+2],o.sommets[4*i+3]),4,.003);
  }
  const signatures = new Set();
  for (const m of modes) {
    C.evaluer(o,0,0,m,m,0); verifier(o);
    signatures.add(empreinte(o.contour)); sansCroisement(o.contour);
  }
  assert.equal(signatures.size,3);
  const [wi,hi]=cotes(o); assert.ok(wi>8 && wi<11 && hi>14 && hi<16);
});

test('curseur : suivi instantané, endpoints exacts et easing monotone', () => {
  const { C } = charger(), o=C.creer(), ref=C.creer();
  assert.equal(C.duree,180); proche(C.progression(90),.5);
  let p=0;
  for(let t=0;t<=180;t++){const q=C.progression(t);assert.ok(q>=p);p=q;}
  for(const a of modes) for(const b of modes) {
    C.evaluer(ref,0,0,a,a,0); C.evaluer(o,12.25,-3.75,a,b,0);
    assert.deepEqual(o.contour,ref.contour); assert.equal(o.x,12.25); assert.equal(o.y,-3.75);
    for(let t=0;t<=180;t+=5) { C.evaluer(o,t,-t,a,b,t); verifier(o); sansCroisement(o.contour); }
    C.evaluer(ref,0,0,b,b,0); C.evaluer(o,1,2,a,b,180);
    assert.deepEqual(o.contour,ref.contour); assert.deepEqual(o.sommets,ref.sommets);
    assert.deepEqual(o.indices,ref.indices); assert.equal(o.x,1); assert.equal(o.y,2);
  }
});

test('curseur : retargeting sans saut, combinaisons de profils valides', () => {
  const { C }=charger(), o=C.creer();
  C.evaluer(o,9,10,'rond','main',77);
  const avant=empreinte(o.contour), ep=o.epaisseur;
  const depart=C.capturer(o);
  assert.equal(depart,o.depart);
  C.evaluer(o,9,10,depart,'saisie',0);
  assert.equal(empreinte(o.contour),avant); proche(o.epaisseur,ep);
  for (let a=0;a<=40;a++) for (let b=0;b<=40-a;b++) {
    C.evaluer(o,0,0,[a/40,b/40,(40-a-b)/40],'rond',0);
    verifier(o); sansCroisement(o.contour);
  }
});

test('curseur : invalides, valeurs hors domaine et choix par défaut', () => {
  const { C }=charger(), o=C.creer();
  for(const v of [NaN,Infinity,-Infinity,undefined,null,'x',{},-1]) {
    C.evaluer(o,v,v,[v,v,v],v,v); verifier(o);
  }
  const base=C.creer(); C.evaluer(o,NaN,Infinity,NaN,{},NaN);
  assert.equal(empreinte(o),empreinte(base));
  C.evaluer(o,0,0,[2,-1,Infinity],'I',1e9); assert.equal(o.profil[2],1);
});

test('curseur : aucune allocation explicite dans la boucle et tampons stables', () => {
  const { C, contexte }=charger(), o=C.creer(), autre=C.creer();
  const refs=[o.contour,o.sommets,o.indices,o.profil,o.depart,o.couleur];
  const attendu=empreinte(autre);
  // Interdit toute nouvelle construction de tableau typé durant l'animation.
  vm.runInContext("for (const n of ['Float32Array','Float64Array','Uint16Array','Array']) globalThis[n]=function(){throw Error('allocation '+n)}",contexte);
  for(let i=0;i<2000;i++) {
    assert.equal(C.evaluer(o,i,-i,i%3,(i+1)%3,i%181),o);
    assert.equal(C.capturer(o),refs[4]);
    assert.ok([o.contour,o.sommets,o.indices,o.profil,o.depart,o.couleur].every((v,k)=>v===refs[k]));
  }
  assert.equal(empreinte(autre),attendu);
  for (const fn of [C.evaluer,C.capturer,C.progression,C.modePour]) assert.doesNotMatch(fn.toString(),/\bnew\b|=>|\.map\(|\.slice\(|\.push\(/);
});

test('curseur : déterminisme entre VM, sans dépendance au calendrier ni aux saisons', () => {
  const a=charger().C,b=charger().C, x=a.creer(),y=b.creer();
  for(const saison of ['printemps','ete','automne','hiver']) {
    for(const m of modes) {
      a.evaluer(x,13.2,45.1,'main',m,82,saison);
      a.evaluer(x,-10,11,'rond','saisie',111);
      a.evaluer(x,13.2,45.1,'main',m,82,saison);
      b.evaluer(y,13.2,45.1,'main',m,82);
      assert.equal(empreinte(x),empreinte(y));
    }
  }
});
