import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rideau-lointain-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
// Vérifie chaque arête et chaque composante fermée, sans dépendre de l'identité
// des tableaux de sommets. Les volumes doivent tous être positifs.
function verifierVolumes(piece){
  const parents=piece.tri.map((_,i)=>i), aretes=new Map(), sommets=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parents[racine(i)]=racine(v[0].i);
      v.push({i,sens:a<b?1:-1});
    }
  });
  for(const a of aretes.values()){assert.equal(a.length,2,piece.nom+' : arête fermée');assert.equal(a[0].sens+a[1].sens,0,piece.nom+' : orientation');}
  const composantes=new Map();
  piece.tri.forEach((t,i)=>{
    const id=racine(i);if(!composantes.has(id))composantes.set(id,{o:t[0],v:0});
    const c=composantes.get(id),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composantes.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const bois=[],plans=new Set();let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-rideau-lointain-a-(?:tronc|feuille-[012])-plan-[123]$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    if(p.mat===26){bois.push(p);plans.add(p.nom.at(-1));}
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,'normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(n,t[j])/aire>1e-8,'normale extérieure : '+p.nom);
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.equal(plans.size,3);assert.equal(bois.length,3);assert.ok(lisses>0);
  const z=bois.map(p=>{const sol=p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[1]===0);return sol.reduce((s,v)=>s+v[2],0)/sol.length;});
  assert.ok(z[0]<-2.5&&Math.abs(z[1])<.6&&z[2]>2.5,'trois plans décalés');
  assert.ok(Math.abs(min[0]+15)<1e-6&&Math.abs(max[0]-15)<1e-6,'longueur 30 m');
  assert.ok(Math.abs(min[1])<1e-6&&Math.abs(max[1]-14)<1e-6,'hauteur 14 m et sol');
  assert.ok(max[2]-min[2]>6&&max[2]-min[2]<15,'profondeur réelle');
  assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');
  assert.ok(compter(pieces)<=(niveau===0?3500:500));
}
test('module autonome et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.raccord,30);
  assert.ok(poste.placement.recul[0]<=80&&poste.placement.recul[1]>=80);
  assert.ok(poste.placement.pas>0&&poste.placement.rayon>=15);
  assert.ok(poste.placement.souplesse>=0&&poste.placement.souplesse<=1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(empreinte(creer()),empreinte(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.5}),niveau,saison);
});
test('déterminisme, graines, vent et saisons',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({graine:'lisière',niveau,saison:'automne'}),ref=empreinte(a.creer(options));
    a.creer({graine:17,niveau:1-niveau,saison:'hiver'});
    assert.equal(empreinte(a.creer(options)),ref);assert.equal(empreinte(b.creer(options)),ref);
    assert.notEqual(empreinte(a.creer({...options,vent:1})),ref);
    assert.equal(new Set(graines.map(graine=>empreinte(a.creer({graine,niveau})))).size,graines.length);
    assert.equal(new Set(saisons.map(saison=>empreinte(a.creer({...options,saison})))).size,4);
    for(const graine of [null,NaN,Infinity,{}])assert.equal(empreinte(a.creer({graine,niveau})),empreinte(a.creer({niveau})));
    const p=a.creer(options),q=a.creer(options);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(empreinte(q),ref);assert.equal(empreinte(a.creer(options)),ref);
  }
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
