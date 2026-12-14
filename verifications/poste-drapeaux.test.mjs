import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/drapeaux.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/drapeaux.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['drapeaux','temoin']);
  return ctx.BITUME.poste.drapeaux;
}
function verifier(piece){
  const edges=new Map(); let volume=0;
  for(const tri of piece.tri){
    assert.equal(tri.length,6);
    for(const v of tri) {assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=tri, face=cross(sub(b,a),sub(c,a)), area=Math.hypot(...face);
    assert.ok(area>1e-12,piece.nom+' dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/area>1e-8,piece.nom+' normale inversée');}
    volume+=dot(a,cross(b,c))/6;
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      const x=JSON.stringify(p),y=JSON.stringify(q),k=x<y?x+'|'+y:y+'|'+x;
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(k,e);
    }
  }
  for(const [count,sens] of edges.values()){assert.equal(count,2,piece.nom+' arête ouverte');assert.equal(sens,0,piece.nom+' orientation');}
  assert.ok(volume>0,piece.nom+' volume extérieur');
}
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
const cotes=p=>{const ps=points(p);return [0,1,2].map(i=>[Math.min(...ps.map(q=>q[i])),Math.max(...ps.map(q=>q[i]))]);};
const toiles=ps=>ps.filter(p=>p.mat===29.125&& !p.nom.endsWith('drisses'));
const total=ps=>ps.reduce((s,p)=>s+p.tri.length,0);

test('registre autonome, taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  const p=m.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|require|Image|import|export|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('LOD '+niveau+' : géométrie fermée, cotes, normales et budget',()=>{
  const m=charger();
  for(const graine of [0,7,-17,'rafale',0xffffffff])for(const vent of [0,.15,.5,1])for(const phase of [0,1.7,4.2]){
    const ps=m.creer({graine,niveau,vent,phase});
    assert.ok(ps.length<=14&&ps.length>0);assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
    assert.equal(toiles(ps).length,3);assert.equal(new Set(toiles(ps).map(p=>JSON.stringify(p.couleur))).size,3);
    assert.ok(total(ps)<=(niveau?500:3600));
    for(const p of ps){assert.match(p.nom,/^poste-drapeaux-.+$/);assert.equal(p.groupe,'drapeaux');assert.ok(matieres.has(p.mat));
      assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));verifier(p);
      for(const q of points(p)){assert.ok(q[1]>=-1e-8&&q[1]<=8+1e-8);assert.ok(Math.hypot(q[0],q[2])<=m.placement.rayon);}
    }
    const mats=ps.find(p=>p.nom.endsWith('mats')), bounds=cotes(mats);
    assert.equal(bounds[1][0],0);assert.equal(bounds[1][1],8);
    for(const [i,p] of toiles(ps).entries()){
      const [x,y]=cotes(p);assert.ok(Math.abs(x[0]-((i-1)*3.5+.088))<.012);assert.ok(y[1]>=7.78&&y[1]<=8);
      assert.ok(points(p).some(q=>Math.abs(q[0]-((i-1)*3.5+.088))<.006&&Math.abs(q[1]-7.79)<.006));
      if(vent===0){assert.ok(x[1]-x[0]<.55);assert.ok(y[1]-y[0]>2.5);}
      if(vent===1){assert.ok(x[1]-x[0]>1.9);assert.ok(y[1]-y[0]<1.95);}
    }
  }
});
test('déterminisme, phases, saisons non végétales et options hors domaine',()=>{
  const m=charger(), m2=charger();
  const o=Object.freeze({graine:'vent',niveau:0,vent:.81,phase:1.9});const h=hash(m.creer(o));
  m.creer({graine:4,niveau:1,vent:0});assert.equal(hash(m.creer(o)),h);assert.equal(hash(m2.creer(o)),h);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(m.creer({...o,saison})),h);
  assert.notEqual(hash(m.creer({...o,graine:2})),h);assert.notEqual(hash(m.creer({...o,phase:2.1})),h);
  assert.notEqual(hash(m.creer({...o,vent:0})),h);assert.ok(total(m.creer({...o,niveau:1}))<total(m.creer(o)));
  assert.equal(hash(m.creer({vent:NaN,phase:Infinity,graine:{}})),hash(m.creer()));
  assert.equal(hash(m.creer({vent:-1})),hash(m.creer({vent:0})));assert.equal(hash(m.creer({vent:8})),hash(m.creer({vent:1})));
  assert.equal(hash(m.creer(null)),hash(m.creer()));
  assert.equal(hash(m.creer({vent:0,phase:2.7})),hash(m.creer({vent:0,phase:0})));
  assert.ok(Math.abs(total(m.creer({niveau:0}))-3588)<1e-8);assert.equal(total(m.creer({niveau:1})),492);
  const a=m.creer(o),b=m.creer(o);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(m.creer(o)),h);
});
