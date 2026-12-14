import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/progress-ring.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/progress-ring.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,String(a)+" ≠ "+String(b));
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
const TAU=2*Math.PI,R=.025,L=4*.0254/96;

function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},setTimeout:interdit,setInterval:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['progress-ring','temoin']);
  return contexte.BITUME.poste['progress-ring'];
}

function verifier(pieces,niveau){
  assert.ok(pieces.length>=1&&pieces.length<=2);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-progress-ring-(piste|ambre)$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'progress-ring');assert.ok(p.mat===7||p.mat===17);
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.equal(p.opacite,p.nom.endsWith('piste')?.44:1);
    assert.ok(p.tri.length>0);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.ok(t[i].length===3&&t[i].every(Number.isFinite));
        if(i>=3)proche(Math.hypot(...t[i]),1,1e-7);
        else{
          for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
          const r=Math.hypot(t[i][1]-R,t[i][2]);assert.ok(r<=R+1e-12&&r>=R-L-1e-12);
        }
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-15,'face non dégénérée');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
    }
    assert.ok(volume>0,'volume orienté vers extérieur');
    for(const e of aretes.values())assert.ok(e[0]===2&&e[1]===0,'arête fermée orientée');
  }
  assert.ok(lisses>0);assert.ok(total(pieces)<=(niveau===1?150:1200));
  proche(min[1],0);proche(max[1],.05);proche(min[2],-.025);proche(max[2],.025);
  proche(max[0]-min[0],.0005);
}

test('registre, placement et source autonome',()=>{
  const r=charger(),p=r.placement;assert.equal(typeof r.creer,'function');
  assert.ok(p.recul.length===2&&p.pas>=.05&&p.souplesse===0&&p.rayon===R&&p.raccord===0);
  assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date|WebSocket|XMLHttpRequest)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(r.creer()),hash(r.creer({valeur:0})));
});

for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const r=charger();let pic=0;
  for(const valeur of [0,1e-6,.03125,.075,.125,.333333,.42,.5,.77,.999999,1]){
    const p=r.creer({valeur,niveau});verifier(p,niveau);pic=Math.max(pic,total(p));
    assert.equal(p.some(v=>v.nom.endsWith('ambre')),valeur>0);
    assert.equal(p.some(v=>v.nom.endsWith('piste')),valeur<1);
    if(valeur>0&&valeur<1){
      const arc=p.find(v=>v.nom.endsWith('ambre'));
      // Les deux plans des bouchons ont des normales tangentielles pures.
      const caps=arc.tri.filter(t=>t[3][0]===0&&t[3]===t[4]&&t[4]===t[5]);
      assert.ok(caps.some(t=>Math.abs(t[3][1])<1e-9&&t[3][2]===-1));
      assert.ok(caps.some(t=>Math.abs(t[3][1]+Math.sin(TAU*valeur))<1e-7&&Math.abs(t[3][2]-Math.cos(TAU*valeur))<1e-7));
    }
  }
  assert.equal(pic,niveau===1?144:1192);
  assert.equal(total(r.creer({valeur:1,niveau})),niveau===1?128:1152);
});

test('bornage, saisons neutres, déterminisme et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const valeur of [undefined,null,NaN,Infinity,-Infinity,-1,'0.5',{}])assert.equal(hash(a.creer({niveau,valeur})),hash(a.creer({niveau,valeur:0})));
    assert.equal(hash(a.creer({niveau,valeur:2})),hash(a.creer({niveau,valeur:1})));
    const o=Object.freeze({valeur:.42,niveau,graine:59});const attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9,graine:12})),attendu);
    a.creer({valeur:.91,niveau:1-niveau});assert.equal(hash(b.creer(o)),attendu);assert.equal(hash(a.creer(o)),attendu);
    const m=a.creer(o);m[0].couleur[0]=0;m[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
});
