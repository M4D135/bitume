import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/herbe-gpu.js';

test('tuiles : conserver les lames dans le champ, écarter les pieds masqués et la moitié derrière la caméra', () => {
  const s={y:0,normal:[0,1,0],color:[.1,.3,.1]};
  const map=BITUME.herbeGPU.clipmap({surfaceHerbe:(x,z)=>x<0?null:s},()=>{});
  for(let k=0;k<34;k++) map.maj(0,0);
  // Projection x/z, cône vers -Z, plan proche 1 m.
  const vp=[1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-2,0];
  const liste=new Int32Array(16000), n=map.visibles({oeil:[0,0,0],vp},true,liste);
  const t=new Set();
  for(let i=0;i<n;i+=4){assert.ok(liste[i]>=0);assert.ok(liste[i+1]<=8);t.add(`${liste[i]},${liste[i+1]},${liste[i+2]}`);}
  assert(t.has('0,-16,10')); assert(t.has('16,-64,0')); assert(n*16<65536);
});

test('clipmap : ancrage sur la surface masquée, bandes sans doublons et cut de caméra', () => {
  const cellules = new Map(), echantillons = new Map();
  const decor = {
    surfaceHerbe(x,z,s) {
      const a=Math.floor(x/.45), b=Math.floor(z/.45);
      const cle=a+','+b, y=x*.3+z*.05;
      const valide=(a+b)%5!==0;
      echantillons.set(cle,valide?y:null);
      return valide ? Object.assign(s,{y, normal:[0,1,0], color:[.2,.4,.3]}) : null;
    }, ecologie:{echantillonner(x,z,h){h.herbe=.75;return h;}}
  };
  const clip=BITUME.herbeGPU.clipmap(decor,(px,pz,w,h,data)=>{
    assert.ok(px>=0 && pz>=0 && px+w<=256 && pz+h<=256);
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const n=8*(j*w+i);
      cellules.set((pz+j)*256+px+i,data[n+7]===0?null:data[n]);
    }
  });
  function comparer(r) {
    for(let b=r[1];b<r[3];b++) for(let a=r[0];a<r[2];a++){
      const y=echantillons.get(a+','+b), valeur=cellules.get((b&255)*256+(a&255));
      if(y===null) assert.equal(valeur,null); else assert.ok(Math.abs(valeur-y)<.001);
    }
  }
  let r;
  for(let k=0;k<35;k++) r=clip.maj(-.125,-.125);
  assert.equal(clip.echantillons,0); assert.deepEqual([...r],[-129,-129,127,127]); comparer(r);
  r=clip.maj(.9,.45); assert.equal(clip.echantillons,256*5-3*2); comparer(r);
  // cut de caméra : la case de l'œil et ses 16 voisines de chaque côté d'abord, puis la croissance de l'image
  r=clip.maj(-3000,9000); comparer(r);
  const cx=Math.floor(-3000/.45), cz=Math.floor(9000/.45);
  assert.ok(r[0]<=cx-16 && r[1]<=cz-16 && r[2]>=cx+16 && r[3]>=cz+16, 'graine absente');
  assert.ok(clip.echantillons>=1024 && clip.echantillons<=2*3072, 'budget dépassé : '+clip.echantillons);
});

// Portée de l'herbe valide devant l'œil : minimum, sur ±54° autour de la vue (demi-angle horizontal d'une image 16/9
// à 75° de champ), de la distance jusqu'au bord du rectangle, bornée à 55 m (la bande la plus lointaine).
const DEMI=Math.atan(Math.tan(75*Math.PI/360)*16/9);
function portee(r,x,z,fx,fz){
  const P=.45, cx=x/P, cz=z/P; let pire=256*.215;
  if(cx<r[0]||cx>=r[2]||cz<r[1]||cz>=r[3]) return 0;
  for(let a=-54;a<=54;a+=6){
    const t=Math.atan2(fz,fx)+a*Math.PI/180, dx=Math.cos(t), dz=Math.sin(t); let d=Infinity;
    if(dx>1e-9)d=Math.min(d,(r[2]-cx)/dx); else if(dx<-1e-9)d=Math.min(d,(r[0]-cx)/dx);
    if(dz>1e-9)d=Math.min(d,(r[3]-cz)/dz); else if(dz<-1e-9)d=Math.min(d,(r[1]-cz)/dz);
    pire=Math.min(pire,d*P);
  }
  return pire;
}
const plat={surfaceHerbe:(x,z,s)=>Object.assign(s,{y:0,normal:[0,1,0],color:[.2,.4,.2]})};

