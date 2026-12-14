import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='icon-anime-flag';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,cotes=true){
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.equal(pieces.length,2);
  for(const p of pieces){
    assert.match(p.nom,/^poste-icon-anime-flag-(mat|panache)$/);assert.equal(p.groupe,nom);
    assert.equal(p.mat,17);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      total++;assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-9);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],'volume fermé, arêtes opposées');
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(lisses>0);assert.equal(total,niveau===1?56:376);assert.ok(total<=(niveau===1?60:500));
  assert.ok(Math.abs(min[1])<1e-12);assert.ok(Math.abs(max[1]-.020)<1e-9);
  if(cotes){assert.ok(Math.abs(max[2]-min[2]-.020)<.00001);assert.ok(Math.abs(max[0]-min[0]-.00076)<1e-10);}
  return total;
}
test('module autonome, placement et deux budgets',()=>{
  const api=charger();assert.equal(api.periode,2.4);assert.equal(api.placement.souplesse,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest)\b|Math\s*\.\s*random/);
  for(const niveau of [0,1])for(const graine of [0,1,46,-17,'drapeau',0xffffffff])for(let i=0;i<16;i++)
    verifier(api.creer({niveau,graine,temps:api.periode*i/16}),niveau);
});
test('mât fixe, onde verticale, attache fixe, boucle et animation en place',()=>{
  const api=charger();for(const niveau of [0,1]){
    const pieces=api.creer({niveau}),mat=empreinte(pieces[0]),initial=empreinte(pieces);
    const tri=pieces[1].tri,refs=tri.map(t=>t.slice()),repos=tri.map(t=>t.slice(0,3).map(v=>v.slice()));
    assert.equal(api.animer(pieces,.6),pieces);assert.equal(empreinte(pieces[0]),mat);assert.notEqual(empreinte(pieces),initial);
    let delta=0;
    for(let i=0;i<tri.length;i++)for(let j=0;j<6;j++){
      assert.equal(tri[i][j],refs[i][j]);
      if(j<3){const p=tri[i][j],r=repos[i][j];assert.equal(p[0],r[0]);assert.equal(p[2],r[2]);
        delta=Math.max(delta,Math.abs(p[1]-r[1]));if(r[2]<=-.009)assert.equal(p[1],r[1]);}
    }
    assert.ok(delta>.0002&&delta<.0022);verifier(pieces,niveau);
    api.animer(pieces,api.periode);assert.equal(empreinte(pieces),initial);
    api.animer(pieces,-api.periode);assert.equal(empreinte(pieces),initial);
  }
});
test('déterminisme, saisons invariantes, paramètres non valides et créations indépendantes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:'ambre',temps:.37}),attendu=empreinte(a.creer(o));
    assert.equal(empreinte(b.creer(o)),attendu);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:99})),attendu);
    const defaut=empreinte(a.creer({niveau}));
    for(const mauvais of [undefined,null,NaN,Infinity,-Infinity,{},[]])
      assert.equal(empreinte(a.creer({niveau,graine:mauvais,temps:mauvais,pixelsParMetre:mauvais})),defaut);
    const p=a.creer(o),q=a.creer(o);a.animer(p,1.1);assert.equal(empreinte(q),attendu);
    assert.equal(empreinte(a.creer(o)),attendu);assert.notEqual(empreinte(a.creer({...o,graine:1})),attendu);
    for(const pixelsParMetre of [800,1600,4000])verifier(a.creer({...o,pixelsParMetre}),niveau,false);
  }
  for(const invalide of [undefined,null,42,'',false,{}])assert.equal(empreinte(a.creer(invalide)),empreinte(a.creer()));
});
test('trait nominal de 2 px : largeur du mât égale à 2/densité',()=>{
  const a=charger();for(const niveau of [0,1])for(const pixelsParMetre of [800,1000,2000,4000]){
    const p=a.creer({niveau,pixelsParMetre})[0],zs=p.tri.flatMap(t=>t.slice(0,3).map(v=>v[2]));
    assert.ok(Math.abs((Math.max(...zs)-Math.min(...zs))*pixelsParMetre-2)<1e-9);
  }
});
