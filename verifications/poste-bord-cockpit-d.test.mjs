import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-cockpit-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit','',null,NaN,Infinity];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const s=JSON.stringify(p);if(!ids.has(s))ids.set(s,ids.size);return ids.get(s);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(sommet);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=[Math.min(a,b),Math.max(a,b)].join(','),sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const l=aretes.get(cle);if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,sens]);
    }
  });
  for(const l of aretes.values()){
    assert.equal(l.length,2,piece.nom+' : arête fermée');assert.equal(l[0][1]+l[1][1],0,piece.nom+' : orientation');
  }
  const v=new Map();
  piece.tri.forEach((tri,i)=>{
    const id=racine(i);if(!v.has(id))v.set(id,{o:tri[0],s:0});const q=v.get(id);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;
  });
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume sortant');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=4&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);
    assert.ok([16,17,1.125,18.125,7.375].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,p.nom+' : normale unitaire');
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const composantes=volumes(p);
    if(p.nom.endsWith('rivets-mates'))assert.equal(composantes,24);
    if(p.nom.endsWith('bandes-creme'))assert.equal(composantes,2);
    if(p.nom.endsWith('coque-laquee')||p.nom.endsWith('ourlet-alu'))assert.equal(composantes,1);
  }
  assert.ok(total<=(niveau===1?700:4500));assert.ok(lisses>100);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.10&&max[1]<.14);
  assert.ok(max[0]-min[0]>1.09&&max[0]-min[0]<1.16);
  assert.ok(max[2]-min[2]>.69&&max[2]-min[2]<.76);
  return total;
}
test('module autonome, placement et taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  assert.ok(p.placement.rayon>=.57&&p.placement.pas>0);assert.ok(Buffer.byteLength(source)<=14000);
  const s=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(s,/\b(?:document|window|Date|fetch|require|Image|XMLHttpRequest)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales, 24 rivets, budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), entrées invalides',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(p.creer(o));
      p.creer({graine:42,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);
    }
    assert.notEqual(hash(p.creer({graine:1,niveau})),hash(p.creer({graine:2,niveau})));
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
  }
  for(const o of [null,false,0,'cockpit',{}, {graine:NaN},{niveau:'1'}])assert.equal(hash(p.creer(o)),hash(p.creer()));
  assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer({niveau:0}),0));
});
