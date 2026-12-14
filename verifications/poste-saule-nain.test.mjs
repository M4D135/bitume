import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/saule-nain.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/saule-nain.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,51,20261214,-17,0xffffffff,'toundra',''];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['saule-nain','temoin']);
  const poste=contexte.BITUME.poste['saule-nain'];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['saule-nain'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function volumes(piece){const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function racine(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const groupes=new Map();piece.tri.forEach((tri,i)=>{const k=racine(i);if(!groupes.has(k))groupes.set(k,{o:tri[0],v:0});const q=groupes.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of groupes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,saison){assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);const noms=new Set();let nb=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-saule-nain-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'saule-nain');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}assert.ok(Math.hypot(v[0],v[2])<=1.22);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(n,v)/a>1e-8,'normale extérieure '+p.nom);if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;}
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(nb<=(niveau===0?3200:350));assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=.60&&max[1]<=.80,'hauteur '+max[1]);
  for(const k of [0,2])assert.ok(max[k]-min[k]>=(saison==='hiver'?1.40:1.75)&&max[k]-min[k]<=2.25,'emprise '+(max[k]-min[k]));
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');assert.equal(pieces.some(p=>p.nom.endsWith('chatons')),saison==='printemps');
  assert.ok(pieces.some(p=>p.nom.includes('saule-bois'))&&pieces.some(p=>p.nom.includes('bouleau-bois')));return nb;
}
test('enveloppe autonome, placement et taille',()=>{const {poste,creer}=charger();const p=poste.placement;assert.equal(p.raccord,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);assert.equal(hash(creer()),hash(creer({saison:'automne'})));});
for(const niveau of [0,1])test('normales, volumes, cotes, saisons, budgets niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);});
test('déterminisme, variations de graine et de saison, repli et absence de partage mutable',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'toundra',niveau,saison:'automne',vent:.4});const initial=a.creer(opts),ref=hash(initial);assert.notEqual(ref,hash(a.creer({...opts,graine:'taiga'})));assert.notEqual(ref,hash(a.creer({...opts,vent:-.4})));assert.equal(ref,hash(b.creer(opts)));assert.equal(new Set(saisons.map(saison=>hash(a.creer({...opts,saison})))).size,4);initial[0].tri[0][0][0]=42;initial[0].couleur[0]=42;assert.equal(ref,hash(a.creer(opts)));assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,graine:NaN,saison:'inconnue',vent:Infinity})));assert.ok(verifier(a.creer({...opts,niveau:1}),1,'automne')<verifier(a.creer({...opts,niveau:0}),0,'automne'));}});
