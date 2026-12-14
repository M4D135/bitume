import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='herbe-bord-a', source=readFileSync(new URL('../src/poste/herbe-bord-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/herbe-bord-a.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,Image:interdit,require:interdit,
    XMLHttpRequest:interdit,WebSocket:interdit,setTimeout:interdit,setInterval:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext("BITUME.poste['herbe-bord-a'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau,rayon){
  let triangles=0,racines=0,haut=0,lisses=0;
  const noms=new Set();assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-herbe-bord-a-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    triangles+=p.tri.length;const aretes=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    p.tri.forEach((t,index)=>{
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/aire>1e-8);}
      if(Math.hypot(...sub(na,nc))>1e-5)lisses++;
      if([a,b,c].every(v=>v[1]===0)){racines++;assert.ok(f[1]<0);}
      for(const v of [a,b,c]){assert.ok(v[1]>=-1e-9&&v[1]<=.305);haut=Math.max(haut,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);}
      const ids=[a,b,c].map(v=>JSON.stringify(v));for(let i=0;i<3;i++){
        const x=ids[i],y=ids[(i+1)%3],cle=x<y?x+'|'+y:y+'|'+x,sens=x<y?1:-1;
        const e=aretes.get(cle)||[];if(e.length)parents[racine(index)]=racine(e[0][0]);e.push([index,sens]);aretes.set(cle,e);
      }
    });
    for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
    p.tri.forEach((t,index)=>{const r=racine(index),o=volumes.get(r)||{origine:t[0],v:0};
      const [a,b,c]=t.slice(0,3).map(v=>sub(v,o.origine));o.v+=dot(a,cross(b,c))/6;volumes.set(r,o);});
    for(const o of volumes.values())assert.ok(o.v>0,'volume orienté vers extérieur');
  }
  assert.equal(racines,niveau===0?90:23);assert.equal(triangles,niveau===0?2160:276);
  assert.ok(triangles<=(niveau===0?2200:300));assert.ok(haut>.17&&haut<=.305);assert.ok(lisses>0);
}
test('registre autonome, taille et placement',()=>{
  const {ctx,poste,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source)<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|XMLHttpRequest|WebSocket|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0,p.rayon);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, budget et cotes LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({niveau,graine,vent}),niveau,poste.placement.rayon);
});
test('quatre saisons, repli automnal, palette distincte et géométrie conservée',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:46,niveau,saison}));
    assert.equal(new Set(p.map(hash)).size,4);assert.equal(new Set(p.map(v=>hash(v.map(x=>x.tri)))).size,1);
    for(const q of p){assert.ok(q.some(x=>x.nom.includes('vert')));assert.ok(q.some(x=>x.nom.includes('paille')));}
    assert.equal(hash(creer({graine:46,niveau})),hash(p[2]));assert.equal(hash(creer({graine:46,niveau,saison:'invalide'})),hash(p[2]));
  }
});
test('déterminisme, vent, graines, entrées invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variations=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine,vent:.4,saison:'ete'}),p=a.creer(o),h=hash(p);variations.add(h);
      a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}
    assert.equal(variations.size,graines.length);assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
    for(const vent of [NaN,Infinity,null,'1',{}])assert.equal(hash(a.creer({niveau,vent})),hash(a.creer({niveau})));
  }
  for(const graine of [NaN,Infinity,null,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const options of [undefined,null,{},false,42])assert.equal(hash(a.creer(options)),hash(a.creer()));
});
