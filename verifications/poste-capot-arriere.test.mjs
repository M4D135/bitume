import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'capot-arriere';
const source = readFileSync(new URL('../src/poste/capot-arriere.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/capot-arriere.js' });
const matieres = new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const empreinte = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines = [0,1,46,20261214,-17,0xffffffff,'carbone',''];
const saisons = ['printemps','ete','automne','hiver'];
const compter = ps => ps.reduce((s,p)=>s+p.tri.length,0);
const chercher = (ps,n) => ps.find(p=>p.nom==='poste-'+nom+'-'+n);
function charger() {
  const interdit = n => () => { throw Error('Interdit : '+n); };
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')},crypto:{getRandomValues:interdit('crypto')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(o){ctx.options=o; try{return vm.runInContext('BITUME.poste["capot-arriere"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque composante fermée par incidence, orientation et volume signé.
function volumes(p) {
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,p.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' : orientation');}
  const vs=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const e=vs.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,e.o));e.v+=dot(a,cross(b,c))/6;});
  for(const e of vs.values())assert.ok(e.v>0,p.nom+' : volume extérieur');
  return vs.size;
}
function verifier(ps,niveau) {
  assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14);
  assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-capot-arriere-.+$/);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(compter(ps)<=(niveau?450:3800));
  for(const [a,b] of [[min[0],-.7],[max[0],.7],[min[2],-.5],[max[2],.5],[min[1],0]])assert.ok(Math.abs(a-b)<1e-8,'cotes : '+a+' / '+b);
  assert.ok(max[1]>.28&&max[1]<.37);
  assert.equal(chercher(ps,'coque').mat,7.125);assert.ok(chercher(ps,'grillage'));assert.ok(chercher(ps,'charnieres'));assert.ok(chercher(ps,'verins-corps'));assert.ok(chercher(ps,'verins-tiges'));
}
// Test de traversée en projection x-z : les centres des cellules sont de vrais trous.
function couvre(t,x,z){const [a,b,c]=t;const d=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(d)<1e-14)return false;const u=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/d,v=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/d;return u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8;}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(poste.placement.recul),[1,2]);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=Math.hypot(.7,.5));assert.ok(poste.placement.pas>=1.4);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('64 alvéoles de 5 mm, grille traversante et deux inserts',()=>{
  const ps=charger().creer(),gr=chercher(ps,'grillage'),coque=chercher(ps,'coque'),cadres=chercher(ps,'cadres');
  assert.equal(volumes(gr),2);assert.equal(volumes(cadres),2);
  const R=.0036,r=.005/Math.sqrt(3),ux=Math.sqrt(3)*R/2,uz=R/2,off=[[1,1],[0,2],[-1,1],[-1,-1],[0,-2],[1,-1]];
  for(const cz of [-.255,.255])for(let row=0;row<2;row++)for(let col=0;col<16;col++){
    const x=-.38+(2*col+row-15.5)*ux,z=cz+(3*row-1.5)*uz;
    assert.ok(!gr.tri.some(t=>couvre(t,x,z)),'alvéole réellement vide');assert.ok(!coque.tri.some(t=>couvre(t,x,z)),'pas de coque derrière');
    for(const [u,v] of off){const px=x+u*ux*r/R,pz=z+v*uz*r/R;assert.ok(gr.tri.some(t=>t.slice(0,3).some(p=>Math.abs(p[0]-px)<1e-10&&Math.abs(p[2]-pz)<1e-10)),'sommet de l’hexagone de 5 mm');}
  }
});
test('déterminisme, valeurs hors domaine, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine}),ref=empreinte(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(b.creer(o)),ref);assert.equal(empreinte(a.creer(o)),ref);for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:10})),ref);}
  const ref=empreinte(a.creer());for(const o of [undefined,null,{},false,0,'capot',{graine:NaN},{graine:Infinity},{niveau:NaN},{niveau:'1'}])assert.equal(empreinte(a.creer(o)),ref);
  assert.notEqual(empreinte(a.creer({graine:1})),empreinte(a.creer({graine:2})));assert.ok(compter(a.creer({niveau:1}))<compter(a.creer()));
  const p=a.creer(),q=a.creer();p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(empreinte(q),ref);assert.equal(empreinte(a.creer()),ref);
});
