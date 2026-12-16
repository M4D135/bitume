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

// Observer les descripteurs réellement transmis par gpuColor, sans navigateur.
// Le regard vise le prochain virage, la caméra pointe encore droit devant.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
function prairieInstrumentee(qualite, calcul = null) {
  const contexte = { BITUME: {}, GPUTextureUsage: {}, GPUBufferUsage: {}, GPUShaderStage: {} };
  const source = readFileSync(new URL('../src/herbe-gpu.js', import.meta.url), 'utf8');
  vm.runInNewContext(source.replace(/B\.herbeGPU\s*=\s*\{/, 'B.herbeGPU = {graine,'), contexte);
  const sol = { y:0, normal:[0,1,0], color:[.2,.3,.1], type:'accotement' };
  let liste, pas, bord, code, rect;
  const device = {
    createBuffer() {}, createTexture() { return { createView() {} }; },
    createShaderModule(module) { code = module.code; }, createBindGroupLayout() {},
    createPipelineLayout() {}, createBindGroup() {}, createRenderPipeline() {},
    queue: { writeTexture() {}, writeBuffer(b, o, data, debut, mots) {
      if (mots) liste = data.slice(debut, debut + mots);
      else {
        pas = { x:data[192], y:data[193], z:data[194], w:data[195] };
        bord = data[63]; rect = data.slice(52,56);
      }
    }}
  };
  if (calcul) {
    device.createBuffer = ({label,size}) => {
      if (label === 'Brins préparés') calcul.capacites.push(size);
      return {destroy() {}};
    };
    device.createComputePipeline = device.createRenderPipeline = d => ({
      entree:(d.compute || d.vertex).entryPoint, getBindGroupLayout() {}
    });
  }
  const prairie = contexte.BITUME.herbeGPU.creer({ gpu:{ device } }, { surfaceHerbe:()=>sol });
  const passe = {
    setPipeline(p) { if (calcul) calcul.etapes.push(p.entree); }, setBindGroup() {},
    dispatchWorkgroups(n) { calcul.groupes=n; }, end() { calcul.etapes.push('fin'); },
    draw(sommets,n) { if (calcul) calcul.dessin=[sommets,n]; }
  };
  const vue = { largeur:1600, hauteur:900, tangente:.5625, avant:[1,0,0], soleil:[0,1,0],
    couleurSoleil:[1,1,1], ambiance:[.3,.3,.3], brouillard:[.7,.7,.7], densiteBrouillard:.01,
    ombre:{ matrice:[], textureView:{} }, msaa:4, temps:0 };
  return (x,regard,fps=30) => {
    vue.temps+=1/fps;
    vue.oeil=[x,1.15,0];
    vue.vp=[0,0,1,1, 0,1/.5625,0,0, 1,0,0,0, 0,-1.15/.5625,-x-.1,-x];
    liste = null;
    const fx=prairie.preparer(null,null,{},qualite,regard,true);
    if (calcul?.actif) fx.gpuPrepare({beginComputePass:()=>passe},vue);
    fx.gpuColor(passe,vue);
    const tuiles = new Map();
    for(let i=0;i<liste.length;i+=4) tuiles.set(liste[i]+','+liste[i+1]+','+liste[i+2],liste[i+3]);
    return {tuiles,descripteurs:liste.length/4,fondu:pas.x,code,rect,x,pas,bord,graine:contexte.BITUME.herbeGPU.graine};
  };
}

test('Le semis prépare une fois chaque lame puis les six sommets la relisent dans le même ordre', () => {
  const calcul={actif:true, etapes:[], capacites:[]};
  const vue=prairieInstrumentee('ultra',calcul);
  const a=vue(0,null), b=vue(0,null);
  assert.deepEqual(calcul.etapes,['preparer','fin','depuisSemis','preparer','fin','depuisSemis']);
  assert.equal(calcul.capacites.length,1);
  assert.equal(calcul.groupes*64,b.descripteurs*256);
  assert.deepEqual(calcul.dessin,[6,b.descripteurs*256]);
  assert.ok(calcul.capacites[0]>=80*calcul.dessin[1]);
  calcul.actif=false;
  const direct=vue(0,null);
  assert.equal(calcul.etapes.at(-1),'vs');
  assert.deepEqual(a.tuiles,direct.tuiles);
  assert.deepEqual(b.tuiles,direct.tuiles);
});

test('Fine : le bord extérieur visible garde toutes ses couches quand le regard tourne et que le budget suffit', () => {
  const image = prairieInstrumentee('high');
  for(let i=0;i<40;i++)image(0,null);
  const sans=image(0,null), avec=image(0,[.8,.6]);
  assert.ok(sans.tuiles.size < 4200);
  assert.ok(sans.tuiles.has('24,-24,3'));
  assert.deepEqual(avec.tuiles, sans.tuiles);
});

test('Max : les 16 brins ont toute leur largeur à 24 m, y compris au freinage', () => {
  const image = prairieInstrumentee('ultra');
  for(let i=0;i<32;i++)image(-90,null);
  const poids = [...image(-90,null).code.matchAll(/poids\s*=\s*vec4f\(([^)]+)\)/g)]
    .map(m=>m[1].split(',').map(Number));
  assert.equal(poids.length,4);
  for(let i=1;i<=26;i++) {
    const x=Math.min(0,-90+i*7.5), frame=image(x,null);
    assert.ok(frame.fondu>=16);
    for(const [j,bande] of [0,1,3,4].entries()) {
      const origine=Math.floor((x+20)/3.6)*8;
      const taille=frame.tuiles.get(origine+',0,'+bande);
      assert.equal(poids[j].length,4);
      assert.ok(taille*.215*Math.min(...poids[j])*.90*.60>=24,'bande '+bande+' image '+i);
    }
  }
});

