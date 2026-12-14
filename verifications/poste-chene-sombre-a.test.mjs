import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='chene-sombre-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,264,20261214,-17,0x7fffffff,0xffffffff,'chene','forêt',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  const poste=contexte.BITUME.poste[nom];
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.equal(typeof poste?.creer,'function');
  return {poste,contexte,creer(options){
    contexte.optionsDeTest=options;
    try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(optionsDeTest)",contexte,{timeout:3000});}
    finally{delete contexte.optionsDeTest;}
  }};
}
// Mêmes contrôles topologiques que bruyere-v4: arêtes fermées, orientations
// opposées, volume signé positif pour chaque rameau/bouquet indépendant.
function verifierVolumes(piece,lieu){
  const sommets=new Map(),aretes=new Map(),parent=Array.from(piece.tri,(_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parent[racine(i)]=racine(v[0].i);v.push({i,sens});
    }
  });
  for(const v of aretes.values()){
    assert.equal(v.length,2,lieu+' : arête fermée');assert.equal(v[0].sens+v[1].sens,0,lieu+' : arête orientée');
  }
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=racine(i);if(!volumes.has(r))volumes.set(r,{origine:tri[0],v:0});
    const c=volumes.get(r),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of volumes.values())assert.ok(c.v>0,lieu+' : volume extérieur positif');
}
function verifier(pieces,niveau,graine,saison,placement,topologie=true){
  const lieu='LOD '+niveau+', graine '+graine+', '+saison;
  assert.ok(Array.isArray(pieces)&&pieces.length>=2&&pieces.length<=14,lieu);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0,rayon=0;
  for(const p of pieces){
    const desc=lieu+', '+p.nom;
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom),desc);noms.add(p.nom);
    assert.equal(p.groupe,nom,desc);assert.ok([26,27].includes(p.mat),desc);
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1),desc);
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0,desc);
    for(const t of p.tri){
      assert.equal(t.length,6,desc);
      for(let k=0;k<6;k++){
        const v=t[k];assert.ok(v.length===3&&v.every(Number.isFinite),desc+' : NaN/Inf');
        if(k<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,desc+' : normale unitaire');
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,desc+' : triangle dégénéré');
      for(let k=3;k<6;k++)assert.ok(dot(face,t[k])/aire>1e-8,desc+' : normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5||Math.abs(x-t[5][i])>1e-5))lisses++;
    }
    if(topologie)verifierVolumes(p,desc);
  }
  assert.ok(compter(pieces)<=budgets[niveau],lieu+' : budget '+compter(pieces));
  assert.ok(lisses>0,lieu+' : normales interpolées');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-16)<1e-8,lieu+' : sol et hauteur');
  assert.ok(rayon<=placement.rayon,lieu+' : encombrement '+rayon);
  assert.ok(max[0]-min[0]>7&&max[2]-min[2]>7,lieu+' : branches latérales');
  const tronc=pieces.find(p=>p.nom==='poste-'+nom+'-tronc');assert.ok(tronc&&tronc.mat===26,lieu+' : tronc séparé');
  const coupe=tronc.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1]-1.3)<.19);
  if(niveau<2){assert.ok(coupe.length>0,lieu+' : cote à 1,3 m');
    let diam=0;for(const a of coupe)for(const b of coupe)diam=Math.max(diam,Math.hypot(a[0]-b[0],a[2]-b[2]));
    assert.ok(diam>=.55&&diam<=.85,lieu+' : diamètre du tronc '+diam);}
  if(saison!=='hiver')assert.ok(pieces.some(p=>p.mat===27),lieu+' : feuilles');
  return compter(pieces);
}
test('module autonome, placement et taille des fichiers',()=>{
  const {poste,contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);assert.ok(readFileSync(new URL(import.meta.url)).byteLength<=14000);
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0&&p.raccord===0);
  assert.equal(empreinte(creer()),empreinte(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|import|export)\b/);
});
for(const niveau of [0,1,2])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();
  for(const graine of graines)verifier(creer({graine,niveau}),niveau,graine,'automne',poste.placement);
  for(const saison of saisons)for(const vent of [-1,1])verifier(creer({graine:264,niveau,saison,vent}),niveau,264,saison,poste.placement);
});
test('saisons : teintes distinctes, marcescence et couronne hivernale ajourée',()=>{
  const {creer}=charger();
  for(const niveau of [0,1,2]){
    const a=saisons.map(saison=>creer({graine:264,niveau,saison}));
    const teintes=p=>empreinte(p.filter(x=>x.mat===27).map(x=>x.couleur));
    assert.equal(new Set(a.map(teintes)).size,4);
    const bois=p=>p.filter(x=>x.mat===26).reduce((s,x)=>s+x.tri.length,0);
    assert.equal(new Set(a.map(bois)).size,1,'charpente conservée');
    const feuilles=p=>p.filter(x=>x.mat===27).reduce((s,x)=>s+x.tri.length,0);
    assert.ok(feuilles(a[3])<feuilles(a[2])*.4,'feuillage hivernal réduit');
  }
});
test('déterminisme, valeurs hors domaine, vent, réduction et absence de partage mutable',()=>{
  const a=charger(),b=charger(),defaut=empreinte(a.creer());
  for(const options of [null,false,0,'chene',{}, {graine:NaN},{niveau:NaN},{saison:'inconnue'},{vent:Infinity}])assert.equal(empreinte(a.creer(options)),defaut);
  for(const graine of [0,264,-17,'chene']){
    const comptes=[];
    for(const niveau of [0,1,2]){
      const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});
      const p=a.creer(o),e=empreinte(p);comptes.push(compter(p));
      assert.notEqual(empreinte(a.creer({...o,vent:-.4})),e);
      assert.equal(empreinte(b.creer(o)),e);assert.equal(empreinte(a.creer(o)),e);
      p[0].couleur[0]=123;p[0].tri[0][0][0]=123;p[0].tri[0][3][0]=123;
      assert.equal(empreinte(a.creer(o)),e);
    }
    assert.ok(comptes[0]>comptes[1]&&comptes[1]>comptes[2]);
  }
  for(const niveau of [0,1,2])assert.equal(new Set(graines.map(graine=>empreinte(a.creer({graine,niveau})))).size,graines.length);
});
