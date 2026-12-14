import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='mat-drapeau-b';
const source=readFileSync(new URL('../src/poste/mat-drapeau-b.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const milieu=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const compte=p=>p.reduce((s,v)=>s+v.tri.length,0);
const graines=[0,1,426,-17,0xffffffff,20261214,'vent de travers',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer:options=>poste.creer(options)};
}
// Vérifie chaque arête et chaque composante fermée indépendamment.
function verifierVolume(piece){
  const aretes=new Map(),ids=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);if(l.length)parents[root(i)]=root(l[0].i);l.push({i,sens});
    }
  });
  for(const l of aretes.values()){assert.equal(l.length,2,piece.nom+' arête fermée');assert.equal(l[0].sens+l[1].sens,0,piece.nom+' orientation');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const q=volumes.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' volume positif '+q.v);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(compte(pieces),niveau?334:2176);
  assert.ok(compte(pieces)<=(niveau?350:2200));
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-mat-drapeau-b-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([23,1.125,1.25,17,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite),p.nom+' NaN');
        if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,p.nom+' normale unitaire');
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);
      assert.ok(a>1e-12,p.nom+' surface non dégénérée');
      assert.ok(t.slice(3).every(v=>dot(v,n)/a>0),p.nom+' normale extérieure');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    verifierVolume(p);
  }
  assert.ok(lisses>0);
  for(const suffixe of ['socle','mat','poulie','toile','drisse'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-6)<.002,'mât de 6 m sur le sol');
  assert.ok(min[0]>=-.2&&max[0]<=1.75&&max[0]>.8);
  assert.ok(min[2]>=-.65&&max[2]<=.65);
  // Longueur développée du milieu de la laize, moyenne avant/arrière.
  const t=pieces.find(p=>p.nom.endsWith('-toile')).tri,n=niveau?8:19,m=niveau?4:9;
  const row=j=>{const v=[];for(let i=0;i<n;i++){const k=4*(j*n+i);v.push(milieu(t[k][0],t[k+2][0]));if(i===n-1)v.push(milieu(t[k][1],t[k+2][2]));}return v;};
  const a=row(Math.floor(m/2)),b=m%2?row(Math.ceil(m/2)):a;
  const pts=a.map((v,i)=>milieu(v,b[i]));
  let longueur=0;for(let i=1;i<pts.length;i++)longueur+=Math.hypot(...sub(pts[i],pts[i-1]));
  assert.ok(Math.abs(longueur-1.5)<(niveau?.11:.045),'laize développée : '+longueur);
  assert.ok(Math.abs(t[0][0][1]-4.88)<.002);
}
test('module autonome, placement, taille et options invalides',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.raccord===0&&p.souplesse>=0&&p.souplesse<=1);
  const attendu=hash(creer());
  for(const o of [null,{},false,[],{graine:NaN,vent:Infinity,niveau:'1'},{graine:null,vent:NaN}])assert.equal(hash(creer(o)),attendu);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const vent of [0,.68,1])verifier(creer({graine,niveau,vent}),niveau);
});
test('graine, vent, saisons invariantes, indépendance des créations',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,vent:.7});const p=a.creer(o),h=hash(p);signatures.add(h);
      assert.notEqual(hash(a.creer({...o,vent:0})),h);
      assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);
      p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(signatures.size,graines.length);
  }
});
