import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'interrupteur-bascule';
const source = readFileSync(new URL('../src/poste/'+nom+'.js', import.meta.url), 'utf8');
const script = new vm.Script(source);
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-10, `${a} != ${b}`);
const saisons = ['printemps','ete','automne','hiver'];
function charger() {
  const interdit = () => { throw Error('API interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const ctx = vm.createContext({BITUME:{poste:{temoin},temoin}, Math:Object.freeze(math),
    Date:interdit, fetch:interdit, Image:interdit, document:undefined, require:interdit,
    performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste, creer: o => { ctx.options=o; return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:1000}); }};
}
const points = p => p.tri.flatMap(t=>t.slice(0,3));
const trouver = (pieces,suffixe) => pieces.find(p=>p.nom==='poste-'+nom+'-'+suffixe);
const moyen = (p,axe) => {const a=points(p);return a.reduce((s,v)=>s+v[axe],0)/a.length;};
function verifier(pieces,niveau) {
  const noms = new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces) {
    assert.match(p.nom,/^poste-interrupteur-bascule-.+$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom);
    assert.ok([7,7.25,7.375,16,17].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()) {
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-13,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]) assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale inversée');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++) {
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]);
        const cle=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
    }
    for(const [nombre,sens] of aretes.values()){assert.equal(nombre,2,p.nom+' : volume ouvert');assert.equal(sens,0);}
    assert.ok(volume>0,p.nom+' : orientation extérieure');
  }
  assert.ok(total<=(niveau===1?120:900));assert.ok(lisses>0);
  proche(min[0],-.01);proche(max[0],.01);proche(min[2],-.005);proche(max[2],.005);proche(min[1],0);
  assert.ok(max[1]>.003&&max[1]<.007);
  return total;
}
test('module autonome, placement et taille',()=>{
  const {poste,creer}=charger();
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=.02&&p.rayon>=Math.hypot(.01,.005));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, états, budgets et normales LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of [0,46,-17,'ambre',NaN])for(const position of [0,.25,.5,.75,1])for(const pression of [0,.5,1]){
    const pieces=creer({graine,niveau,position,pression});verifier(pieces,niveau);
    const actif=trouver(pieces,'lisere-actif'),veille=trouver(pieces,'lisere-veille');
    assert.equal(Math.sign(moyen(actif,0)),position>=.5?1:-1);
    assert.ok(actif.couleur[0]>.8&&actif.couleur[1]>.2&&actif.couleur[2]<.1);
    assert.ok(moyen(actif,1)<=moyen(veille,1)+1e-10);
  }
});
test('crans opposés et compression progressive indépendante du cadre',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    const a=creer({niveau,etat:false}),b=creer({niveau,etat:true});
    assert.equal(hash(a),hash(creer({niveau,position:0})));assert.equal(hash(b),hash(creer({niveau,position:1})));
    assert.notEqual(hash(a),hash(b));
    const lev=p=>trouver(p,'levier');const angle=p=>{const t=points(lev(p));return Math.max(...t.filter(v=>v[0]>.005).map(v=>v[1]))-Math.max(...t.filter(v=>v[0]<-.005).map(v=>v[1]));};
    assert.ok(angle(a)>.002&&angle(b)<-.002);assert.ok(Math.abs(angle(creer({niveau,position:.5})))<1e-10);
    const essais=[0,.25,.5,.75,1].map(pression=>creer({niveau,etat:true,pression}));
    const hauteurs=essais.map(p=>moyen(lev(p),1));
    assert.ok(hauteurs.every((h,i)=>i===0||h<hauteurs[i-1]));proche(hauteurs[0]-hauteurs[4],.00028);
    assert.ok(essais.every(p=>hash(trouver(p,'cadre'))===hash(trouver(a,'cadre'))));
  }
});
test('déterminisme, saisons sans effet, options robustes et isolation',()=>{
  const {creer}=charger(),autre=charger();
  for(const niveau of [0,1]) {
    const o=Object.freeze({graine:'ambre',niveau,position:.27,pression:.4});const h=hash(creer(o));
    for(const saison of saisons)assert.equal(hash(creer({...o,saison,vent:10})),h);
    assert.equal(hash(autre.creer(o)),h);
    const a=creer(o);a[0].couleur[0]=100;a[0].tri[0][0][0]=100;assert.equal(hash(creer(o)),h);
    assert.notEqual(hash(creer({...o,graine:'graphite'})),h);
    assert.equal(hash(creer({niveau,position:NaN,pression:Infinity,graine:NaN})),hash(creer({niveau})));
    assert.equal(hash(creer({niveau,position:-5,pression:-1})),hash(creer({niveau,position:0,pression:0})));
    assert.equal(hash(creer({niveau,position:5,pression:2})),hash(creer({niveau,position:1,pression:1})));
  }
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
