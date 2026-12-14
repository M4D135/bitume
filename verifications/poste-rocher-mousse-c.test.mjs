import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rocher-mousse-c';
const source=readFileSync(new URL('../src/poste/rocher-mousse-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rocher-mousse-c.js'});
const graines=[0,1,17,46,470,20261214,-17,0x7fffffff,0xffffffff,'grès humide',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const vmc=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),XMLHttpRequest:interdit('XHR'),require:interdit('require'),performance:{now:interdit('horloge')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(vmc,{timeout:1000});
  assert.equal(vmc.BITUME.temoin,temoin);assert.equal(vmc.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(vmc.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=vmc.BITUME.poste[nom];
  return {poste,creer(o){vmc.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,vmc,{timeout:2500});}finally{delete vmc.o;}}};
}
// Vérifie la fermeture des volumes, y compris les peaux de mousse découpées.
function verifierVolume(piece,lieu){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,index)=>{const a=t.slice(0,3).map(id);for(let i=0;i<3;i++){
    const u=a[i],v=a[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);
    const e=edges.get(k);if(e.length)parents[root(index)]=root(e[0][0]);e.push([index,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,lieu+' arête '+k);assert.equal(e[0][1]+e[1][1],0,lieu+' sens '+k);}
  const vols=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{o:t[0],v:0});const q=vols.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vols.values())assert.ok(q.v>0,lieu+' volume extérieur '+q.v);
}
function verifier(pieces,niveau,graine,saison){
  const lieu=`${niveau}/${graine}/${saison}`;
  assert.ok(Array.isArray(pieces)&&pieces.length>=4&&pieces.length<=14,lieu);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let lisses=0;
  for(const p of pieces){const ctx=lieu+' '+p.nom;
    assert.match(p.nom,/^poste-rocher-mousse-c-.+$/);assert.ok(!noms.has(p.nom),ctx);noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([23,27].includes(p.mat),ctx);
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1),ctx);
    assert.ok(p.tri.length>0,ctx);
    for(const t of p.tri){assert.equal(t.length,6,ctx);
      t.forEach((v,i)=>{assert.ok(v.length===3&&v.every(Number.isFinite),ctx+' NaN');
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,ctx+' normale unitaire');});
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,ctx+' triangle dégénéré '+aire);
      for(const v of t.slice(3))assert.ok(dot(v,n)/aire>0,ctx+' normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolume(p,ctx);
  }
  assert.ok(compter(pieces)<=(niveau?400:2600),lieu+' budget');assert.ok(lisses>0,lieu+' lissage');
  const rocher=pieces.find(p=>p.nom.endsWith('-gres'));
  const xs=rocher.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]));
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-1.4)<1e-9,lieu+' longueur du bloc');
  assert.ok(min[0]>=-.705&&max[0]<=.705&&Math.abs(min[1])<1e-8,lieu+' emprise / sol '+min);
  assert.ok(max[1]>.58&&max[1]<.76&&max[2]-min[2]>.65&&max[2]-min[2]<1.25,lieu+' cotes '+max);
  assert.ok(noms.has('poste-'+nom+'-fissures')&&pieces.some(p=>p.mat===27),lieu+' détails présents');
}
test('registre autonome, placement et source bornée',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.7&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,graine,saison);
});
test('déterminisme, variation des graines, saisons et LOD',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);empreintes.add(hash(p.map(x=>x.tri)));}
    assert.equal(empreintes.size,graines.length);
    const p=saisons.map(saison=>a.creer({graine:470,niveau,saison}));
    assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===27).map(q=>q.couleur)))).size,4);
    assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===23)))).size,1);
  }
  for(const graine of graines)assert.ok(compter(a.creer({graine,niveau:1}))<compter(a.creer({graine,niveau:0})));
});
test('replis invalides et isolation des tableaux',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,2,'1'])assert.equal(hash(creer({niveau})),h);
  assert.equal(hash(creer({saison:'inconnue',vent:20})),h);
  const p=creer(),q=creer();p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(creer()),h);
});
