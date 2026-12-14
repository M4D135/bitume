import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='triangle-double-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,583,20261214,-17,0x7fffffff,0xffffffff,'bitume','', 'patine'];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);

function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['triangle-double-d'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}

// Toute composante (même un éclat) doit être un volume fermé orienté.
function verifierVolumes(p){
  const sommets=new Map(),aretes=new Map(),parents=p.tri.map((_,i)=>i);
  const id=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const l=aretes.get(cle);if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,a<b?1:-1]);
    }
  });
  for(const [cle,l] of aretes){assert.equal(l.length,2,p.nom+' arête fermée '+cle);assert.equal(l[0][1]+l[1][1],0,p.nom+' arête orientée '+cle);}
  const volumes=new Map();
  p.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume positif');
}

function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-triangle-double-d-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite),p.nom+' NaN/Inf');
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,p.nom+' normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' aire positive');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  for(const suffixe of ['bras','chapes','poussant','rotules','fusee','moyeu','boulons'])assert.ok(noms.has('poste-'+nom+'-'+suffixe),suffixe+' absent');
  if(niveau===0)for(const suffixe of ['cordons','eclats','poussiere','soufflets','ecrous'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(lisses>0,'normales lissées');assert.ok(compter(pieces)<=(niveau===1?600:3800),'budget '+compter(pieces));
  assert.ok(Math.abs(min[2]+.375)<1e-8&&Math.abs(max[2]-.375)<1e-8,'envergure 0,75 m : '+min[2]+', '+max[2]);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.30&&max[1]<.37,'sol et hauteur : '+min[1]+', '+max[1]);
  assert.ok(max[0]-min[0]>.40&&max[0]-min[0]<.52,'empattement des pivots');
}

test('registre autonome, taille et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin',nom].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.recul[0]<=p.recul[1]);assert.ok(p.pas>0&&p.rayon>=.375);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons et vent sans action sur la mécanique',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const e=empreinte(creer({niveau}));for(const saison of saisons)for(const vent of [0,.5,1])assert.equal(empreinte(creer({niveau,saison,vent})),e);}
});
test('déterminisme inter-VM, options intactes et diversité des graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),e=empreinte(a.creer(o));a.creer({graine:graine+1,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),e);assert.equal(empreinte(b.creer(o)),e);assert.deepEqual(o,{graine,niveau});variantes.add(e);}assert.equal(variantes.size,graines.length);}
});
test('repli déterministe pour paramètres invalides et LOD numérique',()=>{
  const {creer}=charger(),e=empreinte(creer());for(const o of [undefined,null,false,0,'',{}])assert.equal(empreinte(creer(o)),e);for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(creer({graine})),e);for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(empreinte(creer({niveau})),e);assert.ok(compter(creer({niveau:1}))<compter(creer()));
});
test('créations indépendantes sans tableaux mutables partagés',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const o={graine:583,niveau},a=creer(o),b=creer(o),e=empreinte(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(empreinte(b),e);assert.equal(empreinte(creer(o)),e);}
});
