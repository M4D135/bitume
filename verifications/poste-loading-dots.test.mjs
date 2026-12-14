import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/loading-dots.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/loading-dots.js' });
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,e=1e-10) => assert.ok(Math.abs(a-b)<e, String(a)+' ≠ '+String(b));

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({Math:Object.freeze(math), BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),setTimeout:interdit('setTimeout'),
    performance:Object.freeze({now:interdit('performance.now')})},
  {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['loading-dots','temoin']);
  return contexte.BITUME.poste['loading-dots'];
}

function bornes(p) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const tri of p.tri) for(const v of tri.slice(0,3)) for(let k=0;k<3;k++) {
    min[k]=Math.min(min[k],v[k]); max[k]=Math.max(max[k],v[k]);
  }
  return {min,max,centre:min.map((v,k)=>(v+max[k])/2)};
}

function verifier(pieces,niveau) {
  assert.equal(pieces.length,3);
  let total=0;
  for(const [i,p] of pieces.entries()) {
    assert.equal(p.nom,'poste-loading-dots-point-'+(i+1));
    assert.equal(p.groupe,'loading-dots');
    assert.equal(p.mat,17);
    assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.couleur[0]>p.couleur[1]&&p.couleur[1]>p.couleur[2]);
    const {min,max,centre}=bornes(p);
    proche(max[1]-min[1],.006); proche(max[2]-min[2],.006);
    proche(max[0]-min[0],.0026); proche(centre[0],0); proche(centre[2],(i-1)*.01);
    assert.ok(min[1]>=-1e-12&&max[1]<=.0085+1e-12);
    let volume=0, lisses=0;
    const aretes=new Map();
    for(const tri of p.tri) {
      assert.equal(tri.length,6);
      for(const v of tri) {assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns) {proche(Math.hypot(...n),1,1e-6); assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,k)=>Math.abs(v-ns[1][k])>1e-6)) lisses++;
      volume+=dot(sub(a,centre),cross(sub(b,centre),sub(c,centre)))/6;
      for(let k=0;k<3;k++) {
        const u=JSON.stringify(tri[k]),v=JSON.stringify(tri[(k+1)%3]);
        const cle=u<v?u+'|'+v:v+'|'+u, sens=u<v?1:-1;
        const [n,s]=aretes.get(cle)||[0,0]; aretes.set(cle,[n+1,s+sens]);
      }
    }
    assert.ok(lisses>0&&volume>0);
    for(const [n,s] of aretes.values()) {assert.equal(n,2);assert.equal(s,0);}
    total+=p.tri.length;
  }
  assert.equal(total,niveau===1?48:360);
  assert.ok(total<=(niveau===1?50:400));
}

test('loading-dots : module autonome, placement et taille',()=>{
  const p=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:.030,souplesse:0,rayon:.014,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1]) test('loading-dots : cotes, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();
  for(let tempsMs=0;tempsMs<900;tempsMs+=25) verifier(p.creer({niveau,tempsMs}),niveau);
});

test('loading-dots : vague et luminosité décalées de 150 ms',()=>{
  const p=charger(), hauteur=(t,i)=>bornes(p.creer({tempsMs:t})[i]).centre[1];
  for(let i=0;i<3;i++) {
    const debut=i*150, pic=debut+225;
    proche(hauteur(debut,i),.003); proche(hauteur(pic,i),.0055); proche(hauteur(debut+450,i),.003);
    assert.ok(hauteur(debut+100,i)<hauteur(pic,i)&&hauteur(pic+100,i)<hauteur(pic,i));
    const avant=p.creer({tempsMs:debut})[i].couleur, apres=p.creer({tempsMs:pic})[i].couleur;
    assert.ok(apres.every((v,k)=>v>avant[k]));
    for(let t=0;t<900;t+=25) {
      proche(hauteur(t+i*150,i),hauteur(t,0));
      const a=p.creer({tempsMs:t+i*150})[i].couleur,b=p.creer({tempsMs:t})[0].couleur;
      a.forEach((v,k)=>proche(v,b[k]));
    }
  }
});

test('loading-dots : période, raccord doux et secondes explicites',()=>{
  const p=charger();
  for(const niveau of [0,1]) for(const tempsMs of [0,1,75,225,475,899]) {
    const a=hash(p.creer({niveau,tempsMs}));
    assert.equal(hash(p.creer({niveau,tempsMs:tempsMs+900})),a);
    assert.equal(hash(p.creer({niveau,tempsMs:tempsMs-900})),a);
    const a2=p.creer({niveau,tempsMs}),b=p.creer({niveau,temps:tempsMs/1000});
    a2.forEach((piece,i)=>proche(bornes(piece).centre[1],bornes(b[i]).centre[1]));
  }
  const a=p.creer({tempsMs:899.999}),b=p.creer({tempsMs:.001});
  a.forEach((piece,i)=>proche(bornes(piece).centre[1],bornes(b[i]).centre[1],1e-8));
  assert.equal(hash(p.creer({tempsMs:225,temps:0})),hash(p.creer({tempsMs:225})));
});

test('loading-dots : déterminisme, saisons sans effet, options robustes et isolation',()=>{
  const a=charger(),b=charger(), defaut=hash(a.creer());
  for(const o of [undefined,null,0,false,'',{}, {tempsMs:NaN,temps:Infinity}]) assert.equal(hash(a.creer(o)),defaut);
  for(const niveau of [0,1]) {
    const options=Object.freeze({niveau,tempsMs:275,graine:57,saison:'automne'}), h=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver']) for(const graine of [0,57,'ambre',NaN])
      assert.equal(hash(a.creer({...options,saison,graine,vent:10})),h);
    assert.equal(hash(b.creer(options)),h);
    for(const tempsMs of [Number.MAX_VALUE,-Number.MAX_VALUE,NaN,Infinity,-Infinity]) verifier(a.creer({niveau,tempsMs}),niveau);
    const x=a.creer(options),y=a.creer(options);
    x[0].couleur[0]=0; x[0].tri[0][0][0]=42; x[0].tri[0][3][0]=42;
    assert.equal(hash(y),h);assert.equal(hash(a.creer(options)),h);
  }
});
