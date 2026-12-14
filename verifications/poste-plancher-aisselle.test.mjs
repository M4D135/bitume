import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'plancher-aisselle';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b,e=1e-8) => assert.ok(Math.abs(a-b)<e, `${a} ≠ ${b}`);
const graines = [0,1,163,-17,0xffffffff,'alu','',NaN,Infinity,null];
const saisons = ['printemps','ete','automne','hiver'];
function charger() {
  const interdit = n => () => { throw Error('Interdit : '+n); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin = Object.freeze({intact:true});
  const contexte = vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance')},crypto:{getRandomValues:interdit('crypto')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,creer(options) {
    contexte.optionsDeTest=options;
    try {return vm.runInContext(`BITUME.poste['${nom}'].creer(optionsDeTest)`,contexte,{timeout:2000});}
    finally {delete contexte.optionsDeTest;}
  }};
}

// Arêtes manifold orientées et volume signé positif pour chaque composante.
function verifierVolumes(piece) {
  const aretes=new Map(), sommets=new Map(), parent=piece.tri.map((_,i)=>i);
  function racine(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const l=aretes.get(cle);if(l.length)parent[racine(i)]=racine(l[0][0]);l.push([i,a<b?1:-1]);
    }
  });
  for(const [cle,l] of aretes){assert.equal(l.length,2,`${piece.nom}: arête ${cle}`);assert.equal(l[0][1]+l[1][1],0,`${piece.nom}: orientation ${cle}`);}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=racine(i);if(!volumes.has(k))volumes.set(k,{origine:tri[0],v:0});
    const c=volumes.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of volumes.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return volumes.size;
}

function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-plancher-aisselle-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([18.125,1.125].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});else proche(Math.hypot(...v),1);});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale sortante');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
    }
    assert.equal(verifierVolumes(p),p.mat===18.125?1:12);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?3200:400));
  proche(min[0],-1.75);proche(max[0],1.75);proche(min[2],-.7);proche(max[2],.7);proche(min[1],0);proche(max[1],.0172);
  return total;
}

// Intersection d'une droite verticale avec les surfaces du plancher.
function hauteurs(piece,x,z){
  const hits=[];
  for(const [a,b,c] of piece.tri){
    const u=sub(b,a),v=sub(c,a),d=u[0]*v[2]-u[2]*v[0];if(Math.abs(d)<1e-14)continue;
    const s=((x-a[0])*v[2]-(z-a[2])*v[0])/d,t=(u[0]*(z-a[2])-u[2]*(x-a[0]))/d;
    if(s>=-1e-9&&t>=-1e-9&&s+t<=1+1e-9){const y=a[1]+s*u[1]+t*v[1];if(!hits.some(h=>Math.abs(h-y)<1e-8))hits.push(y);}
  }
  return hits.sort((a,b)=>a-b);
}

test('module autonome, format, placement et limite 14 Ko',()=>{
  const {contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const p=contexte.BITUME.poste[nom].placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>=Math.hypot(1.75,.7));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1]){
  test('maillage fermé, normales, cotes, matières et budget LOD '+niveau,()=>{
    const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
  });
  test('six nervures au pas de 200 mm et deux trous réellement traversants LOD '+niveau,()=>{
    const p=charger().creer({niveau})[0];
    for(let i=0;i<6;i++){
      const z=-.5+i*.2,h=hauteurs(p,.123,z);
      assert.equal(h.length,2);proche(h[1]-h[0],.0032);proche(h[1],.0172);
    }
    for(const z of [-.4,-.2,0,.2,.4]){const h=hauteurs(p,.123,z);assert.equal(h.length,2);proche(h[0],0);proche(h[1],.0032);}
    for(const signe of [-1,1]){
      const z=signe*.62;
      for(const dx of [-.09,0,.09])for(const dz of [-.025,0,.025])assert.equal(hauteurs(p,-1.12+dx,z+dz).length,0,'passage libre');
      for(const x of [-1.30,-.94])assert.equal(hauteurs(p,x,z).length,2,'matière au-delà du trou');
      assert.equal(hauteurs(p,-1.12,signe*.695).length,2,'bord extérieur conservé');
    }
  });
}

test('déterminisme, saisons sans effet, options robustes et créations indépendantes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);
    a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    const p=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),ref);
  }
  const defaut=hash(a.creer());for(const o of [null,false,{},'x',{graine:NaN},{niveau:'1'},{niveau:NaN}])assert.equal(hash(a.creer(o)),defaut);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
