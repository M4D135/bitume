import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'canopee-voute-b';
const source = readFileSync(new URL('../src/poste/canopee-voute-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/canopee-voute-b.js' });
const graines = [0, 1, 372, -17, 0xffffffff, 20261214, 'lisière', ''];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total = ps => ps.reduce((s,p)=>s+p.tri.length,0);
const feuillage = ps => total(ps.filter(p=>p.mat===27));
function charger(){
  const interdit = n => ()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),
    Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),require:interdit('require'),
    performance:Object.freeze({now:interdit('performance.now')}),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.options=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,c,{timeout:3000});}finally{delete c.options;}}};
}
// Vérifie chaque arête et chaque composante, y compris les très petits limbes
// en selle. Une somme de volumes globale masquerait un rameau retourné.
function verifierVolumes(piece,desc){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);const es=aretes.get(cle);
      if(es.length)parents[root(i)]=root(es[0].i);es.push({i,sens});
    }
  }
  for(const es of aretes.values()){assert.equal(es.length,2,desc+' arête fermée');assert.equal(es[0].sens+es[1].sens,0,desc+' arête orientée');}
  const volumes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});const q=volumes.get(r);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of volumes.values())assert.ok(v>1e-14,desc+' volume extérieur positif');
}
function verifier(ps,niveau,graine,saison){
  const desc=`${niveau}/${graine}/${saison}`;
  assert.ok(Array.isArray(ps)&&ps.length>1&&ps.length<=14,desc);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-canopee-voute-b-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.ok(v.length===3&&v.every(Number.isFinite),desc+' NaN/Inf');
        if(j<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,desc+' normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,desc+' face dégénérée');
      for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,desc+' face extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    verifierVolumes(p,desc+' '+p.nom);
  }
  const budget=niveau===0?6000:900;assert.ok(total(ps)<=budget,desc+' budget');assert.ok(lisses>0,desc+' normales lissées');
  assert.ok(lo[0]>=-3.5-1e-8&&hi[0]<=3.5+1e-8&&hi[0]-lo[0]>=6.45,desc+' profondeur 7 m');
  assert.ok(lo[2]>=-5-1e-8&&hi[2]<=5+1e-8&&hi[2]-lo[2]>=9.55,desc+' largeur 10 m');
  assert.ok(lo[1]>=5&&lo[1]<5.5&&hi[1]>8.45&&hi[1]<=9,desc+' hauteur et passage libre');
  assert.ok(ps.some(p=>p.mat===26)&&feuillage(ps)>0,desc+' bois et feuilles');
  return total(ps);
}
function traverse(ps,x,z){
  // Projection verticale en plan : teste la trouée, pas la simple enveloppe.
  for(const p of ps)for(const t of p.tri){
    const [a,b,c]=t,u=b[0]-a[0],v=b[2]-a[2],w=c[0]-a[0],q=c[2]-a[2],det=u*q-v*w;
    if(Math.abs(det)<1e-12)continue;
    const k=((x-a[0])*q-(z-a[2])*w)/det,l=(u*(z-a[2])-v*(x-a[0]))/det;
    if(k>=0&&l>=0&&k+l<=1)return true;
  }
  return false;
}
test('enveloppe autonome, placement et valeurs par défaut',()=>{
  const {creer,placement}=charger();assert.equal(Buffer.byteLength(source,'utf8')<=14000,true);
  assert.equal(JSON.stringify(placement.recul),'[0,0]');assert.ok(placement.pas>=7&&placement.rayon>=Math.hypot(3.5,5));
  assert.ok(placement.souplesse>=0&&placement.souplesse<=1&&placement.raccord===0);
  const def=empreinte(creer());for(const o of [undefined,null,{},false,0,'x',{graine:NaN,saison:'inconnue',niveau:'1',vent:Infinity},{graine:372,saison:'automne',niveau:0,vent:0}])assert.equal(empreinte(creer(o)),def);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, saisons et budget du LOD '+niveau,()=>{
  const {creer}=charger();for(const [i,graine] of graines.entries())for(const saison of saisons){
    const ps=creer({graine,niveau,saison,vent:[-1,0,1][i%3]});
    assert.equal(verifier(ps,niveau,graine,saison),saison==='hiver'?(niveau?416:1744):(niveau?840:5952));
  }
});
test('trouée centrale irrégulière et distribution dissymétrique',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const graine of [0,372,20261214]){
    const ps=creer({niveau,graine});let vides=0,asym=0;
    for(const x of [-.3,0,.3])for(const z of [-.3,0,.3])if(!traverse(ps,x,z))vides++;
    assert.ok(vides>=5,`trouée ${graine}/${niveau}: ${vides}/9`);
    for(const x of [-2.7,-1.7,-.7,.7,1.7,2.7])for(const z of [.6,1.6,2.6,3.6,4.6])if(traverse(ps,x,z)!==traverse(ps,x,-z))asym++;
    assert.ok(asym>=5,'silhouette non réfléchie');
  }
});
test('saisons : feuillage marcescent, palette et croissance printanière',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const options={graine:372,niveau},a=creer({...options,saison:'automne'}),h=creer({...options,saison:'hiver'}),p=creer({...options,saison:'printemps'}),e=creer({...options,saison:'ete'});
    assert.ok(feuillage(h)<feuillage(a)*.15);assert.ok(total(h)<total(a));
    assert.notEqual(empreinte(a.map(p=>p.couleur)),empreinte(e.map(p=>p.couleur)));
    assert.notEqual(empreinte(p.filter(p=>p.mat===27).map(p=>p.tri)),empreinte(e.filter(p=>p.mat===27).map(p=>p.tri)));
    assert.equal(empreinte(a.filter(p=>p.mat===26)),empreinte(h.filter(p=>p.mat===26)), 'ramure hivernale conservée');
  }
});
test('déterminisme, vent, diversité des graines et indépendance des résultats',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const ps=a.creer(o),e=empreinte(ps);empreintes.add(e);
      a.creer({graine:5,niveau:1-niveau,saison:'hiver'});assert.equal(empreinte(a.creer(o)),e);assert.equal(empreinte(b.creer(o)),e);
      assert.notEqual(empreinte(a.creer({...o,vent:-.4})),e);ps[0].couleur[0]=42;ps[0].tri[0][0][0]=42;assert.equal(empreinte(a.creer(o)),e);
    }assert.equal(empreintes.size,graines.length);
  }
});
