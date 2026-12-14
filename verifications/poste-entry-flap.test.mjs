import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/entry-flap.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/entry-flap.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['entry-flap'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
const boite=points=>[0,1,2].map(i=>[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))]);
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const s=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=s[k],b=s[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);const v=edges.get(key);
      if(v.length)parents[root(i)]=root(v[0].i);v.push({i,sens:a<b?1:-1});
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0].sens+e[1].sens,0,piece.nom+' arête orientée');}
  const comps=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' volume extérieur positif');
}
function verifier(pieces,niveau,angle){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>0);
  const noms=new Set();let nb=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-entry-flap-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'entry-flap');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);
      for(const n of t.slice(3)){near(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(nb,niveau===0?796:100);assert.ok(lisses>0);
  const all=pieces.flatMap(points),b=boite(all);near(b[1][0],0);assert.ok(b[1][1]<.16);
  assert.ok(all.every(p=>Math.hypot(p[0],p[2])<=.145+1e-9));
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const volet=pieces.find(p=>p.nom.endsWith('-volet'));
  const local=points(volet).map(([x,y,z])=>[c*(x+.075)+s*(y-.049),-s*(x+.075)+c*(y-.049),z]);
  const bounds=boite(local);
  near(bounds[0][0],0);near(bounds[0][1],.150);near(bounds[2][0],-.100);near(bounds[2][1],.100);
  near(bounds[1][0],-.003);near(bounds[1][1],.003);
  const cadre=boite(points(pieces.find(p=>p.nom.endsWith('-cadre'))));
  near(cadre[0][0],-.087);near(cadre[0][1],.087);near(cadre[2][0],-.112);near(cadre[2][1],.112);
  // La bouche reste vide : le cadre ne traverse jamais son ouverture centrale.
  assert.ok(pieces.find(p=>p.nom.endsWith('-cadre')).tri.every(t=>{const c=[0,1,2].map(i=>(t[0][i]+t[1][i]+t[2][i])/3);return Math.abs(c[0])>=.076||Math.abs(c[2])>=.100;}));
  return nb;
}
test('entry-flap : registre isolé, placement, autonomie et taille',()=>{
  const {ctx}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['entry-flap','temoin']);
  const p=ctx.BITUME.poste['entry-flap'].placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.pas>0&&p.recul[0]<=p.recul[1]&&p.rayon>=.142);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('entry-flap : volumes, normales, cotes, budget et débattement LOD '+niveau,()=>{
  const {creer}=charger();for(let angle=0;angle<=45;angle+=2.5)verifier(creer({niveau,angle,graine:46}),niveau,angle);
});
test('entry-flap : angles bornés, cadre fixe et bielle de longueur constante',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const c=a=>creer({niveau,angle:a});assert.equal(hash(c(-100)),hash(c(0)));assert.equal(hash(c(99)),hash(c(45)));assert.equal(hash(c(NaN)),hash(c(22.5)));assert.equal(hash(c(Infinity)),hash(c(22.5)));assert.equal(hash(c('45')),hash(c(22.5)));
    assert.notEqual(hash(c(0)),hash(c(45)));const fixe=p=>p.find(x=>x.nom.endsWith('-cadre'));assert.equal(hash(fixe(c(0))),hash(fixe(c(45))));
    // Longueur maximale entre deux points de la bielle rigide : constante pendant le mouvement.
    const diam=p=>{const q=points(p.find(x=>x.nom.endsWith('-bielle')));let d=0;for(const a of q)for(const b of q)d=Math.max(d,Math.hypot(...sub(a,b)));return d;};
    const d=diam(c(0));for(let angle=0;angle<=45;angle+=2.5)near(diam(c(angle)),d,1e-7);
  }
});
test('entry-flap : saisons neutres, graines et appels déterministes, options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const ref=hash(a.creer({niveau,angle:22.5}));
    for(const graine of [0,46,-17,'',0xffffffff,'capot',NaN,Infinity,null])for(const saison of ['printemps','ete','automne','hiver']){
      const o=Object.freeze({niveau,angle:22.5,graine,saison,vent:.7});a.creer({angle:0});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    }
  }
  for(const o of [undefined,null,false,0,'volet',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('entry-flap : deux créations ne partagent pas de tableaux mutables',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
