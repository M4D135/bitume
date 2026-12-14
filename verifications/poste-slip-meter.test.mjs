import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/slip-meter.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/slip-meter.js' });
const matieres = new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const CY = -.014*Math.cos(Math.PI/4);
const piece = (p,nom) => p.find(v => v.nom === 'poste-slip-meter-'+nom);
const nombre = p => p.reduce((n,v) => n+v.tri.length,0);
const proche = (a,b,tol=1e-10) => assert.ok(Math.abs(a-b)<tol, `${a} ≠ ${b}`);
function charger() {
  const interdit = nom => () => { throw Error('Interdit : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin = Object.freeze({intact:true});
  const c = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:{now:interdit('performance.now')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste['slip-meter'];
}
function verifier(pieces,niveau) {
  const noms = new Set(); let yMin=Infinity, rMax=0, angleMin=Infinity, angleMax=-Infinity, lisses=0;
  assert.ok(pieces.length>0 && pieces.length<=14);
  for (const p of pieces) {
    assert.match(p.nom,/^poste-slip-meter-.+$/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'slip-meter'); assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes = new Map(); let volume=0;
    for (const t of p.tri) {
      assert.equal(t.length,6);
      for (let k=0;k<6;k++) {
        const v=t[k]; assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
        if(k>=3) proche(Math.hypot(...v),1,1e-6);
        else {
          const r=Math.hypot(v[1]-CY,v[2]), a=Math.atan2(v[2],v[1]-CY);
          assert.ok(r>=.014-1e-10 && r<=.025+1e-10);
          assert.ok(a>=-Math.PI/4-1e-10 && a<=Math.PI/4+1e-10);
          assert.ok(v[0]>=-.0038-1e-10 && v[0]<=.00448+1e-10);
          yMin=Math.min(yMin,v[1]);rMax=Math.max(rMax,r);
          angleMin=Math.min(angleMin,a);angleMax=Math.max(angleMax,a);
        }
      }
      const [a,b,c,na,nb,nc]=t, f=cross(sub(b,a),sub(c,a)), area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of [na,nb,nc]) assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale extérieure');
      if(Math.hypot(...sub(na,nb))>1e-6 || Math.hypot(...sub(na,nc))>1e-6) lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let k=0;k<3;k++) {
        const u=JSON.stringify(t[k]),v=JSON.stringify(t[(k+1)%3]);
        const key=u<v?u+'|'+v:v+'|'+u, sens=u<v?1:-1;
        const [compte,somme]=aretes.get(key)||[0,0];aretes.set(key,[compte+1,somme+sens]);
      }
    }
    for(const [compte,somme] of aretes.values()) {assert.equal(compte,2,p.nom+' : arête fermée');assert.equal(somme,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume signé positif');
  }
  assert.ok(lisses>0); proche(yMin,0); proche(rMax,.025); proche(angleMax-angleMin,Math.PI/2);
  assert.ok(nombre(pieces)<=(niveau===1?220:1800));
  assert.equal(nombre(pieces),niveau===1?220:1752);
}
test('module autonome, taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.equal(typeof m.etat,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(m.placement.recul[0],0);assert.equal(m.placement.recul[1],0);
  proche(m.placement.pas,.05);proche(m.placement.rayon,.025);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
});
for(const niveau of [0,1]) test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const m=charger();
  for(const patinage of [-2,-.92,-.42,0,.42,.92,2]) verifier(m.creer({niveau,patinage,temps:.04,graine:17}),niveau);
});
test('oscillation latérale et saturation sans débordement',()=>{
  const m=charger();proche(m.etat({patinage:0}).angle,0);
  const g=m.etat({patinage:-.5,graine:0,temps:0}).angle,d=m.etat({patinage:.5,graine:0,temps:0}).angle;
  assert.ok(g<0&&d>0);assert.notEqual(m.etat({patinage:.5,graine:0,temps:0}).angle,m.etat({patinage:.5,graine:0,temps:1/12}).angle);
  proche(m.etat({patinage:5}).angle,Math.PI/4-.085);proche(m.etat({patinage:-5}).angle,-Math.PI/4+.085);
  for(const niveau of [0,1]) {
    const a=piece(m.creer({niveau,patinage:-.5}),'barre-ambre'), b=piece(m.creer({niveau,patinage:.5}),'barre-ambre');
    assert.ok(a.tri.every(t=>t.slice(0,3).every(v=>v[2]<0)));assert.ok(b.tri.every(t=>t.slice(0,3).every(v=>v[2]>0)));
  }
});
test('pic rouge flash 5 Hz au bon côté, seuil et phase éteinte',()=>{
  const m=charger();assert.equal(m.etat({patinage:.85}).pic,0);assert.equal(m.etat({patinage:-.85}).pic,0);
  for(const niveau of [0,1]) for(const cote of [-1,1]) {
    const nom=cote<0?'pic-gauche':'pic-droite', oppose=cote<0?'pic-droite':'pic-gauche';
    for(const [temps,actif] of [[0,true],[.04,true],[.1,false],[.14,false],[.2,true],[.24,true],[.34,false]]) {
      const o={niveau,patinage:cote*.9,temps}; const e=m.etat(o), p=m.creer(o);
      assert.equal(e.pic,cote);assert.equal(e.flash,actif);
      assert.equal(piece(p,nom).couleur[0],actif?1:.16);assert.equal(piece(p,oppose).couleur[0],.16);
    }
  }
});
test('NaN, infinis, défauts et saison sans incidence sur l’instrument',()=>{
  const m=charger(); const def=hash(m.creer());
  for(const o of [null,false,[],{}, {patinage:NaN,temps:Infinity,graine:NaN,niveau:NaN}, {patinage:Infinity,temps:NaN}, {temps:-1}]) assert.equal(hash(m.creer(o)),def);
  for(const saison of ['printemps','ete','automne','hiver']) for(const niveau of [0,1]) {
    const o={graine:3,niveau,patinage:.5,temps:.02};assert.equal(hash(m.creer({...o,saison,vent:1})),hash(m.creer(o)));
  }
});
test('déterminisme, graines, isolation des créations et options immuables',()=>{
  const m=charger(), autre=charger();
  for(const niveau of [0,1]) for(const graine of [0,1,46,-17,0xffffffff,'ambre','']) {
    const o=Object.freeze({graine,niveau,patinage:.5,temps:.02}); const p=m.creer(o), empreinte=hash(p);
    m.creer({niveau:1-niveau,patinage:-1,temps:.07});assert.equal(hash(m.creer(o)),empreinte);assert.equal(hash(autre.creer(o)),empreinte);
    p[0].couleur[0]=123;p[0].tri[0][0][0]=123;p[0].tri[0][3][0]=123;assert.equal(hash(m.creer(o)),empreinte);
  }
  assert.notEqual(hash(m.creer({graine:0,patinage:.5})),hash(m.creer({graine:1,patinage:.5})));
});
