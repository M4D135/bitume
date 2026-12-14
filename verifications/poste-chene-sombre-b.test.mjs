import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='chene-sombre-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,357,20261214,-17,0xffffffff,'chêne',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c);assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());return c.BITUME.poste[nom];}
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
function verifier(p,niveau){assert.ok(p.length>0&&p.length<=14);let ymax=0,ymin=Infinity,rmax=0,largeur=0,lisses=0;
  const noms=new Set();for(const piece of p){assert.ok(piece.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(piece.nom));noms.add(piece.nom);assert.equal(piece.groupe,nom);
    assert.ok([26,27].includes(piece.mat));assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(piece.tri.length);
    const aretes=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    piece.tri.forEach((t,i)=>{assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(let j=0;j<3;j++){const v=t[j],n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0);ymax=Math.max(ymax,v[1]);ymin=Math.min(ymin,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));if(piece.nom.endsWith('-tronc')&&v[1]>.55&&v[1]<2.2)largeur=Math.max(largeur,Math.hypot(v[0],v[2]));
        const u=id(v),w=id(t[(j+1)%3]),k=Math.min(u,w)+':'+Math.max(u,w),sens=u<w?1:-1;const e=aretes.get(k);if(e){e.n++;e.s+=sens;parents[root(i)]=root(e.i);}else aretes.set(k,{n:1,s:sens,i});}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    });
    for(const e of aretes.values()){assert.equal(e.n,2,'volume fermé');assert.equal(e.s,0,'arête orientée');}
    const vol=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{p:t[0],v:0});const e=vol.get(k);e.v+=dot(sub(t[0],e.p),cross(sub(t[1],e.p),sub(t[2],e.p)))/6;});for(const e of vol.values())assert.ok(e.v>0,'volume sortant');
  }
  assert.ok(total(p)<=budgets[niveau]);assert.ok(Math.abs(ymin)<1e-8,'sol '+ymin);assert.ok(ymax>=15.65&&ymax<=16.65,'hauteur '+ymax);assert.ok(rmax<=11,'rayon '+rmax);assert.ok(largeur>.22&&largeur<.70,'diamètre '+largeur);assert.ok(lisses>0);assert.ok(p.some(x=>x.nom.endsWith('-tronc')&&x.mat===26));
}
test('enveloppe autonome, placement et limite fichier',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);const a=p.placement;assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]&&a.pas>0&&a.souplesse>=0&&a.souplesse<=1&&a.rayon===11&&a.raccord===0);});
for(const niveau of [0,1,2])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);});
test('saisons : tronc invariant, couleurs et marcescence, glands/chatons',()=>{const p=charger();for(const niveau of [0,1,2]){const v=saisons.map(saison=>p.creer({graine:357,niveau,saison}));assert.equal(new Set(v.map(x=>hash(x.filter(q=>q.mat===26)))).size,1);assert.equal(new Set(v.map(hash)).size,4);assert.ok(total(v[3])<total(v[2]));if(niveau===0){assert.ok(v[0].some(q=>q.nom.endsWith('-chatons')));assert.ok(v[2].some(q=>q.nom.endsWith('-glands')));assert.ok(!v[3].some(q=>/glands|chatons/.test(q.nom)));}}});
test('déterminisme, diversité, défauts et absence de partage mutable',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const opts=Object.freeze({graine:357,niveau,saison:'automne'});const x=a.creer(opts),h=hash(x);a.creer({graine:'autre',niveau:2});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,graine:358})),h);x[0].tri[0][0][0]=999;assert.equal(hash(a.creer(opts)),h);assert.equal(hash(a.creer({niveau})),h);}assert.equal(hash(a.creer({graine:NaN,saison:'invalide'})),hash(a.creer()));});
