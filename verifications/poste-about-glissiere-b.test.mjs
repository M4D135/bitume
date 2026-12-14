import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='about-glissiere-b', source=readFileSync(new URL('../src/poste/about-glissiere-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/about-glissiere-b.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','glissière',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');}, math=Object.create(Math), temoin=Object.freeze({intact:true});
  Object.defineProperty(math,'random',{value:interdit});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['about-glissiere-b'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const sommets=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y);if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,x<y?1:-1]);}});
  for(const [k,e] of aretes){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const comps=new Map();piece.tri.forEach((tri,i)=>{const k=racine(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=6&&pieces.length<=14);assert.ok(compter(pieces)<=(niveau?400:2500));
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-about-glissiere-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7,17,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const tri of p.tri){assert.equal(tri.length,6);for(let i=0;i<6;i++){const v=tri[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');if(Math.hypot(...sub(na,nb))>1e-5)lisses++;}
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&max[1]>=.79&&max[1]<=.82);assert.ok(min[2]>=-.09&&max[2]<=.25);
  const rail=pieces.find(p=>p.nom.endsWith('-acier')), pts=rail.tri.flatMap(t=>t.slice(0,3));
  const haut=pts.filter(p=>p[0]<-1.99),bout=pts.filter(p=>p[0]>1.80);assert.ok(Math.max(...haut.map(p=>p[1]))>.79);assert.ok(Math.min(...bout.map(p=>p[1]))<1e-8);assert.ok(Math.max(...bout.map(p=>p[1]))<.23);
  assert.ok(pts.some(p=>p[0]===-2&&p[2]<-.04));assert.ok(noms.has('poste-'+nom+'-reflet'));
}
test('module autonome, placement et limites de taille',()=>{const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(source.length<14000&&Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.equal(p.pas,4);assert.equal(p.souplesse,0);assert.ok(p.rayon>=2&&p.rayon<=2.1);assert.equal(p.raccord,0);const code=source.replace(/\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, graines et niveaux',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);}assert.equal(hashes.size,graines.length);}assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));});
test('saisons et vent sans effet sur une glissière rigide ; replis valides',()=>{const {creer}=charger(),h=hash(creer());for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({saison,vent:1})),h);for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);for(const o of [undefined,null,false,0,'acier',{}])assert.equal(hash(creer(o)),h);});
test('créations indépendantes',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
