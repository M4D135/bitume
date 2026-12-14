import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bouquet-feuilles-or-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,355,-17,0x7fffffff,0xffffffff,20261214,'lisière','',42,99];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(MathLocal),Date:interdit('Date'),
    performance:{now:interdit('performance.now')},fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const module=c.BITUME.poste[nom];
  return {module,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifie la fermeture, l'orientation et les composantes indépendantes des limbes.
function volumes(piece){
  const pts=[], ids=new Map(), edges=new Map(), parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,pts.length);pts.push(p);}return ids.get(k);};
  const triangles=piece.tri.map((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
    return v;
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const groupes=new Map();
  triangles.forEach((v,i)=>{
    const k=racine(i);if(!groupes.has(k))groupes.set(k,{ids:new Set(),origine:pts[v[0]],volume:0,tri:0});
    const g=groupes.get(k);v.forEach(x=>g.ids.add(x));g.tri++;
    const [a,b,c]=v.map(x=>sub(pts[x],g.origine));g.volume+=dot(a,cross(b,c))/6;
  });
  for(const g of groupes.values()){
    assert.ok(g.volume>1e-13,'volume positif non plat');
    if(piece.mat===27){
      const v=[...g.ids].map(x=>pts[x]);let diam=0;
      for(const a of v)for(const b of v)diam=Math.max(diam,Math.hypot(...sub(a,b)));
      assert.ok(diam>=.060&&diam<=.091,'limbe de 6 à 9 cm : '+diam);
      assert.ok([8,16,20].includes(g.tri),'maillage de limbe');
    }
  }
  return groupes.size;
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0, feuilles=0, lisses=0, min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set(), teintes=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t, n=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const q of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-7,'normale unitaire');assert.ok(dot(q,n)/aire>1e-8,'normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c]){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        assert.ok(Math.hypot(v[0],v[2])<=.51,'rayon de placement');
      }
    }
    const n=volumes(p);
    if(p.mat===27){feuilles+=n;teintes.add(JSON.stringify(p.couleur));}
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?1400:250));
  assert.equal(total,saison==='hiver'?80:niveau===0?1376:248);
  assert.equal(feuilles,saison==='hiver'?0:niveau===0?60:21);
  assert.equal(teintes.size,saison==='hiver'?0:4);
  assert.ok(Math.abs(min[1])<1e-10&&max[1]>.40&&max[1]<.65,'ancrage et hauteur');
  const largeur=Math.max(max[0]-min[0],max[2]-min[2]);
  assert.ok(largeur>(saison==='hiver'?.65:.74)&&largeur<=.95,'encombrement de 0,9 m : '+largeur);
  return total;
}

test('enveloppe autonome, placement et limite de taille',()=>{
  const {module,creer}=charger(),p=module.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=.49&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({graine:355,niveau:0,saison:'automne',vent:0})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('LOD '+niveau+' : volumes, cotes, normales, saisons et budget',()=>{
  const {creer}=charger();
  for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);
});
test('déterminisme, indépendance et diversité entre graines',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const valeurs=new Set();
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.45});
      const h=hash(a.creer(o));valeurs.add(h);a.creer({graine:66,niveau:1-niveau,saison:'hiver'});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }
    assert.equal(valeurs.size,graines.length);
    const p=a.creer({niveau}),q=a.creer({niveau}),h=hash(q);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);
  }
});
test('valeurs invalides et évolution saisonnière',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const options of [null,false,NaN,'x',{}, {graine:Infinity,saison:'inconnue',niveau:'1',vent:NaN}, {saison:['ete']}])assert.equal(hash(creer(options)),h);
  for(const niveau of [0,1]){
    const saison=saisons.map(saison=>creer({niveau,saison}));
    assert.equal(new Set(saison.map(hash)).size,4);
    assert.equal(hash(saison[0][0]),hash(saison[3][0]),'ramure stable');
    assert.notEqual(hash(creer({niveau,vent:-1})),hash(creer({niveau,vent:1})));
    assert.equal(hash(creer({niveau,vent:42})),hash(creer({niveau,vent:1})));
  }
});
