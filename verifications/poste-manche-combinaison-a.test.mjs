import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='manche-combinaison-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cockpit','',null,NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')}),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of aretes){assert.equal(e.length,2,piece.nom+' : arête ouverte '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête inversée '+k);}
  const comps=new Map();
  piece.tri.forEach((tr,i)=>{
    const k=racine(i);if(!comps.has(k))comps.set(k,{o:tr[0],v:0});
    const c=comps.get(k),[a,b,d]=tr.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
}
function verifier(ps,niveau){
  assert.ok(Array.isArray(ps)&&ps.length>=3&&ps.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-manche-combinaison-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,29.125);assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      for(let j=0;j<6;j++){
        const v=tr[j];assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),p.nom+' : vecteur fini');
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' : normale unitaire');
      }
      const f=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const v of tr.slice(3))assert.ok(dot(f,v)/aire>1e-8,p.nom+' : normale extérieure');
      if(tr[3].some((v,k)=>Math.abs(v-tr[4][k])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(noms.has('poste-'+nom+'-tissu-creme'));assert.ok(noms.has('poste-'+nom+'-lisere-rouge'));assert.ok(noms.has('poste-'+nom+'-couture-longitudinale'));
  assert.ok(total<=(niveau===1?500:3500),'budget : '+total);assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+.16)<1e-9&&Math.abs(max[0]-.16)<1e-9,'longueur 32 cm');
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.10&&max[1]<.21,'hauteur et sol');
  assert.ok(max[2]-min[2]>.10&&max[2]-min[2]<.19,'largeur anatomique');
  const corps=ps.find(p=>p.nom.endsWith('tissu-creme'));
  const largeur=x=>{const z=corps.tri.flatMap(tr=>tr.slice(0,3)).filter(p=>Math.abs(p[0]-x)<1e-9).map(p=>p[2]);return Math.max(...z)-Math.min(...z);};
  assert.ok(largeur(-.16)>.115&&largeur(-.16)<.16,'coude ample');
  assert.ok(largeur(.16)>.055&&largeur(.16)<.095,'poignet ajusté');
  assert.ok(largeur(-.16)>1.45*largeur(.16),'taper anatomique');
  return total;
}
test('module autonome, taille et placement cockpit',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(JSON.stringify(poste.placement),JSON.stringify({recul:[0,0],pas:.32,souplesse:0,rayon:.19,raccord:0}));
  assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, variantes, options et saisons (textile non végétal)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hash=new Set();
    for(const graine of graines.slice(0,9)){
      const options=Object.freeze({graine,niveau,saison:'automne'}),attendu=empreinte(a.creer(options));hash.add(attendu);
      a.creer({graine:'intercale',niveau:1-niveau});
      assert.equal(empreinte(a.creer(options)),attendu);assert.equal(empreinte(b.creer(options)),attendu);
      for(const saison of saisons)assert.equal(empreinte(a.creer({graine,niveau,saison,vent:.9})),attendu);
    }
    assert.equal(hash.size,9);
  }
  const def=empreinte(a.creer());for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),def);
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);
  }
});