test('Une image lente suivie de pas rapides ne fait pas reculer brutalement le fondu de la prairie', () => {
  const image = prairieInstrumentee('ultra');
  for(let i=0;i<12;i++)image(0,null);
  let x=10;
  let precedent=image(x,null).fondu;
  assert.equal(precedent,40);
  for(const d of [3,3,7.5,3,0,0,.1,3,3,3]) {
    const courant=image(x+=d,null).fondu;
    assert.ok(courant<=40 && courant>=precedent-.5*Math.min(1,d)-1e-5);
    if(!d)assert.equal(courant,precedent);
    precedent=courant;
  }
  assert.equal(image(x+100,null).fondu,24,'réinitialisation à la coupure de caméra en Max');
});

test('Départ et changement de caméra : les quatre couches couvrent la vue définitive dès sa première image', () => {
  for (const qualite of ['ultra','high']) {
    const image=prairieInstrumentee(qualite);
    for(const x of [0, 1300, -1840]){
      const a=image(x,null);
      const cx=Math.floor(x/.45);
      assert.ok(cx-a.rect[0]>=40, 'bord du fondu trop près du pilote');
      assert.ok(a.rect[2]-cx>=240, 'portée initiale inférieure à la prairie');
      assert.ok(a.tuiles.size>0);
      for(let i=0;i<32;i++) image(x,null);
      const b=image(x,null);
      // Seules les cellules hors champ peuvent encore se remplir.
      for(const [cle,rayon] of b.tuiles){
        const [i,j]=cle.split(',').map(Number);
        const dx=(i+4)*.45-x, dz=(j+4)*.45;
        if(dx>0 && Math.abs(dz)<dx && Math.hypot(dx,dz)<106)
          assert.equal(a.tuiles.get(cle),rayon,qualite+' : tuile tardive '+cle);
      }
    }
  }
});

test('Max à 324 km/h : un passage de 60 à 15 images/s conserve la fenêtre de fondu', () => {
  const image=prairieInstrumentee('ultra');
  let x=0;
  const debut=image(x,null);
  assert.equal(debut.fondu,24);
  for(const fps of [60,30,15,20,45,60,15,60,15]) {
    const courant=image(x+=90/fps,null);
    assert.equal(courant.fondu,debut.fondu);
    for(const bande of [0,1,3,4]){
      const tuile=Math.floor((x+44)/3.6)*8;
      assert.ok(courant.tuiles.has(tuile+',0,'+bande));
    }
  }
  assert.equal(image(x+=9,null).fondu,36);
  assert.equal(image(x+=13,null).fondu,48);
  for (const d of [1,3,6,2,2,5,4]) assert.equal(image(x+=d,null).fondu,48);
  assert.equal(image(x+=4,null).fondu,47.5);
  assert.equal(image(x+=100,null).fondu,24);
  assert.equal(prairieInstrumentee('high')(0,null).fondu,20);
});

test('À 7 images/s constantes, le fondu rejoint sa portée sans attendre une image rapide', () => {
  const image=prairieInstrumentee('ultra');
  let vue=image(0,null), dernier=36;
  for (let t=0;t<14;t++) {
    vue=image(vue.x+90/7,null,7);
    const portee=Math.max(vue.pas.x,vue.pas.z)-vue.pas.w;
    assert.ok(portee>=dernier && portee<=dernier+1.01,'progression continue à 324 km/h');
    assert.equal(vue.descripteurs,vue.tuiles.size,'aucune tuile en double');
    dernier=portee;
  }
  assert.equal(dernier,48);
  assert.equal(image(vue.x+1300,null).pas.w,0,'aucun retard hérité après un changement de caméra');
});

test('Max à 204 km/h, une chute de cadence ouvre la réserve par demi-mètre', () => {
  const image=prairieInstrumentee('ultra');
  let vue=image(0,null), dernier=36;
  for (const d of [4,6.6,5.3,6.1,5.9,6.6,6.6,6.6,6.6,6.6,6.6]) {
    vue=image(vue.x+d,null,204/3.6/d);
    const portee=Math.max(vue.pas.x,vue.pas.z)-vue.pas.w;
    assert.ok(portee>=dernier-1e-5 && portee<=dernier+.50001,'ouverture trop rapide de la réserve');
    dernier=portee;
  }
  assert.ok(Math.abs(dernier-40.2)<1e-4,'la réserve finit de s’ouvrir');
});

