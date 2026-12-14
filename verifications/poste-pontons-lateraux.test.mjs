import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pontons-lateraux';
const source=readFileSync(new URL('../src/poste/pontons-lateraux.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pontons-lateraux.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b,e=1e-8)=>Math.abs(a-b)<e;
const graines=[0,1,46,20261214,-17,0xffffffff,'carbone',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),
    Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  assert.equal(typeof poste?.creer,'function');
  return {contexte,poste,creer(options){
    contexte.options=options;
    try{return vm.runInContext("BITUME.poste['pontons-lateraux'].creer(options)",contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}
// Vérifie le sens et la fermeture de chaque composante, y compris les anneaux.
function volumes(piece,nb){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      assert.notEqual(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const adj=aretes.get(k);
      if(adj.length)parents[racine(i)]=racine(adj[0].i);
      adj.push({i,sens:a<b?1:-1});
    }
  });
  for(const adj of aretes.values()){
    assert.equal(adj.length,2,'arête fermée');assert.equal(adj[0].sens+adj[1].sens,0,'arête orientée');
  }
  const comp=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=racine(i);
    if(!comp.has(k))comp.set(k,{o:tri[0],v:0});
    const c=comp.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  assert.equal(comp.size,nb,'nombre de volumes');
  for(const {v} of comp.values())assert.ok(v>1e-9,'volume positif');
}
function verifier(pieces,niveau,rayon){
  assert.equal(pieces.length,6);assert.ok(pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pontons-lateraux-(coque|nervures|joints)-(gauche|droite)$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);
    const joint=p.nom.includes('joints'),coque=p.nom.includes('coque'),s=p.nom.endsWith('gauche')?-1:1;
    assert.equal(p.mat,joint?7.25:7.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<.05));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const pts=[];
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=tri;pts.push(a,b,c);
      const n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const nn of [na,nb,nc]){
        assert.ok(proche(Math.hypot(...nn),1,1e-6),'normale unitaire');
        assert.ok(dot(n,nn)/aire>1e-8,'normale extérieure');
      }
      if(na.some((v,i)=>!proche(v,nb[i],1e-5)))lisses++;
    }
    for(const [x,y,z] of pts){assert.ok(y>=-1e-9&&y<.24);assert.ok(s*z>.4);assert.ok(Math.hypot(x,z)<=rayon);}
    volumes(p,coque?1:joint?2:niveau===0?3:2);
    if(coque){
      assert.ok(proche(Math.min(...pts.map(v=>v[0])),-1.4));
      assert.ok(proche(Math.max(...pts.map(v=>v[0])),1.4));
      assert.ok(proche(Math.min(...pts.map(v=>v[1])),0));
      assert.ok(proche(Math.max(...pts.map(v=>v[1])),.224));
      const milieu=pts.filter(v=>Math.abs(v[0])<1e-8);
      assert.ok(milieu.length>0);
      assert.ok(proche(Math.max(...milieu.map(v=>v[2]))-Math.min(...milieu.map(v=>v[2])),.3));
    }
  }
  assert.ok(lisses>0);assert.equal(total,niveau===0?3680:488);assert.ok(total<=(niveau===0?4200:500));
  // Miroir : mêmes sommets, même teinte, orientation inversée correctement.
  for(let i=0;i<3;i++){
    const a=pieces[i],b=pieces[i+3];assert.equal(hash(a.couleur),hash(b.couleur));
    assert.equal(a.tri.length,b.tri.length);
    for(let j=0;j<a.tri.length;j++)for(const [k,l] of [[0,0],[1,2],[2,1],[3,3],[4,5],[5,4]]){
      const v=a.tri[j][k],w=b.tri[j][l];assert.ok(proche(v[0],w[0])&&proche(v[1],w[1])&&proche(v[2],-w[2]));
    }
  }
}
test('registre autonome, taille, placement et valeurs par défaut',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=2*p.rayon&&p.rayon>0);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const h=hash(creer());
  for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{graine:-Infinity},{graine:[]},{niveau:NaN},{niveau:'1'}])assert.equal(hash(creer(o)),h);
});
for(const niveau of [0,1])test('cotes, matières, normales, volumes, budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,poste.placement.rayon);
});
test('déterminisme, saisons et vent sans effet sur une pièce rigide',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:NaN})),h);
      assert.equal(hash(a.creer({...o,vent:1})),h);
    }
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:46,niveau})));
  }
});
test('créations indépendantes, données mutables non partagées',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const o={graine:46,niveau},a=creer(o),b=creer(o),h=hash(b);
    a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);
  }
});
