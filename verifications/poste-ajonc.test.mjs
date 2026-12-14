import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ajonc.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ajonc.js'});
const graines=[0,1,42,20261214,-17,0x7fffffff,0xffffffff,'lande','ajonc',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,creer(options){contexte.optionsDeTest=options;try{return vm.runInContext('BITUME.poste.ajonc.creer(optionsDeTest)',contexte,{timeout:2000});}finally{delete contexte.optionsDeTest;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const cs=new Map();piece.tri.forEach((t,i)=>{
    const k=root(i);if(!cs.has(k))cs.set(k,{o:t[0],v:0});const c=cs.get(k);
    const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of cs.values())assert.ok(c.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,graine,saison,placement){
  const ctx=JSON.stringify({niveau,graine,saison});
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14,ctx);
  const noms=new Set();let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ajonc-.+$/);assert.equal(p.groupe,'ajonc');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),ctx+' NaN/Inf');
        if(i<3){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);minX=Math.min(minX,v[0]);maxX=Math.max(maxX,v[0]);minZ=Math.min(minZ,v[2]);maxZ=Math.max(maxZ,v[2]);assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8,ctx+' rayon');}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,ctx+' normale unitaire');
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,ctx+' triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,ctx+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8,ctx+' sol '+minY);assert.ok(maxY>=1.40&&maxY<=1.68,ctx+' hauteur '+maxY);
  assert.ok(maxX-minX>=1.65&&maxX-minX<=3.0,ctx+' largeur X');assert.ok(maxZ-minZ>=1.55&&maxZ-minZ<=3.0,ctx+' largeur Z');
  assert.ok(compter(pieces)<=(niveau?400:3600),ctx+' budget');assert.ok(noms.has('poste-ajonc-ombre')&&noms.has('poste-ajonc-or0'));
}
test('ajonc : registre, placement et autonomie',()=>{
  const {contexte,creer}=charger(),p=contexte.BITUME.poste.ajonc.placement;
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['ajonc','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0);assert.equal(p.raccord,0);
  assert.equal(hash(creer()),hash(creer({graine:42,niveau:0,saison:'automne'})));
  assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g,''),/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b/);
});
for(const niveau of [0,1])test('ajonc : volumes, cotes, normales et budget niveau '+niveau,()=>{
  const {contexte,creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,graine,saison,contexte.BITUME.poste.ajonc.placement);
});
test('ajonc : floraison et gousses saisonnières, rameaux persistants',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:42,niveau,saison}));
    const fleurs=x=>compter(x.filter(v=>/-(or\d|gorge)$/.test(v.nom)));
    assert.ok(fleurs(p[0])>fleurs(p[2])&&fleurs(p[2])>fleurs(p[3])&&fleurs(p[3])>fleurs(p[1]));
    assert.ok(p[1].some(v=>v.nom.endsWith('-gousse'))&&p[2].some(v=>v.nom.endsWith('-gousse')));assert.ok(!p[0].some(v=>v.nom.endsWith('-gousse'))&&!p[3].some(v=>v.nom.endsWith('-gousse')));
    const vert=x=>x.filter(v=>/-(bois|ombre|vert|pousse|olive)$/.test(v.nom)).map(v=>v.tri);
    for(const x of p)assert.equal(hash(vert(x)),hash(vert(p[0])));
    assert.notEqual(hash(p[0]),hash(p[2]));
  }
});
test('ajonc : graines, repli déterministe, VM indépendante et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'printemps'}),x=a.creer(o),h=hash(x);hashes.add(h);a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);x[0].couleur[0]=99;x[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);}
    assert.equal(hashes.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,saison:'invalide'})),h);
  assert.equal(hash(a.creer({niveau:'1',saison:'__proto__'})),h);assert.notEqual(hash(a.creer({niveau:1})),h);
});
