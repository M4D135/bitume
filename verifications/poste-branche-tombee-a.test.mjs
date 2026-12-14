import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='branche-tombee-a',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=5);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(let i=0;i<3;i++){for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],t[i][j]);hi[j]=Math.max(hi[j],t[i][j]);}assert.ok(Math.abs(Math.hypot(...t[i+3])-1)<1e-6);assert.ok(dot(f,t[i+3])/a>0,p.nom+' orientation');const k=JSON.stringify(t[i]),m=JSON.stringify(t[(i+1)%3]),key=k<m?k+'|'+m:m+'|'+k;const e=edges.get(key)||[0,0];e[0]++;e[1]+=k<m?1:-1;edges.set(key,e);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;volume+=dot(t[0],cross(t[1],t[2]))/6;}
    for(const [cnt,sens] of edges.values()){assert.equal(cnt,2,p.nom+' fermeture');assert.equal(sens,0,p.nom+' orientation arêtes');}assert.ok(volume>0,p.nom+' volume');}
  assert.ok(lisses>0);assert.ok(n<=(niveau===0?1800:300),String(n));assert.ok(Math.abs(hi[0]-lo[0]-2.4)<1e-8);assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>.22&&hi[1]<.65);assert.ok(hi[2]-lo[2]<1.9);assert.ok(pieces.some(p=>p.nom.endsWith('aubier'))&&pieces.some(p=>p.mat===27));return n;}
test('registre autonome, taille et placement',()=>{const p=charger(),q=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(q.recul[0]>=0&&q.recul[1]>=q.recul[0]&&q.pas>0&&q.souplesse>=0&&q.souplesse<=1&&q.rayon>=1.2);assert.equal(q.raccord,0);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);});
test('déterminisme, saisons et graines distinctes, options intactes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:9,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.equal(new Set(saisons.map(saison=>hash(a.creer({graine,niveau,saison})))).size,4);}assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);}});
test('repli déterministe et créations indépendantes',()=>{const {creer}=charger(),h=hash(creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);assert.equal(hash(creer({saison:'inconnue',niveau:'1'})),h);const p=creer();p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(creer()),h);});