test('À 204 et 324 km/h, une lame suivie de 80 à 5 m ne surgit pas quand la cadence chute à 7 images/s', () => {
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function smoothstep(a,b,x) {
    const t=clamp((x-a)/(b-a),0,1);
    return t*t*(3-2*t);
  }
  for (const qualite of ['ultra','high']) for (const surcharge of (qualite==='ultra'?[false,true,'fixe','pluie']:[false,true])) {
    const vitesse = surcharge==='pluie' ? 204/3.6 : 90;
    const cadence = surcharge==='pluie' ? [4.1,6.5,2.7,6.3,6.5,5.7,5.9,6.6].map(d=>vitesse/d)
      : surcharge==='fixe' ? Array(8).fill(7) : surcharge ? [7,30,12,30,7,7,12,30] : [15,60,30,24,15,20,45,60];
    const image=prairieInstrumentee(qualite);
    let avant=image(0,null);
    const {code,graine}=avant;
    const poids=[...code.matchAll(/poids\s*=\s*vec4f\(([^)]+)\)/g)].map(m=>m[1].split(',').map(Number));
    // Les expressions scalaires du shader sont aussi du JS. Exécuter le vrai fondu
    // avec les uniformes des deux images, sur un accotement plat entièrement semé.
    const portee=code.match(/let portee\s*=[^;]+;/)[0];
    const fondu=code.match(/let fonduCarte\s*=[^;]+;([\s\S]*?let fade\s*=[^;]+;)/)[1];
    const largeur=vm.runInNewContext(`(u,taille,poids,sousBrin,rnd,dist,fonduCarte)=>{
      ${portee} ${fondu} return fade;
    }`,{f32:Number,max:Math.max,clamp,smoothstep,mix:(a,b,t)=>a+(b-a)*t,teinte:{w:1}});
    const alea=h=>({x:((h&255)+.5)/256,y:(((h>>>8)&255)+.5)/256});
    for (let t=1;t<=2*cadence.length;t++) {
      const fps=cadence[t%cadence.length], apres=image(avant.x+vitesse/fps,null,fps);
      const pousse=new Float64Array(16), effectifs=new Uint16Array(16);
      // Le champ entièrement semé de cette sonde atteint 1 888 tuiles avec
      // la rampe de 36 m. En surcharge, le plafond précédent reste valable.
      assert.ok(apres.descripteurs <= (surcharge?2300:1900),qualite+' : trop de tuiles à '+fps+' i/s');
      for (let i=Math.ceil((apres.x+5)/.45);i<(apres.x+80)/.45;i++) {
        const pied=alea(graine(i,0)), x=(i+pied.x)*.45, z=pied.y*.45;
        const precedent=Math.hypot(x-avant.x,1.15,z), d=Math.hypot(x-apres.x,1.15,z);
        if (d>80) continue;
        for (const [b,bande] of [0,1,3,4].entries()) for (let k=0;k<4;k++) {
          const cle=(i>>3)*8+',0,'+bande;
          const rnd=alea(graine(i+(bande*4+k)*139+17,43+k*67));
          function lire(vue,distance) {
            const taille=vue.tuiles.get(cle);
            if (!taille) return 0;
            const [a,b0,c,d0]=vue.rect;
            const bord=Math.min(i+.5-a,.5-b0,c-i-.5,d0-.5);
            return largeur(vue,taille,poids[b],k,rnd,distance,smoothstep(0,vue.bord,bord));
          }
          const av=lire(avant,precedent), ap=lire(apres,d);
          const tranche=Math.min(15,Math.floor(d/5));
          pousse[tranche]+=ap-av; effectifs[tranche]++;
          assert.ok(av>=0 && av<=1 && ap>=0 && ap<=1,'largeur relative invalide');
          if (av<.05 && ap>=.35) assert.fail(qualite+' : saut à '+d+' m, '+av+' → '+ap);
          if (surcharge==='pluie') assert.ok(ap-av<=.20,'hausse de '+(ap-av)+' à '+d+' m');
          if (d<=22) {
            assert.ok(ap===1,qualite+' : lame amincie à '+d+' m');
            if(qualite==='ultra')assert.ok(ap-av<=.20,'épaississement brusque au premier plan à '+fps+' i/s, '+d+' m');
          }
        }
      }
      // Même si chaque lame passe le seuil individuel, une bande entière
      // qui s'élargit simultanément dessine un front visible sur l'accotement.
      for (let j=1;j<16;j++) {
        const moyenne=pousse[j]/effectifs[j];
        assert.ok(moyenne <= (surcharge ? .34 : .19),qualite+' : poussée de '+moyenne+' à '+(5*j)+' m');
      }
      avant=apres;
    }
  }
});
