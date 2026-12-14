import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/vitrage-courbe.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/vitrage-courbe.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b} ± ${e}`);
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,window:undefined,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','vitrage-courbe']);
  return contexte.BITUME.poste['vitrage-courbe'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-vitrage-courbe-/);assert.equal(p.groupe,'vitrage-courbe');
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    if(p.fx){assert.ok(p.alpha>0&&p.alpha<1);assert.equal(p.mat,18.125);}
    if(p.emissive!==undefined)assert.ok(Number.isFinite(p.emissive)&&p.emissive>=0);
    const aretes=new Map(),orig=p.tri[0][0];let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);total++;
      for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t;const f=cross(sub(b,a),sub(c,a));assert.ok(Math.hypot(...f)>1e-13,p.nom+' triangle dégénéré');
      for(const n of [na,nb,nc]){proche(Math.hypot(...n),1);assert.ok(dot(f,n)>0,p.nom+' normale inversée');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const q of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}
      for(let i=0;i<3;i++){
        const x=JSON.stringify(t[i]),y=JSON.stringify(t[(i+1)%3]),cle=x<y?x+'|'+y:y+'|'+x;
        const compte=aretes.get(cle)||[0,0];compte[0]++;compte[1]+=x<y?1:-1;aretes.set(cle,compte);
      }
      volume+=dot(sub(a,orig),cross(sub(b,orig),sub(c,orig)))/6;
    }
    for(const [cle,[n,s]] of aretes){assert.equal(n,2,p.nom+' arête ouverte '+cle);assert.equal(s,0,p.nom+' orientation '+cle);}
    assert.ok(volume>0,p.nom+' volume extérieur');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?250:2000));
  proche(min[1],0);proche(max[1],.15);proche(max[2]-min[2],.25);assert.ok(min[0]>-.03&&max[0]<.004);
  const verre=pieces.find(p=>p.nom.endsWith('-verre'));
  const r=verre.tri.flatMap(t=>t.slice(0,3).map(p=>Math.hypot(p[0]+.4,p[2])));
  proche(Math.min(...r),.397);proche(Math.max(...r),.403);
  return total;
}
test('module autonome, placement et budgets exacts',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Object.keys(p.placement).sort(),['pas','raccord','rayon','recul','souplesse']);
  assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);
  assert.ok(p.placement.rayon>=Math.hypot(.125,.025));
  assert.equal(verifier(p.creer(),0),1832);assert.equal(verifier(p.creer({niveau:1}),1),236);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:Math\.random|Date|document|window|fetch|require|import)\b/);
});
test('géométrie déterministe, saisons invariantes, options invalides et LOD numérique',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const ref=hash(p.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,1,-17,NaN,Infinity,'ferro',null]){
      const o=Object.freeze({niveau,saison,graine,vent:Infinity});assert.equal(hash(p.creer(o)),ref);assert.equal(hash(q.creer(o)),ref);
    }
    const a=p.creer({niveau});a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(hash(p.creer({niveau})),ref);
  }
  for(const o of [undefined,null,{},'1',{niveau:'1'},{niveau:NaN}])assert.equal(hash(p.creer(o)),hash(p.creer()));
});
test('optique : Snell, sortie sur le rayon intérieur, distorsion, bords et repli',()=>{
  const p=charger();proche(p.optique.rayon,.4);proche(p.optique.epaisseur,.006);proche(p.optique.indice,1.52);
  const centre=p.refracter([.003,.075,0],[-1,0,0]);assert.ok(centre);proche(centre.position[0],-.003);proche(centre.direction[0],-1);proche(centre.direction[2],0);
  const a=.27,entree=[.403*Math.cos(a)-.4,.075,.403*Math.sin(a)],d=[-1,0,0],sortie=p.refracter(entree,d);
  assert.ok(sortie);assert.ok(sortie.direction.every(Number.isFinite));proche(Math.hypot(...sortie.direction),1);
  proche(Math.hypot(sortie.position[0]+.4,sortie.position[2]),.397);
  const zFond=sortie.position[2]+(-.1-sortie.position[0])*sortie.direction[2]/sortie.direction[0];
  assert.ok(Math.abs(zFond-entree[2])>.0003,'décalage optique mesurable sur le fond');
  const corde=p.refracter([entree[0]-.0002,entree[1],entree[2]],d);assert.ok(corde);proche(corde.position[2],sortie.position[2]);
  for(const args of [[null,d],[entree,[NaN,0,0]],[entree,[0,0,0]],[entree,[1,0,0]],[[.003,.3,0],d],[[0,0,0],d]])assert.equal(p.refracter(...args),null);
});
