import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/brume-vent.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/brume-vent.js' });
const empreinte = s => createHash('sha256').update(Buffer.from(s.instances.buffer)).digest('hex');
const graines = [0, 1, 16, -17, 0xffffffff, 'forêt', ''];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), document: undefined, performance: { now: interdit('performance.now') }
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['brume-vent','temoin']);
  return contexte.BITUME.poste['brume-vent'];
}
function verifier(s, nombre, cx = 0, cz = 0) {
  assert.equal(s.nappes.length, nombre);
  assert.equal(s.stride, 9);
  assert.equal(s.instances.length, nombre*9);
  assert.equal(Object.prototype.toString.call(s.instances), '[object Float32Array]');
  assert.ok(s.instances.every(Number.isFinite));
  for (let i=0; i<nombre; i++) {
    const n=s.nappes[i], p=n.position, t=n.taille, j=i*9;
    assert.equal(p.buffer,s.instances.buffer); assert.equal(t.buffer,s.instances.buffer);
    assert.equal(p.byteOffset,j*4); assert.equal(t.byteOffset,(j+3)*4);
    assert.ok(Math.abs(p[0]-cx)<=s.cote/2+1e-4 && Math.abs(p[2]-cz)<=s.cote/2+1e-4);
    assert.ok(p[1]-t[1]>=.054 && p[1]+t[1]<4.3);
    assert.ok(t[0]>7 && t[0]<25 && t[1]>.35 && t[1]<1.9 && t[2]>2 && t[2]<7);
    assert.ok(n.opacite>=0 && n.opacite<=.13);
    assert.ok(n.phase>=0 && n.phase<=2*Math.PI+1e-6);
    assert.equal(n.angle,s.instances[j+6]); assert.equal(n.opacite,s.instances[j+7]);
  }
}

test('module autonome, bornes, cotes et budget mémoire des instances', () => {
  const {creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  for (const graine of graines) {
    const s=creer({graine}); verifier(s,60);
    for (let i=0;i<60;i++) s.pas(1/30,{vx:12,vz:-4});
    verifier(s,60);
  }
  verifier(creer({nombre:9999,cote:512,x:1000,z:-1000}),192,1000,-1000);
  verifier(creer({nombre:-1}),0);
  verifier(creer({nombre:1}),1);
});

test('déterminisme, saisons sans effet, état indépendant', () => {
  const a=charger(), b=charger(), signatures=new Set();
  for (const graine of graines) {
    const options=Object.freeze({graine}), s=a.creer(options), t=b.creer(options);
    signatures.add(empreinte(s));
    for(let i=0;i<160;i++) {
      const vent={vx:Math.sin(i*.08)*10,vz:Math.cos(i*.04)*4};
      s.pas(.031,vent); a.creer({graine:999}).pas(1,1); t.pas(.031,vent);
    }
    assert.equal(empreinte(s),empreinte(t));
    const ref=empreinte(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver']) assert.equal(empreinte(a.creer({graine,saison})),ref);
    s.instances[0]=123456;
    assert.notEqual(empreinte(s),empreinte(t));
    assert.equal(empreinte(a.creer(options)),ref);
  }
  assert.equal(signatures.size,graines.length);
});

test('dt variable : intégration, advection et rotation cohérentes', () => {
  const {creer}=charger(), a=creer({graine:16}), b=creer({graine:16});
  const vent={vx:4,vz:3}; a.pas(12,vent);
  for(let i=0;i<720;i++) b.pas(1/60,vent);
  for(let i=0;i<a.instances.length;i++) assert.ok(Math.abs(a.instances[i]-b.instances[i])<2e-5);
  const c=creer({graine:16}), d=creer({graine:16});
  const avant=c.nappes[0].position.slice(); c.pas(1,{vx:4,vz:0}); d.pas(1,{vitesse:4,direction:0});
  assert.equal(empreinte(c),empreinte(d));
  assert.ok(c.nappes[0].position[0]-avant[0]>.4);
  assert.ok(c.nappes[0].taille[0]>creer({graine:16}).nappes[0].taille[0]);
});

test('recyclage invisible et continuité sous rafales, sur deux axes', () => {
  const s=charger().creer({graine:'lisière',nombre:90,cote:80});
  let sauts=0;
  for(let i=0;i<2800;i++) {
    const avant=s.instances.slice(), vent=i<1400?{vx:30,vz:18}:{vx:-24,vz:-27};
    s.pas(.01,vent);
    for(let j=0;j<avant.length;j+=9) {
      const saute=Math.abs(avant[j]-s.instances[j])>40 || Math.abs(avant[j+2]-s.instances[j+2])>40;
      if(saute) {
        sauts++;
        assert.ok(avant[j+7]<1e-5 && s.instances[j+7]<1e-5,'recyclage uniquement à opacité quasi nulle');
      }
      assert.ok(Math.abs(avant[j+7]-s.instances[j+7])<.006,'opacité continue');
    }
  }
  assert.ok(sauts>100,'les recyclages ont réellement eu lieu'); verifier(s,90);
});

test('profil volumique doux : positif, compact, sans NaN et nul sous le sol', () => {
  const {creer,densite}=charger(), s=creer({graine:16});
  for(const n of s.nappes) {
    const [x,y,z]=n.position, r=n.taille[0], c=Math.cos(n.angle), t=Math.sin(n.angle);
    const centre=densite(n,x,y,z);
    assert.ok(centre>=0 && centre<=n.opacite+1e-8);
    assert.equal(densite(n,x+1.01*r*c,y,z+1.01*r*t),0);
    const bord=densite(n,x+.999*r*c,y,z+.999*r*t);
    assert.ok(bord>=0 && bord<=4.1e-6*n.opacite);
    assert.equal(densite(n,x,-1,z),0); assert.equal(densite(n,NaN,y,z),0);
    for(let k=0;k<11;k++) {
      const v=densite(n,x+(k/5-1)*r*c,y,z+(k/5-1)*r*t);
      assert.ok(Number.isFinite(v) && v>=0 && v<=n.opacite+1e-8);
    }
  }
});

test('pas réutilise tous les buffers et toutes les nappes', () => {
  const s=charger().creer({nombre:192}), n=s.nappes.slice(), p=n.map(v=>v.position), t=n.map(v=>v.taille), inst=s.instances;
  for(let i=0;i<120;i++) assert.equal(s.pas(1/60,{force:1,direction:i*.1}),inst);
  for(let i=0;i<n.length;i++) {
    assert.equal(s.nappes[i],n[i]); assert.equal(n[i].position,p[i]); assert.equal(n[i].taille,t[i]);
  }
  verifier(s,192);
});

test('entrées hors domaine et vent extrême restent finis', () => {
  const {creer}=charger(), s=creer(), ref=empreinte(s);
  for(const o of [undefined,null,0,{}, {graine:NaN,nombre:Infinity,cote:NaN}]) assert.equal(empreinte(creer(o)),ref);
  for(const dt of [0,-1,NaN,Infinity,undefined]) {s.pas(dt,1); assert.equal(empreinte(s),ref);}
  for(const vent of [NaN,Infinity,null,{}, {vx:NaN,vz:1e300},{vitesse:1e300,direction:1e300}, -1, 999]) {
    s.pas(1,vent); verifier(s,60);
  }
  s.pas(1e300,1); verifier(s,60);
  assert.ok(creer({opacite:0}).nappes.every(n=>n.opacite===0));
});
