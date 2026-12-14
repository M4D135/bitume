import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/sector-flag.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/sector-flag.js' });
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-10, String(a)+" ≠ "+String(b));
const matieres = new Set([1.125,7,17]);

function charger() {
  const interdit = n => () => { throw new Error('Dépendance interdite : '+n); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({ intact: true });
  const ctx = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    require:interdit('require'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste['sector-flag'],creer(options){
    ctx.options = options;
    try { return vm.runInContext("BITUME.poste['sector-flag'].creer(options)",ctx,{timeout:1000}); }
    finally { delete ctx.options; }
  }};
}

function verifierPiece(p) {
  const aretes = new Map(); let volume = 0;
  assert.match(p.nom,/^poste-sector-flag-s[123]-(actif|passe|futur|reperes)$/);
  assert.equal(p.groupe,'sector-flag'); assert.ok(matieres.has(p.mat));
  assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(p.tri.length>0);
  const origine = p.tri[0][0];
  for (const t of p.tri) {
    assert.equal(t.length,6);
    for (const v of t) { assert.equal(v.length,3); assert.ok(v.every(Number.isFinite)); }
    const [a,b,c,...ns] = t, face = cross(sub(b,a),sub(c,a)), aire = Math.hypot(...face);
    assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
    for (const n of ns) { assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8); assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure'); }
    volume += dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    for(let i=0;i<3;i++) {
      const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]), cle=a<b?a+'|'+b:b+'|'+a;
      if(!aretes.has(cle))aretes.set(cle,[]);
      aretes.get(cle).push(a<b?1:-1);
    }
  }
  for(const [cle,sens] of aretes) { assert.equal(sens.length,2,p.nom+' : arête ouverte '+cle); assert.equal(sens[0]+sens[1],0); }
  assert.ok(volume>0,p.nom+' : volume orienté');
}
function bornes(p) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(const t of p.tri)for(const v of t.slice(0,3))for(let a=0;a<3;a++){
    min[a]=Math.min(min[a],v[a]);max[a]=Math.max(max[a],v[a]);
  }
  return {min,max};
}
// Rayon selon x passant par le centre du secteur : le futur doit laisser passer.
function couvreCentre(p,z) {
  const signe = (a,b) => (b[2]-a[2])*(.004-a[1])-(b[1]-a[1])*(z-a[2]);
  return p.tri.some(([a,b,c])=>{
    const f=cross(sub(b,a),sub(c,a)); if(Math.abs(f[0])<1e-12)return false;
    const s=[signe(a,b),signe(b,c),signe(c,a)];
    return s.every(v=>v>=-1e-12)||s.every(v=>v<=1e-12);
  });
}

for(const niveau of [0,1])test('sector-flag : volumes, cotes, états et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(let secteur=0;secteur<=4;secteur++) {
    const ps=creer({secteur,niveau}); assert.equal(ps.length,niveau?3:6);
    assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
    for(const p of ps)verifierPiece(p);
    const nb=ps.reduce((s,p)=>s+p.tri.length,0);
    assert.ok(nb<=(niveau?100:800));
    assert.equal(nb,(niveau?[96,76,56,36,36]:[744,716,724,768,768])[secteur]);
    const boitiers=ps.filter(p=>!p.nom.endsWith('reperes'));
    for(let i=1;i<=3;i++) {
      const etat=i===secteur?'actif':i<secteur?'passe':'futur',p=boitiers[i-1],z=(i-2)*.0165;
      assert.equal(p.nom,'poste-sector-flag-s'+i+'-'+etat);
      const {min,max}=bornes(p);
      proche(min[0],0);proche(max[0],.0012);proche(min[1],0);proche(max[1],.008);
      proche(min[2],z-.0075);proche(max[2],z+.0075);
      assert.equal(couvreCentre(p,z),etat!=='futur');
      if(etat==='actif')assert.ok(p.couleur[0]>2*p.couleur[1]&&p.couleur[1]>5*p.couleur[2]);
      if(etat==='passe')assert.ok(Math.max(...p.couleur)-Math.min(...p.couleur)<.02);
    }
    if(!niveau)for(let i=1;i<=3;i++) {
      const r=ps.find(p=>p.nom.endsWith('s'+i+'-reperes'));
      assert.equal(r.tri.length,i*(i>secteur?12:48));
      assert.ok(bornes(r).max[0]<=.00136+1e-10);
    }
  }
});

test('sector-flag : module autonome, placement et limites',()=>{
  const {ctx,poste,creer}=charger();
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['sector-flag','temoin']);
  assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);
  assert.ok(poste.placement.rayon>=.024);assert.equal(poste.placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({secteur:1,niveau:0})));
  for(const v of [undefined,null,NaN,Infinity,-1,5,1.3,'2',{}])assert.equal(hash(creer({secteur:v})),hash(creer()));
  for(const v of [undefined,null,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau:v})),hash(creer()));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});

test('sector-flag : déterminisme, saisons neutres, indépendance des instances',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(let secteur=0;secteur<=4;secteur++){
    const o=Object.freeze({niveau,secteur}), attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-7,'bitume',NaN]){
      assert.equal(hash(a.creer({...o,graine,saison,vent:0.9})),attendu);
      assert.equal(hash(b.creer(o)),attendu);
    }
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(a.creer(o)),attendu);
  }
});
