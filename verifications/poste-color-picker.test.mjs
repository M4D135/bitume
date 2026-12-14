import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/color-picker.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,document:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['color-picker','temoin']);
  return c.BITUME.poste['color-picker'];
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,niveau?13:14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-color-picker-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'color-picker');assert.ok([7.375,16,17,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.couleur[0]>=p.couleur[1]&&p.couleur[1]>=p.couleur[2]);
    const aretes=new Map();let volume=0;assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of ns){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const v=t[j],r=Math.hypot(v[1]-.03,v[2]);assert.ok(r<=.030000001);
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        const u=JSON.stringify(v),w=JSON.stringify(t[(j+1)%3]),cle=u<w?u+'|'+w:w+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<w?1:-1;aretes.set(cle,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],p.nom+' : volume fermé et orienté');
    assert.ok(volume>0,p.nom+' : volume positif');
  }
  assert.equal(total,niveau?348:2712);assert.ok(total<=(niveau?350:2800));assert.ok(lisses>0);
  proche(min[0],0);proche(min[1],0);proche(max[1],.06);proche(min[2],-.03);proche(max[2],.03);
  assert.ok(max[0]<=.008);return total;
}
const piece=(p,n)=>p.find(x=>x.nom==='poste-color-picker-'+n);
function centre(p){const v=p.tri.flatMap(t=>t.slice(0,3));return [1,2].map(k=>(Math.min(...v.map(a=>a[k]))+Math.max(...v.map(a=>a[k])))/2);}

test('enveloppe, placement et limite de taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.rayon,.03);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|Date|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, budgets et 28 sélections LOD '+niveau,()=>{
  const poste=charger();for(let i=0;i<7;i++)for(let j=0;j<4;j++){
    const p=poste.creer({niveau,teinte:(i+.5)/7,saturation:(j+.5)/4});verifier(p,niveau);
    const a=i*2*Math.PI/7,point=piece(p,'selecteur-point'),c=centre(point);
    proche(c[0],.03+.0155*Math.cos(a));proche(c[1],.0155*Math.sin(a));
    const v=point.tri.flatMap(t=>t.slice(0,3));const r=Math.max(...v.map(a=>Math.hypot(a[1]-c[0],a[2]-c[1])));
    proche(r,niveau?.003:.00235);
    if(!niveau){const laiton=piece(p,'laiton');const local=laiton.tri.flatMap(t=>t.slice(0,3)).filter(a=>Math.hypot(a[1]-c[0],a[2]-c[1])<.0031);
      proche(Math.max(...local.map(a=>Math.hypot(a[1]-c[0],a[2]-c[1]))),.003);}
    for(let k=0;k<4;k++){const sat=piece(p,'saturation-'+k);assert.equal(sat.mat,k===j?16:17);
      proche(Math.max(...sat.tri.flatMap(t=>t.slice(0,3).map(a=>a[0]))),k===j?.0055:.0047);}
  }
});
test('déterminisme, saisons neutres, repli NaN et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,teinte:.22,saturation:.8,graine:42});const attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:7})),attendu);
    for(const graine of [0,1,NaN,Infinity,'ambre'])assert.equal(hash(a.creer({...o,graine})),attendu);
    assert.equal(hash(a.creer({niveau,teinte:NaN,saturation:Infinity})),attendu);
    assert.equal(hash(b.creer(o)),attendu);
    const p=a.creer(o);p[0].couleur[0]=0;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);
    assert.notEqual(hash(a.creer({...o,teinte:.9})),attendu);assert.notEqual(hash(a.creer({...o,saturation:.1})),attendu);
  }
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer({teinte:-1,saturation:2})),hash(a.creer({teinte:0,saturation:1})));
});
