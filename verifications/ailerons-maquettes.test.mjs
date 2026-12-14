// Ailerons des maquettes montés sur la voiture livrée : mêmes modules et même ordre que le jeu construit.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
const require=createRequire(import.meta.url);
for(const f of ['carene.js','main.js','poste/aileron-avant-a.js','poste/derive-avant-a.js','poste/aileron-arriere-a.js','voiture.js'])require('../src/'+f);
const V=globalThis.BITUME.voiture;
const mesh=nom=>{const f=V.FORMES[nom];assert(f,nom);return f.tri.map(t=>[...t.slice(0,3).map(p=>p.map((v,k)=>v*f.taille[k]+f.centre[k])),...t.slice(3)]);};
const boite=nom=>{const p=mesh(nom).flatMap(t=>t.slice(0,3));return [0,1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))]);};
const dans=(nom,att,tol=.004)=>boite(nom).forEach(([a,b],k)=>assert(Math.abs(a-att[k][0])<tol&&Math.abs(b-att[k][1])<tol,`${nom} ${'xyz'[k]} : ${a.toFixed(4)} → ${b.toFixed(4)}, attendu ${att[k]}`));
test('les ailerons montés sont ceux des maquettes, à leurs cotes',()=>{
  dans('aileron-avant',[[1.723,2.235],[.085,.172],[-.740,.740]]);
  dans('derives-avant',[[1.720,2.240],[.064,.352],[-.752,.752]]);
  dans('derives-arriere',[[-2.270,-1.820],[.625,1.163],[-.5764,.5764]]);
  const [x,y,z]=boite('aileron-arriere');assert(x[0]>-2.27&&x[1]<-1.82&&y[0]>.94&&y[1]<1.163&&Math.abs(z[1]-.5676)<.004,'plans arrière hors de leurs plaques');
});
test('aucun aileron n’entre dans un pneu ni ne dépasse la longueur de la voiture',()=>{
  for(const nom of ['aileron-avant','derives-avant','derives-liseres','aileron-arriere','derives-arriere','ailerons-levres'])for(const t of mesh(nom))for(const p of t.slice(0,3)){
    assert(p.every(Number.isFinite)&&p[0]>-2.3&&p[0]<2.31,nom);
    for(const w of V.ROUES){const l=(w.l??w.largeur??.3)/2,h=Math.hypot(p[0]-w.x,p[1]-w.r);assert(!(h<w.r&&Math.abs(p[2]-w.z)<l),`${nom} dans le pneu x ${w.x} : ${p.map(v=>v.toFixed(3))}`);}
  }
});
test('plans et plaques ont des normales unitaires tournées du côté de leur face',()=>{
  for(const nom of ['aileron-avant','derives-avant','aileron-arriere','derives-arriere']){
    const f=V.FORMES[nom];let envers=0;
    for(const t of f.tri){const p=t.slice(0,3).map(q=>q.map((v,k)=>v*f.taille[k])),u=p[1].map((v,k)=>v-p[0][k]),w=p[2].map((v,k)=>v-p[0][k]);
      const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
      const m=[3,4,5].reduce((s,i)=>s.map((v,k)=>v+t[i][k]/f.taille[k]),[0,0,0]);
      if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]<0)envers++;}
    assert(envers<=f.tri.length*.01,`${nom} : ${envers} faces à l’envers sur ${f.tri.length}`);
  }
});
test('les mâts portent réellement le plan principal arrière',()=>{
  const haut=boite('mat-aileron')[1][1],bas=boite('aileron-arriere')[1][0];assert(haut>=bas&&haut<bas+.06,`mâts à ${haut}, plan à ${bas}`);
});
