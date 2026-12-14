import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bouleau-or-e', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const budget=[7000,1500,250], saisons=['automne','printemps','ete','hiver'];
const graines=[0,640,20261214,-17,0xffffffff,'bouleau'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,setTimeout:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){c.opts=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(opts)',c,{timeout:3000});}finally{delete c.opts;}}};}
// Vérifie le signe de chaque volume fermé indépendamment de ses voisins.
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,p.nom+' volume positif');}
function verifier(pieces,niveau,saison,placement){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,rad=0,smooth=0;
  const noms=new Set();for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'vecteur fini');}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(n,v)/a>0,'normale extérieure');}
      for(const [x,y,z] of t.slice(0,3)){min=Math.min(min,y);max=Math.max(max,y);rad=Math.max(rad,Math.hypot(x,z));}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }volumes(p);
  }
  assert.ok(total<=budget[niveau],'budget '+niveau+': '+total);assert.ok(smooth>0);assert.ok(Math.abs(min)<1e-9);assert.ok(max>=12.95&&max<=13.15,'hauteur '+max);assert.ok(rad<=placement.rayon,'rayon '+rad);
  assert.ok(pieces.some(p=>p.nom==='poste-'+nom+'-tronc'&&p.mat===26));assert.ok(pieces.some(p=>p.nom.endsWith('lenticelles')));
  assert.equal(pieces.some(p=>p.nom.includes('-feuilles-')),saison!=='hiver');
  if(niveau<2)assert.equal(pieces.some(p=>p.nom.endsWith('-chatons')),saison==='printemps'||saison==='ete');
  return total;}
test('enveloppe autonome, placement et valeurs par défaut',()=>{assert.ok(Buffer.byteLength(source)<=14000);const {poste,creer}=charger();const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0&&p.raccord===0&&p.souplesse>=0&&p.souplesse<=1);
  const h=hash(creer());for(const o of [null,{},false,{graine:NaN},{niveau:'1'},{saison:'inconnue'},{vent:NaN}])assert.equal(hash(creer(o)),h);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);});
for(const niveau of [0,1,2])test('niveau '+niveau+' : géométrie, cotes, saisons, demi-budget',()=>{const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.7}),niveau,saison,poste.placement);});
test('déterminisme, palettes, diversité et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);a.creer({graine:1,niveau,saison:'ete'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:0})),h);
  const couleurs=saisons.slice(0,3).map(s=>hash(a.creer({...o,saison:s}).filter(p=>p.mat===27).map(p=>p.couleur)));assert.equal(new Set(couleurs).size,3);
  p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}});
