'use strict';
// Écarts entre images successives d'une série de captures BMP (sips).
// node clignotement.cjs <préfixe> <nombre> : lit préfixe-00.bmp, préfixe-01.bmp…
// Un pixel « varie » quand son canal rouge change de plus de 14 niveaux entre
// deux images à 1/60 s. Zone des façades : y 120 à 510 et x 0 à 830, en 1920 × 1200.
const fs=require('node:fs'),assert=require('node:assert/strict');
function lire(nom){
  const b=fs.readFileSync(nom);
  assert.equal(b.toString('latin1',0,2),'BM',nom);
  const debut=b.readUInt32LE(10),w=b.readInt32LE(18),h=b.readInt32LE(22),bits=b.readUInt16LE(28);
  assert.ok((bits===24||bits===32)&&b.readUInt32LE(30)%3===0,'BMP non compressé attendu '+nom);
  const pas=((w*bits+31)>>5)<<2,haut=Math.abs(h),rouge=new Uint8Array(w*haut);
  for(let y=0;y<haut;y++){
    const ligne=debut+(h>0?haut-1-y:y)*pas;
    for(let x=0;x<w;x++)rouge[y*w+x]=b[ligne+x*(bits>>3)+2];
  }
  return {w,h:haut,rouge};
}
const [prefixe,nombre]=[process.argv[2],+process.argv[3]];
assert.ok(prefixe&&nombre>=2,'node clignotement.cjs <préfixe> <nombre>');
let avant=lire(prefixe+'-00.bmp'),total=0,zone=0,pire=0;
const kx=avant.w/1920,ky=avant.h/1200;
for(let k=1;k<nombre;k++){
  const apres=lire(prefixe+'-'+String(k).padStart(2,'0')+'.bmp');
  assert.ok(apres.w===avant.w&&apres.h===avant.h);
  let n=0;
  for(let y=0;y<apres.h;y++)for(let x=0;x<apres.w;x++){
    if(Math.abs(apres.rouge[y*apres.w+x]-avant.rouge[y*apres.w+x])<=14)continue;
    n++;
    if(y>=120*ky&&y<510*ky&&x<830*kx)zone++;
  }
  total+=n;pire=Math.max(pire,n);avant=apres;
}
console.log(JSON.stringify({serie:prefixe.split('/').pop(),paires:nombre-1,variations:total,
  facades:zone,pire,pixels:avant.w*avant.h}));
