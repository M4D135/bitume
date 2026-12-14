import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/feuilles-vol-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/feuilles-vol-b.js' });
const graines = [0, 1, 434, -17, 0xffffffff, 'automne', ''];
const tableaux = ['position', 'vitesse', 'angles', 'couleur', 'taille', 'contour', 'mode', 'attente', 'parametres'];
const empreinte = e => {
  const h = createHash('sha256');
  h.update(String(e.temps));
  for (const nom of tableaux) h.update(Buffer.from(e[nom].buffer, e[nom].byteOffset, e[nom].byteLength));
  return h.digest('hex');
};
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { api: contexte.BITUME.poste['feuilles-vol-b'], contexte };
}
function verifier(e) {
  assert.equal(e.sommetsParFeuille, 24);
  for (const [nom, dim] of [['position',3], ['vitesse',3], ['angles',3], ['couleur',3],
    ['taille',1], ['contour',72], ['mode',1], ['attente',1], ['parametres',9]]) {
    const a = e[nom];
    assert.equal(Object.prototype.toString.call(a), nom === 'mode' ? '[object Uint8Array]' : '[object Float32Array]');
    assert.equal(a.length, dim * e.n);
    assert.ok(a.every(Number.isFinite), nom + ' : fini');
  }
  for (let i=0; i<e.n; i++) {
    const j=i*3, b=i*72, [x,y,z]=e.position.subarray(j,j+3), [rx,ry,rz]=e.angles.subarray(j,j+3);
    assert.ok(Math.abs(x)<=18.00001 && Math.abs(z)<=7.00001 && y>=0 && y<7, 'cotes du domaine');
    assert.ok(Math.max(Math.abs(rx),Math.abs(ry),Math.abs(rz)) <= Math.PI+1e-6, 'angles bornes');
    assert.ok(e.taille[i]>=.04299 && e.taille[i]<=.13001, 'taille naturelle');
    assert.ok(e.mode[i]<=2 && e.attente[i]>=0 && e.attente[i]<=2, 'etat valide');
    assert.ok(e.couleur.subarray(j,j+3).every(c=>c>=0 && c<=1), 'RGB lineaire');
    // Reconstitue les rotations independamment de contact() : aucun sommet sous le sol.
    let min=Infinity, xmin=Infinity, xmax=-Infinity, aire=0;
    for (let k=0;k<24;k++) {
      const p=b+3*k, q=b+3*((k+1)%24), a=e.contour[p], v=e.contour[p+1], c=e.contour[p+2];
      const Y=v*Math.cos(rx)-c*Math.sin(rx), Z=v*Math.sin(rx)+c*Math.cos(rx);
      const X=a*Math.cos(ry)+Z*Math.sin(ry);
      min=Math.min(min,y+X*Math.sin(rz)+Y*Math.cos(rz));
      xmin=Math.min(xmin,a); xmax=Math.max(xmax,a);
      aire+=a*e.contour[q+2]-c*e.contour[q];
    }
    assert.ok(min>=.00199, 'pas de penetration du contour');
    if(e.mode[i]!==0) assert.ok(min<.035, 'contact au sol');
    assert.ok(xmax-xmin>=.75*e.taille[i] && xmax-xmin<=1.17*e.taille[i]);
    assert.ok(aire>1e-5, 'contour oriente, non degenere');
  }
}
const compter = (e, mode) => e.mode.reduce((s,m)=>s+(m===mode),0);
const simuler = (api,e,n,vent) => { for(let k=0;k<n;k++) assert.equal(api.avancer(e,1/60,vent),e); };

