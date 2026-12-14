import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tapis-feuilles-c';
const source=readFileSync(new URL('../src/poste/tapis-feuilles-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tapis-feuilles-c.js'});
const graines=[0,1,460,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return poste;
}
function volumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const s=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=s[j],b=s[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,sens]);
    }
  }
  for(const l of aretes.values()){assert.equal(l.length,2,'volume fermé');assert.equal(l[0][1]+l[1][1],0,'orientation arête');}
  const comps=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of comps.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>1&&pieces.length<=14);
  const noms=new Set();let nb=0,feuilles=0,relief=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-tapis-feuilles-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    nb+=p.tri.length;const n=volumes(p);if(p.mat===27)feuilles+=n;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(f,v)/a>0,'normale du côté de la face');
      if(p.mat===27&&t.slice(0,3).some(v=>v[1]>.026))relief++;
    }
  }
  assert.equal(nb,niveau===1?496:3500);assert.equal(feuilles,niveau===1?56:250);
  assert.deepEqual(min,[-1,0,-1]);assert.equal(max[0],1);assert.equal(max[2],1);
  assert.ok(max[1]>.025&&max[1]<.12);assert.ok(relief>0,'vrai relief des limbes');
  // Toute la couture du terrain est exactement au niveau du sol.
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[0])===1||Math.abs(v[2])===1)assert.equal(v[1],0);
}
test('module autonome, taille et placement raccordable',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.pas,2);assert.equal(p.placement.raccord,2);
  assert.ok(p.placement.rayon>=Math.SQRT2&&p.placement.souplesse>=0&&p.placement.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);
});
test('saisons : quatre palettes et défaut automne',()=>{
  const p=charger();for(const niveau of [0,1]){
    const valeurs=saisons.map(saison=>empreinte(p.creer({graine:460,niveau,saison}).map(x=>x.couleur)));
    assert.equal(new Set(valeurs).size,4);
    assert.equal(empreinte(p.creer({niveau})),empreinte(p.creer({niveau,saison:'automne'})));
    assert.equal(empreinte(p.creer({niveau,saison:'inconnue'})),empreinte(p.creer({niveau})));
  }
});
test('déterminisme, graines, isolation des créations, options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=empreinte(p);hashes.add(h);
      a.creer({graine:12,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
      p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer(o)),h);
    }
    assert.equal(hashes.size,graines.length);
  }
  const h=empreinte(a.creer());for(const o of [null,false,{},NaN,{graine:NaN},{graine:Infinity},{niveau:'1'},{saison:'__proto__'}])assert.equal(empreinte(a.creer(o)),h);
});
