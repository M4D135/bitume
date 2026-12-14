import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/genet.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/genet.js' });
const graines = [0, 1, 43, 20261214, -17, 0xffffffff, 'genêt', ''];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const budgets = { printemps: [3400, 400], ete: [3040, 400], automne: [3040, 400], hiver: [936, 248] };
const matieres = new Set([26, 27]);
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste.genet?.creer, 'function');
  return {
    contexte,
    creer(options) {
      contexte.optionsDeTest = options;
      try { return vm.runInContext('BITUME.poste.genet.creer(optionsDeTest)', contexte, { timeout: 2000 }); }
      finally { delete contexte.optionsDeTest; }
    }
  };
}

// Une composante fermée a exactement deux incidences orientées par arête.
// Le volume signé de chaque composante, calculé localement, doit être positif.
function verifierVolumes(piece) {
  const sommets=new Map(), aretes=new Map(), parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parents[racine(i)]=racine(v[0].i);
      v.push({i,sens:a<b?1:-1});
    }
  });
  for(const v of aretes.values()){
    assert.equal(v.length,2,piece.nom+' : arête fermée');
    assert.equal(v[0].sens+v[1].sens,0,piece.nom+' : orientation');
  }
  const composants=new Map();
  piece.tri.forEach((t,i)=>{
    const id=racine(i);if(!composants.has(id))composants.set(id,{origine:t[0],volume:0});
    const p=composants.get(id),[a,b,c]=t.slice(0,3).map(v=>sub(v,p.origine));
    p.volume+=dot(a,cross(b,c))/6;
  });
  for(const p of composants.values())assert.ok(p.volume>0,piece.nom+' : volume extérieur');
}

function verifier(pieces,niveau,saison,rayon) {
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  let min=Infinity,max=-Infinity,rad=0,triangles=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-genet-.+$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'genet');
    assert.ok(matieres.has(p.mat));
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);
    triangles+=p.tri.length;
    for(const t of p.tri){
      assert.ok(Array.isArray(t)&&t.length===6);
      for(let i=0;i<6;i++){
        const v=t[i];assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
        if(i<3){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.equal(triangles,budgets[saison][niveau],saison+' : budget fixe');
  assert.ok(triangles<=(niveau===0?3400:400));
  assert.ok(Math.abs(min)<1e-8,'ancrage y=0');
  assert.ok(Math.abs(max-2)<1e-8,'hauteur de 2 m');
  assert.ok(rad<=rayon+1e-8,'rayon couvert par placement');
  assert.ok(lisses>0,'normales interpolées');
  assert.ok([...noms].some(n=>n.includes('-tige')));
  return triangles;
}

test('genêt : autonomie, enveloppe et placement',()=>{
  const {contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['genet','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=contexte.BITUME.poste.genet.placement;
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite)&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(Number.isFinite(p.pas)&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0);
  assert.equal(p.raccord,0);
  verifier(creer(),0,'automne',p.rayon);
  assert.equal(empreinte(creer()),empreinte(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

for(const niveau of [0,1]){
  test('genêt : géométrie, volumes, normales, cotes et budget niveau '+niveau,()=>{
    const {contexte,creer}=charger(),rayon=contexte.BITUME.poste.genet.placement.rayon;
    for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1]){
      verifier(creer({graine,niveau,saison,vent}),niveau,saison,rayon);
    }
  });
}

test('genêt : floraison, gousses et feuilles selon la saison aux deux niveaux',()=>{
  const {creer}=charger();
  const a=(p,nom)=>p.some(q=>q.nom.includes('-'+nom));
  for(const niveau of [0,1])for(const graine of graines){
    const [p,e,o,h]=saisons.map(saison=>creer({graine,niveau,saison}));
    assert.ok(a(p,'jaune')&&a(p,'feuille')&&!a(p,'gousse'));
    assert.ok(!a(e,'jaune')&&a(e,'gousseVerte')&&a(e,'feuille'));
    assert.ok(!a(o,'jaune')&&!a(o,'gousseVerte')&&(a(o,'gousse0')||a(o,'gousse1'))&&a(o,'feuilleRousse'));
    assert.ok(!a(h,'jaune')&&!a(h,'feuille')&&!a(h,'gousseVerte'));
    assert.equal(new Set([p,e,o,h].map(empreinte)).size,4);
  }
});

test('genêt : déterminisme, variété, appels intercalés, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const saison of saisons){
      const variantes=new Set();
      for(const graine of graines){
        const o=Object.freeze({graine,niveau,saison,vent:.5});
        const attendu=empreinte(a.creer(o));variantes.add(attendu);
        a.creer({graine:92,niveau:1-niveau,saison:'hiver',vent:-1});
        assert.equal(empreinte(a.creer(o)),attendu);
        assert.equal(empreinte(b.creer(o)),attendu);
      }
      assert.equal(variantes.size,graines.length);
      const opts={graine:43,niveau,saison};
      assert.notEqual(empreinte(a.creer({...opts,vent:-1})),empreinte(a.creer({...opts,vent:1})));
      assert.equal(empreinte(a.creer({...opts,vent:9})),empreinte(a.creer({...opts,vent:1})));
      assert.equal(empreinte(a.creer({...opts,vent:NaN})),empreinte(a.creer(opts)));
    }
  }
  const defaut=empreinte(a.creer());
  for(const options of [undefined,null,false,0,'genêt',{}])assert.equal(empreinte(a.creer(options)),defaut);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),defaut);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(empreinte(a.creer({niveau})),defaut);
  for(const saison of [undefined,null,'automne','invalide',0])assert.equal(empreinte(a.creer({saison})),defaut);
});

test('genêt : deux créations ne partagent pas de tableaux mutables',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const options={graine:43,niveau,saison:'printemps'},a=creer(options),b=creer(options),attendu=empreinte(b);
    a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(empreinte(b),attendu);
    assert.equal(empreinte(creer(options)),attendu);
  }
});
