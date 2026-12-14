import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/speedometer.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/speedometer.js'});
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['speedometer','temoin']);
  return {poste:contexte.BITUME.poste.speedometer,creer(options){
    contexte.options=options;
    try{return vm.runInContext('BITUME.poste.speedometer.creer(options)',contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}
// Vérifie la fermeture topologique, l'orientation et le volume de chaque composante.
function volumes(piece){
  const aretes=new Map(),sommets=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of aretes){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const v=new Map();
  piece.tri.forEach((tri,i)=>{const k=racine(i);if(!v.has(k))v.set(k,{o:tri[0],s:0});const q=v.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const m of pieces){
    assert.match(m.nom,/^poste-speedometer-.+$/);assert.ok(!noms.has(m.nom));noms.add(m.nom);
    assert.equal(m.groupe,'speedometer');assert.ok(matieres.has(m.mat));
    assert.equal(m.couleur.length,3);assert.ok(m.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(m.tri.length);total+=m.tri.length;
    for(const t of m.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,m.nom+' normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,m.nom+' triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,m.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(m);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?400:3400));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.1)<1e-9);
  assert.ok(Math.abs(min[2]+.05)<1e-9);assert.ok(Math.abs(max[2]-.05)<1e-9);
  assert.ok(min[0]>=-.013-1e-9&&max[0]<=.010+1e-9);
  for(const p of ['carter','lunette','longs','courts','ambre','rouge','aiguille','moyeu'])assert.ok(noms.has('poste-speedometer-'+p));
  return total;
}
const piece=(m,n)=>m.find(p=>p.nom==='poste-speedometer-'+n);
const fraction=p=>(Math.atan2(p[2],p[1]-.05)+3*Math.PI/4)/(3*Math.PI/2);
const rayon=p=>Math.hypot(p[1]-.05,p[2]);
const pointe=m=>piece(m,'aiguille').tri.flatMap(t=>t.slice(0,3)).reduce((a,b)=>rayon(a)>rayon(b)?a:b);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

test('module autonome, placement et limite de taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(hash(creer()),hash(creer({})));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.12,souplesse:0,rayon:.05,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1]){
  test('maillages fermés, normales, cotes et budget LOD '+niveau,()=>{
    const {creer}=charger();for(const t of [0,.31,.6,.8,.9,1,NaN])verifier(creer({niveau,fraction:t}),niveau);
  });
  test('graduations et zones exactes LOD '+niveau,()=>{
    const m=charger().creer({niveau});
    assert.equal(piece(m,'longs').tri.length/8,niveau===1?6:11);assert.equal(piece(m,'courts').tri.length/8,niveau===1?5:30);
    for(const [nom,lo,hi] of [['ambre',.6,.8],['rouge',.9,1]]){
      const pts=piece(m,nom).tri.flatMap(t=>t.slice(0,3));const f=pts.map(fraction);
      proche(Math.min(...f),lo);proche(Math.max(...f),hi);
      const rgb=piece(m,nom).couleur;assert.ok(rgb[0]>rgb[1]&&rgb[1]>rgb[2]);
    }
  });
  test('aiguille bornée et conversion km/h LOD '+niveau,()=>{
    const {creer}=charger();for(const t of [-1,0,.2,.6,.8,.9,1,2])proche(fraction(pointe(creer({niveau,fraction:t}))),Math.min(1,Math.max(0,t)));
    proche(fraction(pointe(creer({niveau,vitesse:120}))),.5);
    proche(fraction(pointe(creer({niveau,vitesse:100,vitesseMax:200}))),.5);
    proche(fraction(pointe(creer({niveau,vitesse:120,vitesseMax:0}))),.5);
    proche(fraction(pointe(creer({niveau,vitesse:NaN,fraction:Infinity}))),0);
  });
}
test('déterminisme, saisons neutres, indépendance de graine et absence de mutation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,fraction:.72});const h=hash(a.creer(o));
    for(const saison of saisons)for(const graine of [0,1,-17,'cadran',NaN,Infinity]){
      assert.equal(hash(a.creer({...o,saison,graine,vent:1})),h);
    }
    a.creer({niveau:1-niveau,fraction:1});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const m=a.creer(o),n=a.creer(o);m[0].couleur[0]=123;m[0].tri[0][0][0]=123;m[0].tri[0][3][0]=123;
    assert.equal(hash(n),h);assert.equal(hash(a.creer(o)),h);
  }
  for(const options of [null,undefined,NaN,0,false,''])assert.equal(hash(a.creer(options)),hash(a.creer()));
  assert.ok(a.creer({niveau:1}).reduce((s,p)=>s+p.tri.length,0)<a.creer().reduce((s,p)=>s+p.tri.length,0));
});