test('feuilles : module autonome, registre limite, taille de source',()=>{
  const {api,contexte}=charger();
  assert.equal(typeof api.creer,'function'); assert.equal(typeof api.avancer,'function');
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['feuilles-vol-b','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
test('feuilles : cotes, palette automnale, varietes et valeurs finies',()=>{
  const {api}=charger();
  for(const g of graines){
    const e=api.creer(96,g); verifier(e);
    assert.ok(compter(e,0)>0 && compter(e,2)>compter(e,0));
    const profils=new Set();
    for(let i=0;i<e.n;i++) profils.add(Array.from(e.contour.subarray(72*i,72*i+72),v=>Math.round(v/e.taille[i]*1000)).join(','));
    assert.equal(profils.size,e.n,'pas de contour clone');
  }
});
test('feuilles : determinisme entre VM, graines distinctes et etats independants',()=>{
  const {api}=charger(), b=charger().api;
  const signatures=new Set();
  for(const g of graines){
    const e=api.creer(64,g), f=b.creer(64,g);
    assert.equal(empreinte(e),empreinte(f)); signatures.add(empreinte(e));
    for(let k=0;k<120;k++){
      const vent=[Math.sin(k/30)*6,0,1.7];
      api.avancer(e,1/60,vent); b.avancer(f,1/60,vent);
    }
    assert.equal(empreinte(e),empreinte(f));
    e.position[0]=99; assert.notEqual(empreinte(e),empreinte(f));
  }
  assert.equal(signatures.size,graines.length);
});
test('feuilles : chute en balancier, roulement, rafale et retour au repos',()=>{
  const {api}=charger(), e=api.creer(420,434);
  const i=e.mode.indexOf(0), j=i*3, y=e.position[j+1], rx=e.angles[j];
  simuler(api,e,30,0);
  assert.ok(e.position[j+1]<y); assert.ok(Math.abs(e.angles[j]-rx)>.01);
  simuler(api,e,570,0); assert.equal(compter(e,2),e.n); verifier(e);
  const avant=empreinte(e);
  simuler(api,e,120,[2.5,0,.7]); assert.ok(compter(e,1)>10 && compter(e,0)===0);
  assert.notEqual(empreinte(e),avant);
  const sol=e.position.slice();
  simuler(api,e,120,[8,0,2]); assert.ok(compter(e,0)>40 && compter(e,0)<e.n);
  assert.ok(e.position.some((v,i)=>i%3===1&&v>sol[i]+.10)); verifier(e);
  simuler(api,e,600,0); assert.equal(compter(e,2),e.n); verifier(e);
});
test('feuilles : tableaux et buffers reutilises, pas de construction apres creer',()=>{
  const {api,contexte}=charger(), e=api.creer(64,46);
  const references=tableaux.map(n=>[e[n],e[n].buffer]);
  const constants=['couleur','taille','contour','parametres'].map(n=>Buffer.from(e[n].buffer).toString('hex'));
  vm.runInContext('for (const n of ["Array", "Float32Array", "Uint8Array", "ArrayBuffer", "Object"]) globalThis[n]=function(){throw Error("allocation "+n)}',contexte);
  simuler(api,e,240,7);
  for(let i=0;i<tableaux.length;i++){assert.equal(e[tableaux[i]],references[i][0]);assert.equal(e[tableaux[i]].buffer,references[i][1]);}
  assert.deepEqual(['couleur','taille','contour','parametres'].map(n=>Buffer.from(e[n].buffer).toString('hex')),constants);
});
test('feuilles : vent scalaire, vectoriel et objet ; entrees invalides sans NaN',()=>{
  const {api}=charger(), a=api.creer(80,1), b=api.creer(80,1), c=api.creer(80,1);
  simuler(api,a,120,-6);simuler(api,b,120,[-6,0,0]);simuler(api,c,120,{x:-6,y:0,z:0});
  assert.equal(empreinte(a),empreinte(b));assert.equal(empreinte(a),empreinte(c));
  const h=empreinte(a);
  for(const dt of [0,-1,NaN,Infinity,undefined,null]) assert.equal(api.avancer(a,dt,4),a);
  assert.equal(empreinte(a),h);
  for(const v of [undefined,null,NaN,Infinity,{},[NaN,Infinity,-Infinity]]) api.avancer(a,.5,v);
  verifier(a);assert.equal(api.creer(0).n,0);assert.equal(api.creer(-1).n,0);assert.equal(api.creer(5.8).n,5);
  assert.equal(empreinte(api.creer(NaN,Infinity)),empreinte(api.creer()));
});
test('feuilles : vent extreme, contact et domaine bornes sur la duree',()=>{
  const {api}=charger(), e=api.creer(96,'rafales');
  for(let k=0;k<600;k++){
    api.avancer(e,1/60,k<300?[30,30,-30]:[-30,-30,30]);
    if(k%30===0) verifier(e);
  }
  verifier(e);
  const t=e.temps;api.avancer(e,999,0);assert.ok(Math.abs(e.temps-t-.5)<1e-9);verifier(e);
});
