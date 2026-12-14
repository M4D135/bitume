import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const nom='rocher-mousse-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const contexte={BITUME:{poste:{}}};
runInNewContext(source,contexte);
const poste=contexte.BITUME.poste[nom];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);

test('enveloppe autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/Math\.random|\bDate\b|\bdocument\b|\bfetch\b|\brequire\b|\bimport\b/);
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;
  assert.ok(recul.length===2&&recul[0]>=rayon&&recul[1]>=recul[0]);
  assert.ok(pas>2*rayon&&souplesse===0&&rayon>=.7&&raccord===0);
});

test('budgets, cotes, normales et volumes sur 256 graines aux deux LOD',()=>{
  const max=[0,0];
  for(const niveau of [0,1])for(let graine=0;graine<256;graine++){
    const pieces=poste.creer({graine,niveau,saison:saisons[graine%4]});
    const compte=total(pieces);max[niveau]=Math.max(max[niveau],compte);
    assert.ok(compte>0&&compte<=[1300,200][niveau],`budget ${niveau}/${graine}: ${compte}`);
    assert.ok(pieces.length<=14&&pieces.some(p=>p.mat===27)&&pieces.some(p=>p.mat===23));
    const noms=new Set();let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for(const piece of pieces){
      assert.ok(piece.nom.startsWith('poste-'+nom+'-')&&!noms.has(piece.nom));noms.add(piece.nom);
      assert.equal(piece.groupe,nom);assert.ok([23,27].includes(piece.mat));
      assert.ok(piece.couleur.length===3&&piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      const aretes=new Map();let volume=0;
      for(const tri of piece.tri){
        assert.equal(tri.length,6);
        for(const v of tri)assert.ok(v.length===3&&v.every(Number.isFinite));
        const [a,b,c,...ns]=tri, face=cross(sub(b,a),sub(c,a));
        assert.ok(Math.hypot(...face)>1e-10,`triangle dégénéré ${graine}/${niveau}/${piece.nom}`);
        for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(n,face)>0);}
        volume+=dot(a,cross(b,c))/6;
        for(const [u,v] of [[a,b],[b,c],[c,a]]){
          const x=u.join(','),y=v.join(','),k=x<y?x+'|'+y:y+'|'+x;
          const e=aretes.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(k,e);
        }
        for(const [x,y,z] of [a,b,c]){
          xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
          assert.ok(Math.hypot(x,z)<=poste.placement.rayon,`rayon ${graine}/${niveau}`);
        }
      }
      assert.ok(volume>0,`volume ${piece.nom}`);
      for(const [n,s] of aretes.values())assert.ok(n===2&&s===0,`arête ${graine}/${niveau}/${piece.nom}: ${n},${s}`);
    }
    assert.ok(Math.abs(xmax-xmin-1.4)<.02);
    assert.ok(ymin<-.45&&ymin>-.60&&ymax>.45&&ymax<.65);
  }
  console.log('Maxima N0/N1 :',max.join(' / '));
});

test('saisons : pierre inchangée et mousse différenciée, automne par défaut',()=>{
  for(const niveau of [0,1]){
    const p=saisons.map(saison=>poste.creer({graine:46,niveau,saison}));
    assert.equal(JSON.stringify(poste.creer({graine:46,niveau})),JSON.stringify(p[2]));
    assert.equal(JSON.stringify(poste.creer({graine:46,niveau,saison:'inconnue'})),JSON.stringify(p[2]));
    const mineraux=p.map(a=>JSON.stringify(a.filter(v=>v.mat===23)));
    assert.equal(new Set(mineraux).size,1);
    assert.equal(new Set(p.map(a=>JSON.stringify(a.filter(v=>v.mat===27).map(v=>v.couleur)))).size,4);
  }
});

test('déterminisme, diversité des graines et indépendance des appels',()=>{
  for(const niveau of [0,1]){
    const options={graine:'lisière',niveau,saison:'hiver'};
    const p=poste.creer(options), attendu=JSON.stringify(p);
    assert.equal(JSON.stringify(poste.creer(options)),attendu);
    assert.notEqual(JSON.stringify(poste.creer({...options,graine:'autre'})),attendu);
    p[0].tri[0][0][0]=999;p[0].couleur[0]=999;
    assert.equal(JSON.stringify(poste.creer(options)),attendu);
    assert.ok(total(poste.creer({graine:46,niveau:0}))>total(poste.creer({graine:46,niveau:1})));
  }
});
