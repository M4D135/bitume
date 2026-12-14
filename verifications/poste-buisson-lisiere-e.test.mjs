import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='buisson-lisiere-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,644,20261214,-17,0xffffffff,'lisière',''];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(c.BITUME.poste).length,2);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>1&&pieces.length<=14);
  const noms=new Set();let haut=0,bas=Infinity,rayon=0,feuilles=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const d=cross(sub(t[1],t[0]),sub(t[2],t[0]));const area=Math.hypot(...d);assert.ok(area>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(d,n)/area>0);}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3)){
        haut=Math.max(haut,v[1]);bas=Math.min(bas,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));
        if(p.nom.includes('limbe')){feuilles++;assert.ok(v[1]>.10,'base ajourée');}
      }
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a;const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}
    }
    for(const e of edges.values())assert.ok(e[0]===2&&e[1]===0,'arête fermée orientée');
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(total(pieces)<=(niveau?250:1750));assert.ok(lisses>0&&feuilles>0);
  assert.ok(haut>=1.48&&haut<=1.75);assert.equal(bas,0);assert.ok(rayon<=1.15);
  assert.ok(pieces.some(p=>p.nom.endsWith('tiges')));
  if(!niveau&&saison==='printemps')assert.ok(pieces.some(p=>p.nom.endsWith('fleurs')));
  if(!niveau&&saison==='ete')assert.ok(pieces.some(p=>p.nom.endsWith('fruits')));
}
test('enveloppe autonome, placement et taille',()=>{
  const b=charger();assert.equal(typeof b.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(b.placement.raccord,0);assert.ok(b.placement.recul[0]>=0&&b.placement.recul[1]>b.placement.recul[0]);
  assert.ok(b.placement.souplesse>=0&&b.placement.souplesse<=1&&b.placement.pas>0&&b.placement.rayon>=1);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('cotes, normales, volumes, saisons et budget LOD '+niveau,()=>{
  const b=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(b.creer({graine,niveau,saison,vent}),niveau,saison);
});
test('déterminisme, diversité, indépendance et valeurs invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'});const p=a.creer(o),empreinte=hash(p);h.add(empreinte);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),empreinte);}
    assert.equal(h.size,graines.length);
  }
  const def=hash(a.creer());for(const o of [null,false,{}, {graine:NaN,vent:Infinity,saison:'inconnue',niveau:'1'}])assert.equal(hash(a.creer(o)),def);
  const p=saisons.map(saison=>a.creer({saison}));assert.equal(new Set(p.map(hash)).size,4);assert.ok(total(p[3])<total(p[2]));
  assert.ok(total(a.creer({niveau:1}))<total(a.creer()));assert.notEqual(hash(a.creer({vent:1})),def);
});
