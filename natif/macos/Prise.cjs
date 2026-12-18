'use strict';
// Ajustement d’export, avant de regrouper les peaux par matériau.
// Le dos rembourré recouvre les premières phalanges de la prise Web.
// Dans le repère du volant, faire ressortir les jointures du côté du
// pilote et garder les pulpes refermées sur l’autre face du boudin.
const assert=require('node:assert/strict');
const sub=(a,b)=>a.map((v,k)=>v-b[k]);
const add=(a,b)=>a.map((v,k)=>v+b[k]);
const mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const fondu=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const O=[.308,.513,0], N=unit([-.9605,.2783,0]), H=[N[1],-N[0],0];
const R=.126, r=.0149;
function degager(p) {
  const q=sub(p,O), a=dot(q,N), v=sub(q,mul(N,a)), l=Math.hypot(...v), b=l-R;
  const d=Math.hypot(a,b), seuil=r+.0011;
  if(d>=seuil) return p;
  const f=seuil/(d||1e-12), vr=l>1e-10?mul(v,(R+b*f)/l):mul(H,R);
  return add(O,add(mul(N,a*f),vr));
}
// Angle de départ et angle de retour de la pulpe, de part et d’autre
// de la branche métallique. Celle-ci passe entre majeur et annulaire.
const prises={
  majeur:      [15,   19.8, 1.41],
  annulaire:   [5,    -2.9, 1.22],
  auriculaire: [-4.5,-10, .86]
};
const cloche=(x,m,s)=>Math.exp(-.5*((x-m)/s)**2);
function ajuster(point,cote,zone) {
  const q=sub(point,O), a=dot(q,N), h=dot(q,H), signe=cote==='main-g'?-1:1;
  const z=signe*q[2];
  if(zone==='pouce'){
    // Replier la dernière phalange vers la jante.
    const u=1-fondu(z,.087,.119);
    return degager(add(point,mul(sub(point,[-.61,.779,0]),.010*u)));
  }
  if(zone==='index')return degager(add(point,mul(N,.011*fondu(z,.115,.145))));
  if(prises[zone]) {
    const [angle,retour,pli]=prises[zone];
    const phi=angle*Math.PI/180;
    const b=h*Math.sin(phi)+z*Math.cos(phi)-R;
    const lateral=h*Math.cos(phi)-z*Math.sin(phi);
    const theta=Math.atan2(b,a);
    const t=((theta<0?theta+2*Math.PI:theta)-.43)/3;
    // Le même arc entraîne les coutures et l’extrémité aplatie des doigts.
    const fin=fondu(t,.33,1);
    const u=theta+pli*fin, rayon=Math.hypot(a,b);
    const v=phi+(retour-angle)*Math.PI/180*fondu(t,.38,.94);
    const radial=R+rayon*Math.sin(u);
    const haut=radial*Math.sin(v)+lateral*Math.cos(v);
    const travers=radial*Math.cos(v)-lateral*Math.sin(v);
    return degager(add(O,add(mul(N,rayon*Math.cos(u)),add(mul(H,haut),[0,0,signe*travers]))));
  }
  // Bomber le cuir au-dessus des jointures sans faire traverser la
  // doublure. Les renforts et le fil suivent le même profil continu.
  const peau=fondu(a,.008,.025)*fondu(z,.127,.150)*(1-fondu(h,.049,.058));
  const axe=h-.28*(z-.15);
  let relief=0;
  for(const centre of [.046,.032,.018,.004]) {
    relief+=.0034*cloche(axe,centre,.0048)-.0014*cloche(axe,centre-.007,.0030);
  }
  const bosse=peau*relief;
  return degager(add(point,add(mul(N,bosse),[0,0,signe*bosse*.61])));
}

module.exports=function ajusterPrise(pieces) {
  // Les panneaux, les fils et les plis partagent leurs sommets après
  // poser(). Recalculer les normales par aire après déplacement.
  const sommets=new Map(), faces=[], modifies=new Set();
  for(const piece of pieces) {
    const doigt=/-(majeur|annulaire|auriculaire|dos|empiecement|ourlet|pouce|index)-/.exec(piece.nom);
    if(!doigt) continue;
    if(prises[doigt[1]]&&piece.nom.endsWith('-noir')) piece.couleur=[.089,.065,.048];
    for(const tri of piece.tri) {
      const vs=tri.slice(0,3).map(p=>{
        if(!sommets.has(p)) {
          const q=ajuster(p,piece.groupe,doigt[1]);
          if(prises[doigt[1]]&&Math.hypot(...sub(p,q))>.001) modifies.add(piece.groupe+doigt[1]);
          sommets.set(p,{p:q,n:[0,0,0]});
        }
        return sommets.get(p);
      });
      const n=cross(sub(vs[1].p,vs[0].p),sub(vs[2].p,vs[0].p));
      for(const v of vs) v.n=add(v.n,n);
      faces.push({tri,vs,n:unit(n)});
    }
  }
  assert.equal(modifies.size,6,'Jointures manquantes sur les gants');
  for(const v of sommets.values()) v.n=unit(v.n);
  for(const {tri,vs,n} of faces) for(let i=0;i<3;i++) {
    tri[i]=vs[i].p;
    tri[i+3]=dot(vs[i].n,n)>.001?vs[i].n:n;
  }
  return pieces;
};

// Les doigts et la jante restent solidaires. Estimer une seule fois
// l’occlusion de proximité produite par chaque surface voisine, puis la
// conserver dans les couleurs des gants. Aucun échantillon de plus en jeu.
module.exports.ombrer=function ombrer(buffer,triangles) {
  const lire=i=>buffer.readFloatLE(i);
  const position=i=>[lire(i),lire(i+4),lire(i+8)];
  const cellules=new Map(), portee=.024;
  const cle=([x,y,z])=>Math.floor(x/portee)+128*Math.floor(y/portee)+16384*Math.floor(z/portee);
  // Remplacer chaque face par un disque de même aire centré au barycentre.
  for(let i=0;i<buffer.length;i+=144) {
    if(lire(i+44)!==5)continue;
    const a=position(i), b=position(i+48), c=position(i+96);
    const centre=mul(add(add(a,b),c),1/3);
    const n=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...n)*.5;
    if(aire<1e-8)continue;
    const key=cle(centre);
    if(!cellules.has(key))cellules.set(key,[]);
    cellules.get(key).push([...centre,...unit(n),aire/Math.PI]);
  }
  const facteurs=new Map();
  function occlusion(i) {
    const p=position(i), n=position(i+12), key=cle(p);
    let somme=0;
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++) {
      const lot=cellules.get(key+x+128*y+16384*z);
      if(!lot)continue;
      for(const q of lot) {
        const a=q[0]-p[0], b=q[1]-p[1], c=q[2]-p[2];
        const d=a*a+b*b+c*c;
        if(d>portee*portee||d<1e-8)continue;
        const entrant=a*n[0]+b*n[1]+c*n[2];
        const sortant=-a*q[3]-b*q[4]-c*q[5];
        if(entrant<=0||sortant<=0)continue;
        somme+=entrant*sortant/d*(q[6]/(q[6]+d))*(1-d/(portee*portee));
      }
    }
    return .24+.76*Math.exp(-1.85*somme);
  }
  for(const t of triangles)for(let i=t;i<t+144;i+=48) {
    if(lire(i+44)!==5)continue;
    const id=buffer.toString('hex',i,i+24);
    if(!facteurs.has(id))facteurs.set(id,occlusion(i));
    const gain=facteurs.get(id);
    for(let j=i+24;j<i+36;j+=4)buffer.writeFloatLE(lire(j)*gain,j);
  }
};
