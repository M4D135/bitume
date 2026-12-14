import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ciel-couchant-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ciel-couchant-d.js'});
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),
    performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['ciel-couchant-d','temoin']);
  return ctx.BITUME.poste['ciel-couchant-d'];
}
const dir=(a,h)=>[Math.cos(h)*Math.cos(a),Math.sin(h),Math.cos(h)*Math.sin(a)];
const soleil=Object.freeze(dir(.43,.16));
const ecart=(a,b)=>Math.max(...Array.from(a,(x,i)=>Math.abs(x-b[i])));
const valides=c=>{
  assert.equal(c.length,3);
  for(const x of c) assert.ok(Number.isFinite(x)&&x>=0&&x<=1,'canal RGB linéaire borné');
};

test('ciel couchant : registre autonome, taille et dépendances',()=>{
  const p=charger();
  assert.equal(typeof p.couleur,'function');
  assert.equal(typeof p.creer,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});

test('ciel couchant : RGB fini et borné sur toute la sphère, toute couverture',()=>{
  const {couleur}=charger(), out=new Float64Array(3);
  for(const s of [soleil,dir(-2,.04),dir(1,.7),dir(0,-.2),dir(0,-.5)]){
    for(const c of [0,.15,.45,.75,1])for(let j=0;j<=32;j++)for(let i=0;i<64;i++){
      assert.equal(couleur(dir(i*Math.PI/32,(j/32-.5)*Math.PI),s,c,out),out);
      valides(out);
    }
  }
  for(const d of [undefined,null,[],[0,0,0],[NaN,Infinity,-Infinity],[1e308,1e308,1e308],[1e-320,0,0]]){
    for(const c of [undefined,NaN,Infinity,-1,2,null,'pluie'])valides(couleur(d,d,c));
  }
});

test('ciel couchant : horizon chaud, zénith gris brun et lumière côté soleil',()=>{
  const {couleur}=charger();
  const h=couleur(dir(.43,0),soleil,0), z=couleur([0,1,0],soleil,0), o=couleur(dir(.43+Math.PI,0),soleil,0);
  assert.ok(h[0]>h[1]&&h[1]>h[2]&&h[0]>z[0]*2);
  assert.ok(ecart(z,[z[1],z[1],z[1]])<.08,'zénith peu saturé');
  assert.ok(h[0]>o[0]&&h[1]>o[1]&&h[2]>o[2]);
  assert.ok(ecart(couleur([1,0,0],dir(0,.12),0),couleur([1,0,0],dir(0,-.5),0))>.2);
});

test('ciel couchant : continuité angulaire, horizon, pôles et couverture',()=>{
  const {couleur}=charger(), e=1e-6;
  for(const c of [0,.45,1])for(let i=0;i<48;i++){
    const a=i*Math.PI/24;
    for(const y of [0,.012,.065,.34,.67,1]){
      const h=Math.asin(y);
      assert.ok(ecart(couleur(dir(a,h-e),soleil,c),couleur(dir(a,h+e),soleil,c))<.001);
    }
    assert.ok(ecart(couleur(dir(-Math.PI+e,.2),soleil,c),couleur(dir(Math.PI-e,.2),soleil,c))<.001);
    assert.ok(ecart(couleur(dir(a,.3),soleil,c-e),couleur(dir(a,.3),soleil,c+e))<.001);
  }
  for(let i=0;i<64;i++)assert.ok(ecart(couleur(dir(i/64*2*Math.PI,Math.PI/2),soleil,.8),couleur([0,1,0],soleil,.8))<1e-12);
});

test('ciel couchant : la couverture produit des nuages irréguliers et non un aplat',()=>{
  const {couleur}=charger();
  const differences=[];
  for(let j=0;j<20;j++)for(let i=0;i<80;i++){
    const d=dir(i/80*2*Math.PI,.07+j*.018);
    differences.push(ecart(couleur(d,soleil,0),couleur(d,soleil,.8)));
  }
  assert.ok(differences.filter(d=>d>.045).length>200);
  assert.ok(differences.some(d=>d<.025));
  assert.ok(Math.max(...differences)>.15);
});

test('ciel couchant : déterminisme, échelle des vecteurs, entrées intactes',()=>{
  const a=charger(),b=charger(), d=Object.freeze([.9,.2,-.4]);
  const x=a.couleur(d,soleil,.6), copie=Array.from(x);
  a.couleur([0,1,0],soleil,.2);
  assert.deepEqual(Array.from(a.couleur(d,soleil,.6)),copie);
  assert.deepEqual(Array.from(b.couleur(d,soleil,.6)),copie);
  assert.ok(ecart(a.couleur(d.map(v=>v*1e250),soleil.map(v=>v*1e-240),.6),x)<1e-12);
  assert.deepEqual(d,[.9,.2,-.4]);
  x[0]=0;
  assert.deepEqual(Array.from(a.couleur(d,soleil,.6)),copie);
});

test('ciel couchant : tampons réutilisés, instances indépendantes et équivalence',()=>{
  const p=charger(), a=p.creer(), b=p.creer(), d=dir(1,.2), buffer=new Float32Array(3);
  const x=a.couleur(d,soleil,.6), y=b.couleur(d,soleil,.6), attendu=Array.from(y);
  assert.notEqual(x,y);
  for(let i=0;i<5000;i++){
    const v=dir(i*.013,.25);
    assert.equal(a.couleur(v,soleil,.8),x);
    assert.equal(p.couleur(v,soleil,.8,buffer),buffer);
    assert.ok(ecart(x,buffer)<1e-7);
  }
  assert.deepEqual(Array.from(y),attendu);
  assert.deepEqual(Array.from(a.couleur(d,soleil,.6)),Array.from(p.couleur(d,soleil,.6)));
});
