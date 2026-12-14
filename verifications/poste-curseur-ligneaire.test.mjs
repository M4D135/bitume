import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='curseur-ligneaire';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const mats=new Set([16,17,1.125,7.375]);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,`${a} ≠ ${b}`);
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,
    Image:interdit,require:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin); assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer:o=>{c.options=o; try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,c,{timeout:2000});}finally{delete c.options;}}};
}
const piece=(p,n)=>p.find(x=>x.nom===`poste-${nom}-${n}`);
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
function bornes(p){const a=points(p);return [0,1,2].map(i=>[Math.min(...a.map(v=>v[i])),Math.max(...a.map(v=>v[i]))]);}
function verifier(pieces,niveau,position){
  assert.ok(pieces.length<=14 && pieces.length>=3);
  assert.ok(compter(pieces)<=(niveau?180:1600));
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-curseur-ligneaire-/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.ok(mats.has(p.mat)); assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const aretes=new Map(); let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a));
      const aire=Math.hypot(...f); assert.ok(aire>1e-13,`${p.nom}: triangle dégénéré`);
      for(const n of ns){proche(Math.hypot(...n),1,1e-6); assert.ok(dot(f,n)/aire>0,`${p.nom}: normale orientée`);}
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const k=JSON.stringify(t[i]),l=JSON.stringify(t[(i+1)%3]);
        const cle=k<l?k+'|'+l:l+'|'+k, s=aretes.get(cle)||[0,0];
        s[0]++;s[1]+=k<l?1:-1;aretes.set(cle,s);
      }
    }
    assert.ok(volume>0,`${p.nom}: volume extérieur`);
    for(const s of aretes.values())assert.deepEqual(s,[2,0],`${p.nom}: arête fermée orientée`);
  }
  const rail=bornes(piece(pieces,'corps')), sph=bornes(piece(pieces,'sphere'));
  proche(rail[2][0],-.06); proche(rail[2][1],.06); proche(rail[1][0],0);
  for(const b of sph)proche(b[1]-b[0],.008);
  proche((sph[2][0]+sph[2][1])/2,-.056+.112*position);
  assert.ok(sph[1][0]>=0);
  const crans=pieces.filter(p=>p.nom.endsWith('-seuils')||p.nom.endsWith('-declic'));
  assert.equal(compter(crans),6*(niveau?8:28));
  for(let i=0;i<6;i++){
    const z=-.056+.112*i/5;
    assert.ok(crans.some(p=>points(p).some(v=>Math.abs(v[2]-z-.00044)<1e-10)));
  }
  if(position===0)assert.equal(piece(pieces,'progression'),undefined);
  else if(position>1e-4)proche(bornes(piece(pieces,'progression'))[2][1],-.056+.112*position);
}
test('registre, autonomie, taille et placement',()=>{
  const {c}=charger(); assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.ok(Buffer.byteLength(source)<=14000);
  const p=c.BITUME.poste[nom].placement;
  assert.ok(p.pas>0&&p.rayon>=.06&&p.souplesse===0&&p.raccord===0);
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|importScripts)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();
  for(const position of [...Array.from({length:101},(_,i)=>i/100),.00001,.99999,.2-1e-7,.4+1e-7]){
    verifier(creer({niveau,position}),niveau,position);
  }
});
test('six crans, compression locale progressive et retour élastique',()=>{
  const {creer}=charger();
  for(const niveau of [0,1])for(let i=0;i<=5;i++){
    const position=i/5, z=-.056+.112*position;
    const haute=(pression)=>Math.max(...points(piece(creer({niveau,position,pression}),'corps')).filter(v=>Math.abs(v[2]-z)<1e-8).map(v=>v[1]));
    // Sans pression, les sections centrales ne sont pas subdivisées : hauteur nominale.
    const libre=.00235; const demi=haute(.5), plein=haute(1);
    proche(libre-plein,.0008*.00235/.0025); proche(libre-demi,(libre-plein)/2);
    const a=creer({niveau,position,pression:0}); assert.ok(!piece(a,'declic'));
    const b=creer({niveau,position,pression:1}); assert.ok(piece(b,'declic'));
    proche(bornes(piece(a,'sphere'))[1][0]-bornes(piece(b,'sphere'))[1][0],.0008);
    assert.ok(!piece(creer({niveau,position:.1,pression:1}),'declic'));
  }
});
test('déterminisme, saisons neutres, repli et isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,position:.6,pression:.7,graine:42}); const h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,1,'ambre',NaN,Infinity]){
      assert.equal(hash(a.creer({...o,saison,graine,vent:1})),h);
    }
    assert.equal(hash(b.creer(o)),h); a.creer({niveau:1-niveau,position:.9});assert.equal(hash(a.creer(o)),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
    assert.equal(hash(a.creer({niveau,position:NaN,pression:Infinity})),hash(a.creer({niveau})));
    assert.equal(hash(a.creer({niveau,position:-5,pression:-1})),hash(a.creer({niveau,position:0,pression:0})));
    assert.equal(hash(a.creer({niveau,position:5,pression:8})),hash(a.creer({niveau,position:1,pression:1})));
  }
  assert.equal(hash(a.creer(null)),hash(a.creer()));
});
