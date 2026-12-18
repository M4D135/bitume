'use strict';
// Mesures dans le repère du volant. Les mains et la jante tournent ensemble.
const assert=require('node:assert/strict');
require('../../../src/poste/gants.js');
require('../../../src/poste/volant.js');
const {gants,volant}=globalThis.BITUME.poste;
const mains=require('../Prise.cjs')(gants.creer());
const soustraire=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const axe=[-.9605,.2783,0].map(v=>v/Math.hypot(.9605,.2783));
const centre=[.308,.513,0];
const doigts=['index','majeur','annulaire','auriculaire'];
let jeu=Infinity;
const pulpes=new Set();
for(const piece of mains)for(const t of piece.tri) {
  // Sonder les faces et les arêtes. Une corde entre deux sommets
  // dégagés peut encore couper le boudin dans le creux d’un doigt.
  for(let i=0;i<=6;i++)for(let j=0;j<=6-i;j++) {
    const p=centre.map((v,k)=>(i*t[0][k]+j*t[1][k]+(6-i-j)*t[2][k])/6-v);
    const a=dot(p,axe), rayon=Math.sqrt(Math.max(0,dot(p,p)-a*a));
    jeu=Math.min(jeu,Math.hypot(a,rayon-.126)-.0149);
    if(rayon<.105&&piece.nom.endsWith('-noir')) {
      for(const nom of doigts.slice(1))if(piece.nom.includes('-'+nom+'-'))pulpes.add(piece.groupe+nom);
    }
  }
}
assert(jeu>0,'Le cuir traverse la jante');
assert.equal(pulpes.size,6,'Les trois dernières phalanges doivent revenir sous la jante de chaque côté');

function coupe([a,b,c],p,q) {
  const r=soustraire(q,p),u=soustraire(b,a),v=soustraire(c,a),n=cross(r,v),det=dot(u,n);
  if(Math.abs(det)<1e-14)return false;
  const j=soustraire(p,a),s=dot(n,j)/det;
  if(s<0||s>1)return false;
  const h=cross(j,u),t=dot(r,h)/det;
  if(t<0||s+t>1)return false;
  const d=dot(v,h)/det;
  return d>0&&d<1;
}
const pieces=mains.concat(volant.creer());
function surfaces(nom) {
  const faces=[];
  for(const p of pieces)if(p.nom.includes('-'+nom+'-')&&!/couture|points/.test(p.nom)) {
    for(const tri of p.tri) {
      const t=tri.slice(0,3);
      const borne=f=>t[0].map((v,i)=>f(v,t[1][i],t[2][i]));
      faces.push({t,min:borne(Math.min),max:borne(Math.max)});
    }
  }
  assert(faces.length,nom);
  return faces;
}
const volumes=new Map([...doigts,'branche','pouce'].map(n=>[n,surfaces(n)]));
function verifier(a,b) {
  for(const x of volumes.get(a))for(const y of volumes.get(b)) {
    if(x.max[0]<y.min[0]||x.min[0]>y.max[0]||x.max[1]<y.min[1]||x.min[1]>y.max[1]||
       x.max[2]<y.min[2]||x.min[2]>y.max[2])continue;
    const traverse=(p,q)=>p.some((v,i)=>coupe(q,v,p[(i+1)%3]));
    assert(!traverse(x.t,y.t)&&!traverse(y.t,x.t),a+' traverse '+b);
  }
}
for(const [i,nom] of doigts.entries()) {
  for(const autre of doigts.slice(0,i))verifier(nom,autre);
  verifier(nom,'branche');
  verifier(nom,'pouce');
}
console.log('Deux prises, doigts et branches sans croisement, jeu minimal mesuré', (1000*jeu).toFixed(3),'mm');
