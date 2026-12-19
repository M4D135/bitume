'use strict';
// Scintillement d'une série de captures successives à 1/60 s (BMP de sips).
//   node scintillement.cjs <préfixe> <nombre> [nom:x0,y0,x1,y1 ...] [--planche fichier.bmp]
// lit préfixe-00.bmp, préfixe-01.bmp… Un pixel « varie » quand un de ses trois
// canaux change de plus de 14 niveaux entre deux images consécutives (le
// compte « rouge » ne regarde que le canal rouge, comme clignotement.cjs).
// Les zones sont des rectangles en pixels d'une image de 1 920 ×
// 1 200 (façades, toits, feuillage, rétroviseurs) : chaque zone rend le nombre
// de variations cumulées sur toutes les paires, sa part de la surface et ses
// pixels « scintillants », qui se renversent au moins deux fois dans la série.
// À l'arrêt, une scène saine ne varie que par ce qui bouge vraiment (herbe,
// feuillage, nuages, pluie) ; sur une glisse d'un millimètre par image, deux
// faces à la même profondeur ou un motif mal filtré se trahissent.
// --planche écrit une image où chaque pixel porte le nombre de ses variations
// (du jaune au rouge), en magenta s'il scintille.
// --reference <préfixe> : la même série rendue en définition double (3 840 ×
// 2 400), moyennée par carrés de quatre pixels. En roulant, tout bouge : seul
// l'écart à cette image mieux échantillonnée, et sa variation d'une image à
// l'autre, sépare un motif mal filtré d'une fenêtre qui passe. « tremblement »
// est la moyenne de cette variation en niveaux, « vifs » la part des pixels,
// en millionièmes, où elle dépasse 14 niveaux. Un motif fin que l'image simple
// fond dans sa moyenne, et qui varie donc moins qu'en définition double, compte
// aussi comme vif. « francs » ne garde que le vrai scintillement : l'image
// simple change de plus de 14 niveaux là où la référence en bouge de moins de 5.
const fs=require('node:fs'),assert=require('node:assert/strict');
function lire(nom){
  const b=fs.readFileSync(nom);
  assert.equal(b.toString('latin1',0,2),'BM',nom);
  const debut=b.readUInt32LE(10),w=b.readInt32LE(18),h=b.readInt32LE(22),bits=b.readUInt16LE(28);
  assert.ok((bits===24||bits===32)&&b.readUInt32LE(30)%3===0,'BMP non compressé attendu '+nom);
  const pas=((w*bits+31)>>5)<<2,haut=Math.abs(h),octets=bits>>3,rvb=new Uint8Array(3*w*haut);
  for(let y=0;y<haut;y++){
    const ligne=debut+(h>0?haut-1-y:y)*pas;
    for(let x=0;x<w;x++){
      const s=ligne+x*octets,d=3*(y*w+x);
      rvb[d]=b[s+2];rvb[d+1]=b[s+1];rvb[d+2]=b[s];
    }
  }
  return {w,h:haut,rvb};
}
function ecrire(nom,w,h,rvb){
  const pas=(3*w+3)&~3,b=Buffer.alloc(54+pas*h);
  b.write('BM');b.writeUInt32LE(b.length,2);b.writeUInt32LE(54,10);b.writeUInt32LE(40,14);
  b.writeInt32LE(w,18);b.writeInt32LE(h,22);b.writeUInt16LE(1,26);b.writeUInt16LE(24,28);b.writeUInt32LE(pas*h,34);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const s=3*(y*w+x),d=54+(h-1-y)*pas+3*x;
    b[d]=rvb[s+2];b[d+1]=rvb[s+1];b[d+2]=rvb[s];
  }
  fs.writeFileSync(nom,b);
}
// Image double ramenée à la taille de l'autre : moyenne de 2 × 2 pixels.
function reduire({w,h,rvb}){
  const W=w>>1,H=h>>1,q=new Float32Array(3*W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let c=0;c<3;c++){
    const i=3*(2*y*w+2*x)+c;
    q[3*(y*W+x)+c]=(rvb[i]+rvb[i+3]+rvb[i+3*w]+rvb[i+3*w+3])/4;
  }
  return {w:W,h:H,rvb:q};
}
function trembler(prefixe,reference,nombre,zones){
  const numero=k=>'-'+String(k).padStart(2,'0')+'.bmp',bilan={};
  const cumul=zones.map(()=>[0,0,0,0]);
  let avant=null;
  for(let k=0;k<nombre;k++){
    const a=lire(prefixe+numero(k)),r=reduire(lire(reference+numero(k)));
    assert.ok(a.w===r.w&&a.h===r.h,'La référence doit avoir une définition double');
    const clarte=q=>{const l=new Float32Array(a.w*a.h);for(let i=0;i<l.length;i++)l[i]=.30*q[3*i]+.59*q[3*i+1]+.11*q[3*i+2];return l;};
    const simple=clarte(a.rvb),double=clarte(r.rvb);
    if(avant)for(const [j,z] of zones.entries()){
      const [x0,y0,x1,y1]=z.split(':')[1].split(',').map(Number),kx=a.w/1920,ky=a.h/1200;
      for(let y=Math.round(y0*ky);y<Math.round(y1*ky);y++)for(let x=Math.round(x0*kx);x<Math.round(x1*kx);x++){
        const i=y*a.w+x,ds=simple[i]-avant.simple[i],dr=double[i]-avant.double[i],e=Math.abs(ds-dr);
        cumul[j][0]+=e;cumul[j][1]+=e>14;cumul[j][2]++;cumul[j][3]+=Math.abs(ds)>14&&Math.abs(dr)<5;
      }
    }
    avant={simple,double};
  }
  for(const [j,z] of zones.entries())bilan[z.split(':')[0]]={tremblement:+(cumul[j][0]/cumul[j][2]).toFixed(3),vifs:Math.round(1e6*cumul[j][1]/cumul[j][2]),
    francs:Math.round(1e6*cumul[j][3]/cumul[j][2])};
  return bilan;
}
function mesurer(prefixe,nombre,zones,planche){
  let avant=lire(prefixe+'-00.bmp');
  const {w,h}=avant,kx=w/1920,ky=h/1200;
  const compte=new Uint8Array(w*h),sens=new Int8Array(w*h),bascules=new Uint8Array(w*h);
  let total=0,rouge=0,pire=0;
  for(let k=1;k<nombre;k++){
    const apres=lire(prefixe+'-'+String(k).padStart(2,'0')+'.bmp');
    assert.ok(apres.w===w&&apres.h===h,'Images de tailles différentes');
    let n=0;
    for(let i=0;i<w*h;i++){
      const dr=Math.abs(apres.rvb[3*i]-avant.rvb[3*i]);
      if(dr>14)rouge++;
      const dv=apres.rvb[3*i+1]-avant.rvb[3*i+1];
      if(dr>14||Math.abs(dv)>14||Math.abs(apres.rvb[3*i+2]-avant.rvb[3*i+2])>14){n++;compte[i]++;}
      // Un bord qui passe change le pixel une fois ; un motif mal filtré le
      // fait monter puis redescendre : compter les renversements du vert.
      if(Math.abs(dv)>14){
        const signe=dv>0?1:-1;
        if(sens[i]&&sens[i]!==signe)bascules[i]++;
        sens[i]=signe;
      }
    }
    total+=n;pire=Math.max(pire,n);avant=apres;
  }
  let scintillants=0;
  for(let i=0;i<w*h;i++)if(bascules[i]>=2)scintillants++;
  const resultat={serie:prefixe.split('/').pop(),paires:nombre-1,pixels:w*h,variations:total,rouge,pire,scintillants,zones:{}};
  for(const z of zones){
    const [nom,r]=z.split(':'),[x0,y0,x1,y1]=r.split(',').map(Number);
    assert.ok(x1>x0&&y1>y0,'Zone invalide '+z);
    let n=0,vifs=0;
    for(let y=Math.round(y0*ky);y<Math.round(y1*ky);y++)for(let x=Math.round(x0*kx);x<Math.round(x1*kx);x++){
      n+=compte[y*w+x];
      // Scintillement franc : le pixel se renverse au moins deux fois (clair,
      // sombre, clair) pendant la série.
      if(bascules[y*w+x]>=2)vifs++;
    }
    const surface=(Math.round(y1*ky)-Math.round(y0*ky))*(Math.round(x1*kx)-Math.round(x0*kx));
    resultat.zones[nom]={variations:n,parMillion:Math.round(1e6*n/(surface*(nombre-1))),scintillants:vifs};
  }
  if(planche){
    const rvb=new Uint8Array(3*w*h);
    for(let i=0;i<w*h;i++){
      const c=compte[i],g=avant.rvb[3*i]*.25+avant.rvb[3*i+1]*.35+avant.rvb[3*i+2]*.1;
      // Fond grisé, variations du jaune (une paire) au rouge vif (toutes).
      rvb[3*i]=c?255:g;rvb[3*i+1]=c?Math.max(0,230-Math.round(230*c/(nombre-1))):g;rvb[3*i+2]=c?(bascules[i]>=2?255:0):g;
    }
    ecrire(planche,w,h,rvb);
  }
  return resultat;
}
if(require.main===module){
  const args=process.argv.slice(2),option=nom=>{const k=args.indexOf(nom);return k>=0?args.splice(k,2)[1]:null;};
  const planche=option('--planche'),reference=option('--reference');
  const [prefixe,nombre,...zones]=args;
  assert.ok(prefixe&&+nombre>=2,'node scintillement.cjs <préfixe> <nombre> [nom:x0,y0,x1,y1 ...] [--planche fichier.bmp] [--reference préfixe]');
  const bilan=mesurer(prefixe,+nombre,zones,planche);
  if(reference)bilan.reference=trembler(prefixe,reference,+nombre,zones);
  console.log(JSON.stringify(bilan));
}
module.exports={lire,ecrire,mesurer,trembler};
