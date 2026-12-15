import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/herbe-gpu.js';

test('en virage, conserver la densité dès que le bord de la tuile entre dans le cône', () => {
  const liste=new Int32Array([16,16,3,74, -24,16,3,74, 16,16,4,56]);
  // Les centres (9,9) et (-9,9) sont hors du cône dirigé vers +X.
  // Le bord du premier carré est visible et la seconde tuile reste derrière.
  const sortie=new Int32Array(liste.length),d2=new Float32Array([92,92,92]);
  const n=BITUME.herbeGPU.selectionner(liste,d2,liste.length,3,sortie,0,0,1,0,.78,.82,true);
  assert.deepEqual([...sortie.slice(0,n)],[16,16,3,74,16,16,4,56]);
});

test('tuiles : conserver les lames dans le champ, écarter les pieds masqués et la moitié derrière la caméra', () => {
  const s={y:0,normal:[0,1,0],color:[.1,.3,.1]};
  const map=BITUME.herbeGPU.clipmap({surfaceHerbe:(x,z)=>x<0?null:s},()=>{});
  for(let k=0;k<34;k++) map.maj(0,0);
  // Projection x/z, cône vers -Z, plan proche 1 m.
  const vp=[1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-2,0];
  const liste=new Int32Array(16000), n=map.visibles({oeil:[0,0,0],vp},true,liste);
  const t=new Set();
  for(let i=0;i<n;i+=4){assert.ok(liste[i]>=0);assert.ok(liste[i+1]<=8);t.add(`${liste[i]},${liste[i+1]},${liste[i+2]}`);}
  assert(t.has('0,-16,4')); assert(t.has('16,-64,0')); assert(n*16<65536);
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
    assert.ok(px>=0 && pz>=0 && px+w<=512 && pz+h<=512);
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const n=8*(j*w+i);
      cellules.set((pz+j)*512+px+i,data[n+7]===0?null:data[n]);
    }
  });
  function comparer(r) {
    for(let b=r[1];b<r[3];b++) for(let a=r[0];a<r[2];a++){
      const y=echantillons.get(a+','+b), valeur=cellules.get((b&511)*512+(a&511));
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

test('zéro pop (mission du 6 décembre) : le tapis garanti, le tri fovéal et la bande de 110 m', () => {
  // vp qui ne rabote rien : w = 1 et chaque plan vaut -1, donc toute tuile passe.
  const vpTout=[0,0,0,0, 0,0,0,0, 0,0,0,0, -1,-1,-1,1];
  const clip=BITUME.herbeGPU.clipmap(plat,()=>{});
  for(let k=0;k<80;k++) clip.maj(0,0,1,0,DEMI);
  const dists=new Float32Array(7000), liste=new Int32Array(4*7000);
  const n=clip.visibles({oeil:[0,0,0],vp:vpTout},false,liste,dists,false);
  assert.ok(n>0,'aucune tuile visible');
  const entrees=n/4;
  // sans regard (gx=gz=0) : le tapis garanti prend TOUTES les tuiles f0 à moins de 35 m, même avec un budget minuscule.
  const sortie=new Int32Array(4*7000);
  const mots=BITUME.herbeGPU.selectionner(liste,dists,n,3,sortie,0,0,0,0,.7,.7,false);
  const vues=new Set();
  for(let i=0;i<mots;i+=4) vues.add(sortie[i]+','+sortie[i+1]);
  for(let i=0;i<entrees;i++){
    if(liste[i*4+2]!==0 || dists[i]>35*35) continue;
    assert.ok(vues.has(liste[i*4]+','+liste[i*4+1]),'tuile '+liste[i*4]+','+liste[i*4+1]+' privée de tapis à '+Math.sqrt(dists[i]).toFixed(1)+' m');
  }
  // les couches restent dans l'ordre : tout le tapis avant les bandes de surdensité.
  let vuDensite=false;
  for(let i=0;i<mots;i+=4){
    const f=sortie[i+2];
    if(f!==0) vuDensite=true;
    else assert.ok(!vuDensite,'une bande de densité avant la fin du tapis');
  }
  // budget respecté hors garantie : au plus GARDE + max descripteurs.
  assert.ok(mots/4<=900+3,'dépassement de la sécurité : '+(mots/4));
  // sans troncature, chaque entrée sélectionnable est reprise exactement une fois (les bandes f2 et f5..10 ne
  // sont pas dessinées, comme avant : seules f0, f1, f3 et, en Extra, f4 le sont).
  const tout=new Int32Array(4*7000);
  const complet=BITUME.herbeGPU.selectionner(liste,dists,n,1e9,tout,0,0,0,0,.7,.7,false);
  let attendus=0;
  for(let i=0;i<entrees;i++){const f=liste[i*4+2]; if(f===0||f===1||f===3) attendus++;}
  assert.equal(complet,attendus*4,'descripteurs perdus sans troncature');
  // bande de 110 m en Fine et Extra : au-delà de 55 m, seules les tuiles du grand tapis existent.
  clip.fixerPortee(240);
  const lg=new Int32Array(4*7000);
  const ng=clip.visibles({oeil:[0,0,0],vp:vpTout},false,lg,dists,true);
  assert.ok(ng>n,'la bande de 110 m n\'a pas ajouté de tuiles');
  let auDelà=0;
  for(let i=0;i<ng/4;i++) if(lg[i*4+2]===0 && dists[i]>(256*.215)**2) auDelà++;
  assert.ok(auDelà>0,'aucune tuile de tapis au-delà de 55 m en Fine');
  // en Légère et Moyenne, la fenêtre reste bornée comme autrefois.
  clip.fixerPortee(128);
  const lp=new Int32Array(4*7000);
  const np=clip.visibles({oeil:[0,0,0],vp:vpTout},false,lp,dists,false);
  for(let i=0;i<np/4;i++) assert.ok(dists[i]<=(256*.215+.01)**2,'tuile au-delà de 55 m en Moyenne');
});

test('bascule de décor : la prairie reste, puis se refait du plus proche au plus lointain', () => {
  const cellules=new Map();
  const decor=y=>({surfaceHerbe:(x,z,s)=>Object.assign(s,{y,normal:[0,1,0],color:[.2,.4,.2]})});
  const clip=BITUME.herbeGPU.clipmap(decor(0),(px,pz,w,h,data)=>{
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) cellules.set((pz+j)*512+px+i,data[8*(j*w+i)]);
  });
  let r;
  for(let k=0;k<40;k++) r=clip.maj(10,10,1,0);
  const avant=[...r];
  clip.changer(decor(1));
  r=clip.maj(10,10,1,0);
  assert.deepEqual([...r],avant,'le rectangle a été vidé');
  const valeur=(a,b)=>cellules.get((b&511)*512+(a&511));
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

test('Extra à 324 km/h : le cône reste semé sous charge, même sur les deux diagonales du tore', () => {
  const avant=BITUME.budgetTriangles;
  BITUME.budgetTriangles={facteur:()=>.5};
  try {
    for(const angle of [0,.75,-2.36]){
      const clip=BITUME.herbeGPU.clipmap(plat,()=>{});
      clip.fixerPortee(240);
      for(let k=0;k<120;k++){
        const d=k*3+(k>=90?1100:0),x=d*Math.cos(angle),z=d*Math.sin(angle);
        const r=clip.maj(x,z,Math.cos(angle),Math.sin(angle),.84,true);
        const portee=(k<90?k:k-90)<20?44:96;
        for(let i=-12;i<=12;i++){
          const a=angle+i*.07,X=(x+portee*Math.cos(a))/.45,Z=(z+portee*Math.sin(a))/.45;
          assert.ok(r[0]<=X && X<r[2] && r[1]<=Z && Z<r[3], 'image '+k+', angle '+a);
        }
        assert.ok(r[2]-r[0]<=480 && r[3]-r[1]<=480);
        assert.ok(clip.echantillons<=(k===0||k===90?24000:12000));
      }
    }
  } finally { BITUME.budgetTriangles=avant; }
});

test('0.2.511 : fondu étendu au pas d’image — liste identique à l’arrêt, bandes seulement élargies en roulant', () => {
  const s={y:0,normal:[0,1,0],color:[.1,.3,.1]};
  const map=BITUME.herbeGPU.clipmap({surfaceHerbe:()=>s},()=>{});
  for(let k=0;k<34;k++) map.maj(0,0);
  const vp=[1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-2,0], vue={oeil:[0,0,0],vp};
  const a=new Int32Array(16000), b=new Int32Array(16000), c=new Int32Array(16000);
  const na=map.visibles(vue,true,a), nb=map.visibles(vue,true,b,undefined,false,1,0);
  assert.equal(nb,na); assert.deepEqual(b.subarray(0,nb),a.subarray(0,na));
  const nc=map.visibles(vue,true,c,undefined,false,1,20);
  const cles=(l,n)=>{const t=new Set();for(let i=0;i<n;i+=4)t.add(`${l[i]},${l[i+1]},${l[i+2]},${l[i+3]}`);return t;};
  const A=cles(a,na), C=cles(c,nc);
  for(const k of A) assert.ok(C.has(k),'tuile perdue en roulant : '+k);
  assert.ok(C.size>A.size,'aucune tuile de bande ajoutée');
  for(const k of C) if(!A.has(k)) assert.notEqual(k.split(',')[2],'0','le tapis (110 m) ne doit pas grandir à 20 m de fondu');
});
