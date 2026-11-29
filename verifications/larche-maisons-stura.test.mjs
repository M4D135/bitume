import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), formes = new Map();
globalThis.FRender = { forme(nom, triangles) { if (['stura-couverture','stura-pignons','stura-cadre'].includes(nom)) formes.set(nom, triangles); } };
for (const f of ['circuit', 'couverts', 'larche-vinadio-data', 'larche-vinadio', 'larche-vinadio-decor', 'decor']) require('../src/' + f + '.js');
delete globalThis.FRender;
const B = globalThis.BITUME, c = B.larche.creer(210);
const terrain = { sol: (x,z) => 380 + x*.025 - z*.035 };
const sha = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function villages(qualite, neige = false) {
  const maisons = [];
  B.larcheDecor.poser(c, { terrain, qualite, saison:{ id: neige ? 'hiver' : 'ete', neige }, ajouter(proche,loin) {
    if (proche[0]?.architecture === 'haute-stura') maisons.push({proche,loin});
  } });
  return maisons;
}

test('pans, pignons et feuillures instanciés, normales orientées et 42 triangles partagés', () => {
  assert.deepEqual([...formes.values()].map(t => t.length), [20,2,20]);
  for (const triangles of formes.values()) for (const [a,b,c,n,m,k] of triangles) {
    for (const p of [a,b,c]) assert.ok(p.every(v => Number.isFinite(v) && Math.abs(v) <= .5));
    const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
    const croix=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    assert.ok(croix.reduce((s,x,i)=>s+x*n[i],0)>1e-6);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-10); assert.equal(m,n); assert.equal(k,n);
  }
  const couv = formes.get('stura-couverture');
  assert.ok(couv.some(t=>t[3][1]>.3 && t[3][2]>.5)); assert.ok(couv.some(t=>t[3][1]>.3 && t[3][2]<-.5));
});

test('les quatre villages synthétiques conservent leurs solides et empreintes antérieurs', () => {
  // Témoin du commit 922e81f7e, précédant le bâti réel d’Argentera. Les autres quatre groupes
  // sont extraits avant la modification, en retirant les 2 ou 5 premières maisons de ce témoin.
  for (const [qualite,nb,solides,emprises] of [
    ['low',8,'52b8a4cf9bfb43d0563cdf08df3a805806860533a9bca967549155b00294bba4','0ffdac59a80158bd8a72110c20c7cecc08b029719295e5c4b160ff7def929de7'],
    ['high',20,'3e1932ddf7389945669264b6a0dda006460c08c02921f7d3745d4e282b249cc6','2233b46be00cb1ad27d4a70631cca20be04add7a67e1c06b39a494cbc82bbc4d']
  ]) {
    const maisons=villages(qualite); assert.equal(maisons.length,nb);
    const murs=maisons.flatMap(g=>g.proche.filter(o=>o.solidePhysX)).map(o=>({shape:o.shape,p:o.p,s:o.s,r:o.r,solide:o.solidePhysX}));
    assert.equal(murs.length,nb); assert.equal(sha(murs),solides);
    assert.equal(sha(maisons.map(g=>g.proche.filter(o=>o.masqueHerbier||Math.floor(o.mat+.01)===23)
      .map(o=>[o.p[0],o.p[2],o.s[0],o.s[2],o.r[1]]))),emprises);
    for(const g of maisons) {
      assert.deepEqual(g.loin.map(o=>o.partie),['mur','toit','pignons','cheminee']);
      assert.ok(g.proche.length<=38); assert.ok(g.proche.some(o=>o.partie==='menuiserie'));
      assert.ok(g.loin.every(o=>g.proche.includes(o)));
      assert.ok(g.proche.filter(o=>o.partie==='vitrage').every(o=>o.mat===19.1));
    }
    assert.ok(new Set(maisons.map(g=>String(g.proche[0].color))).size>=3);
  }
});

test('la neige couvre les pans en hiver sur les mêmes toits', () => {
  const toits=neige=>villages('high',neige).map(g=>g.loin.find(o=>o.partie==='toit'));
  const ete=toits(false),hiver=toits(true);
  for(let i=0;i<ete.length;i++) {
    assert.equal(ete[i].mat,24);assert.equal(hiver[i].mat,25);
    for(const cle of ['shape','s','p','r']) assert.deepEqual(ete[i][cle],hiver[i][cle]);
  }
});