test('retard de l’herbe (David, 28/11) : après un cut, l’herbe proche tout de suite, toute la portée en 12 images', () => {
  // 270 km/h à 60 images par seconde, droit devant et en diagonale. Avant le 28/11 : 7 m d'herbe après le cut,
  // puis 0,5 m de plus par image, soit 0,8 s pour 34 m et 1,5 s pour 55 m.
  for (const [fx,fz] of [[1,0],[.6,-.8],[-.7,.7]]) {
    const clip=BITUME.herbeGPU.clipmap(plat,()=>{});
    let x=5000, z=-3000, pire=Infinity;
    for(let k=0;k<240;k++){
      const r=clip.maj(x,z,fx,fz,DEMI), p=portee(r,x,z,fx,fz);
      if(k===0) assert.ok(p>=20,'première image : '+p.toFixed(1)+' m');
      if(k===5) assert.ok(p>=40,'cinquième image : '+p.toFixed(1)+' m');
      if(k>=12) pire=Math.min(pire,p);
      assert.ok(clip.echantillons<=2*3072,'image '+k+' : '+clip.echantillons+' échantillons');
      x+=fx*75/60; z+=fz*75/60;
    }
    assert.ok(pire>=54.9,'portée tombée à '+pire.toFixed(1)+' m');
  }
});

test('une F1 lancée à 30 images par seconde garde toute son herbe devant elle', () => {
  const clip=BITUME.herbeGPU.clipmap(plat,()=>{});
  let x=0, z=0, pire=Infinity;
  for(let k=0;k<600;k++){
    const r=clip.maj(x,z,0,1,DEMI);
    if(k>=30) pire=Math.min(pire,portee(r,x,z,0,1));
    assert.ok(k===0 || clip.echantillons<=2*3072,'image '+k+' : '+clip.echantillons+' échantillons');
    z+=92/30;   // 330 km/h : 6,8 cases par image, au-delà des 4 d'autrefois
  }
  assert.ok(pire>=54.9,'portée tombée à '+pire.toFixed(1)+' m');
});

test('bascule de décor : la prairie reste, puis se refait du plus proche au plus lointain', () => {
  const cellules=new Map();
  const decor=y=>({surfaceHerbe:(x,z,s)=>Object.assign(s,{y,normal:[0,1,0],color:[.2,.4,.2]})});
  const clip=BITUME.herbeGPU.clipmap(decor(0),(px,pz,w,h,data)=>{
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) cellules.set((pz+j)*256+px+i,data[8*(j*w+i)]);
  });
  let r;
  for(let k=0;k<40;k++) r=clip.maj(10,10,1,0);
  const avant=[...r];
  clip.changer(decor(1));
  r=clip.maj(10,10,1,0);
  assert.deepEqual([...r],avant,'le rectangle a été vidé');
  const valeur=(a,b)=>cellules.get((b&255)*256+(a&255));
  const ex=Math.floor(10/.45), ez=Math.floor(10/.45);
  assert.equal(valeur(ex,ez),1,'la tuile de l’œil n’est pas refaite en premier');
  assert.equal(valeur(r[0],r[1]),0,'un coin lointain refait avant les tuiles proches');
  // le cône de la vue passe avant le reste : 15 m devant refait dès la première image (3 072 échantillons), 20 m
  // derrière pas encore ; 54 m devant (toute la portée) en huit images
  assert.equal(valeur(ex+33,ez),1,'15 m devant : pas encore refait');
  assert.equal(valeur(ex-44,ez),0,'20 m derrière : refait avant ce qui se voit');
  let images=1;
  while(clip.enRafraichissement){
    r=clip.maj(10,10,1,0); images++; assert.ok(images<100,'rafraîchissement sans fin');
    if(images===8){ assert.equal(valeur(ex+120,ez),1,'54 m devant : pas refait en 8 images'); assert.equal(valeur(ex+120,ez+60),1,'54 m devant à droite'); }
  }
  for(let b=r[1];b<r[3];b++) for(let a=r[0];a<r[2];a++) assert.equal(valeur(a,b),1,'case '+a+','+b+' restée de l’ancien décor');
  assert.ok(images<=66,'rafraîchissement en '+images+' images');
});
