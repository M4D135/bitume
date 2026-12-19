/* Abri du ciel des voitures (Abri.cjs). Formes simples dont la réponse est
   connue, puis les modèles réellement exportés :
     node natif/macos/tests/abri.cjs DOSSIER_RESSOURCES */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {abriter}=require('../Abri.cjs');
const PAS=12;
// Carré de côté 2r centré en c, porté par u et v, normale u × v.
function carre(c,u,v,r,{g=0,a=1}={}) {
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], s=[];
  const coin=(i,j)=>[...c.map((x,k)=>x+r*(i*u[k]+j*v[k])),...n,.5,.5,.5,a,16,g];
  // Grille de 16 cases : des sommets loin des bords, où la réponse est franche.
  const N=16, q=k=>2*k/N-1;
  for (let i=0;i<N;i++) for (let j=0;j<N;j++)
    for (const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) s.push(...coin(q(i+x),q(j+y)));
  return s;
}
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], non=v=>v.map(x=>-x);
const tampon=s=>Buffer.from(new Float32Array(s).buffer);
const lire=(b,i)=>new Float32Array(b.buffer.slice(b.byteOffset+4*PAS*i,b.byteOffset+4*PAS*(i+1)));
const autour=(b,p,d=.02)=>{
  const v=[];
  for (let i=0;i<b.length/48;i++) { const s=lire(b,i); if (Math.hypot(s[0]-p[0],s[1]-p[1],s[2]-p[2])<d) v.push(s[9]); }
  assert(v.length,'sommet absent près de '+p); return v.reduce((x,y)=>x+y)/v.length;
};
const tous={recoit:()=>true};
{ // Sol dégagé : plein ciel, au dernier bit.
  const b=tampon(carre([0,0,0],Z,X,1)); abriter(b,tous);
  for (let i=0;i<b.length/48;i++) assert.equal(lire(b,i)[9],1);
}
{ // Fond d'une boîte étroite et profonde : presque rien du ciel.
  const r=.05, h=.25, s=carre([0,0,0],Z,X,r);
  for (const [c,u] of [[X,Z],[non(X),Z],[Z,X],[non(Z),X]]) s.push(...carre(c.map((x,k)=>x*r+(k===1?h:0)),u,Y,h));
  const b=tampon(s); abriter(b,tous);
  const fond=autour(b,[0,0,0]); assert(fond>1.55,'fond de boîte à '+fond);
}
{ // Pied d'un grand mur : il cache la moitié du ciel, pondérée par la distance.
  const b=tampon([...carre([0,0,0],Z,X,1),...carre([-.0001,1,0],Y,Z,1)]); abriter(b,tous);
  const pied=autour(b,[0,0,0]), loin=autour(b,[.75,0,0]);
  assert(pied>1.2 && pied<1.45,'pied de mur à '+pied); assert.equal(loin,1);
}
{ // Une pièce mobile n'ombre pas et ne reçoit rien ; une vitre garde son opacité.
  const s=[...carre([0,0,0],Z,X,.2),...carre([0,.05,0],X,Z,.2,{g:5}),...carre([0,.03,0],X,Z,.2,{a:.48})];
  const b=tampon(s), avant=Buffer.from(b); abriter(b,{recoit:g=>g===0,cache:g=>g!==5});
  assert(b.equals(avant),'ni le volant ni la vitre n’assombrissent le plancher');
  abriter(b,{recoit:g=>g===0});
  assert(autour(b,[0,0,0])>1.5,'le même plancher sous une pièce fixe');
  for (let i=0;i<b.length/48;i++) { const t=lire(b,i); if (t[11]===5) assert.equal(t[9],1); if (t[1]>.02&&t[1]<.04) assert.equal(t[9],Math.fround(.48)); }
}
{ // Même résultat à chaque calcul, rien d'autre que l'opacité n'est touché.
  const s=[...carre([0,0,0],Z,X,.3),...carre([0,.1,0],X,Z,.2)], a=tampon(s), b=tampon(s);
  abriter(a,tous); abriter(b,tous); assert(a.equals(b));
  for (let i=0;i<a.length/48;i++) { const t=lire(a,i); for (let k=0;k<PAS;k++) if (k!==9) assert.equal(t[k],Math.fround(s[PAS*i+k])); }
}
if (process.argv[2]) for (const nom of ['voiture','cockpit']) {
  const b=fs.readFileSync(path.join(process.argv[2],nom+'.bin')), f=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
  let verre=false, somme=0, n=0, pire=0;
  const zones=new Map([['aile',[]],['boite',[]]]), mobiles=nom==='voiture'?[11,12]:[5,6,10,11,12];
  for (let i=0;i<f.length;i+=PAS) {
    const a=f[i+9], g=Math.floor(f[i+11]);
    if (a<.99999) { verre=true; continue; }
    // Le découpage en deux passes cherche la première vitre : les pièces
    // opaques restent toutes devant elle.
    assert(!verre,nom+' : pièce opaque après une vitre');
    assert(a>=1 && a<=2 && Number.isInteger((a-1)*64),nom+' : abri '+a);
    if (mobiles.includes(g)) assert.equal(a,1,nom+' : pièce mobile ombrée');
    somme+=a-1; n++; pire=Math.max(pire,a-1);
    // Caisson de la boîte entre les roues arrière, et dessus de l'aileron.
    if (g===0 && f[i]<-1.4 && f[i]>-1.8 && Math.abs(f[i+2])<.2 && f[i+1]<.45) zones.get('boite').push(a-1);
    if (g===0 && f[i]<-1.6 && f[i+1]>.86 && f[i+4]>.9) zones.get('aile').push(a-1);
  }
  const moyenne=v=>v.reduce((x,y)=>x+y,0)/Math.max(1,v.length);
  console.log(nom,'abri moyen',(somme/n).toFixed(3),'pire',pire.toFixed(2),...[...zones].map(([k,v])=>k+' '+moyenne(v).toFixed(2)+' ('+v.length+')'));
  assert(somme/n>.05 && pire>.6,nom+' : modèle exporté sans abri');
  if (nom==='voiture') assert(moyenne(zones.get('boite'))>moyenne(zones.get('aile'))+.15,'la boîte est plus abritée que l’aileron');
}
console.log('Abri des voitures conforme');
