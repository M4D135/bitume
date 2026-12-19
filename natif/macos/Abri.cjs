'use strict';
// Abri du ciel : pour chaque sommet, la part de la voûte que les pièces
// voisines ne cachent pas. Calculé une fois à l'export sur les vrais triangles,
// il assoit les pièces entre elles sans rien demander au GPU.
//
// Le résultat se range au-dessus de l'opacité, qui vaut 1 pour toute pièce
// opaque : 1 en plein air, 2 au fond d'un conduit, au 1/64. voiture() et
// matiere() de Piste.metal le relisent.
const PAS=12;                                // flottants par sommet
const pile=new Int32Array(96);
// Hiérarchie de boîtes, coupes choisies par l'heuristique de surface.
function ranger(tri) {
  const n=tri.length/9, ordre=new Uint32Array(n), centre=new Float32Array(3*n), boite=new Float32Array(6*n);
  for (let t=0;t<n;t++) {
    ordre[t]=t;
    for (let a=0;a<3;a++) {
      const x=tri[9*t+a], y=tri[9*t+3+a], z=tri[9*t+6+a];
      boite[6*t+a]=Math.min(x,y,z); boite[6*t+3+a]=Math.max(x,y,z); centre[3*t+a]=(x+y+z)/3;
    }
  }
  const boites=new Float32Array(12*n), droite=new Int32Array(2*n), nombre=new Int32Array(2*n);
  const CASES=12, compte=new Int32Array(CASES), bords=new Float64Array(6*CASES), gauche=new Float64Array(CASES);
  const vide=b=>{ for (let a=0;a<3;a++) { b[a]=1e9; b[a+3]=-1e9; } };
  const aire=b=>{ const x=b[3]-b[0], y=b[4]-b[1], z=b[5]-b[2]; return x<0?0:x*y+y*z+z*x; };
  const tout=new Float64Array(6), lieux=new Float64Array(6);
  let noeuds=0;
  (function couper(debut,fin) {
    const id=noeuds++;
    vide(tout); vide(lieux);
    for (let i=debut;i<fin;i++) for (let a=0;a<3;a++) {
      const t=ordre[i];
      tout[a]=Math.min(tout[a],boite[6*t+a]); tout[a+3]=Math.max(tout[a+3],boite[6*t+3+a]);
      lieux[a]=Math.min(lieux[a],centre[3*t+a]); lieux[a+3]=Math.max(lieux[a+3],centre[3*t+a]);
    }
    boites.set(tout,6*id);
    let axe=0;
    for (let a=1;a<3;a++) if (lieux[a+3]-lieux[a]>lieux[axe+3]-lieux[axe]) axe=a;
    const base=lieux[axe], large=lieux[axe+3]-base;
    if (fin-debut<=4 || !(large>0)) { droite[id]=debut; nombre[id]=fin-debut; return; }
    const rang=t=>Math.min(CASES-1,Math.floor((centre[3*t+axe]-base)/large*CASES));
    compte.fill(0);
    for (let k=0;k<CASES;k++) vide(bords.subarray(6*k,6*k+6));
    for (let i=debut;i<fin;i++) {
      const t=ordre[i], k=rang(t);
      compte[k]++;
      for (let a=0;a<3;a++) {
        bords[6*k+a]=Math.min(bords[6*k+a],boite[6*t+a]);
        bords[6*k+3+a]=Math.max(bords[6*k+3+a],boite[6*t+3+a]);
      }
    }
    const cumul=new Float64Array(6);
    const ajouter=k=>{ for (let a=0;a<3;a++) { cumul[a]=Math.min(cumul[a],bords[6*k+a]); cumul[a+3]=Math.max(cumul[a+3],bords[6*k+3+a]); } };
    vide(cumul);
    for (let k=0,m=0;k<CASES-1;k++) { ajouter(k); m+=compte[k]; gauche[k]=aire(cumul)*m; }
    vide(cumul);
    let mieux=Infinity, coupe=0;
    for (let k=CASES-1,m=0;k>0;k--) {
      ajouter(k); m+=compte[k];
      const cout=gauche[k-1]+aire(cumul)*m;
      if (m && m<fin-debut && cout<mieux) { mieux=cout; coupe=k; }
    }
    const part=Array.from(ordre.subarray(debut,fin)), avant=part.filter(t=>rang(t)<coupe);
    ordre.set(avant,debut); ordre.set(part.filter(t=>rang(t)>=coupe),debut+avant.length);
    couper(debut,debut+avant.length);
    droite[id]=noeuds;
    couper(debut+avant.length,fin);
  })(0,n);
  // Triangles recopiés dans l'ordre des feuilles : origine et deux arêtes.
  const faces=new Float64Array(9*n);
  for (let i=0;i<n;i++) for (let a=0;a<3;a++) {
    const t=9*ordre[i];
    faces[9*i+a]=tri[t+a]; faces[9*i+3+a]=tri[t+3+a]-tri[t+a]; faces[9*i+6+a]=tri[t+6+a]-tri[t+a];
  }
  return {boites,droite,nombre,faces};
}
// Premier contact entre tmin et tmax, négatif s'il est vu de dos, 0 sinon.
function lancer({boites,droite,nombre,faces},ox,oy,oz,dx,dy,dz,tmin,tmax) {
  const ix=1/dx, iy=1/dy, iz=1/dz;
  let haut=1, mieux=tmax, cote=0;
  pile[0]=0;
  while (haut) {
    const i=pile[--haut], b=6*i;
    let entre=(boites[b]-ox)*ix, sort=(boites[b+3]-ox)*ix;
    if (entre>sort) { const s=entre; entre=sort; sort=s; }
    let u=(boites[b+1]-oy)*iy, v=(boites[b+4]-oy)*iy;
    if (u>v) { const s=u; u=v; v=s; }
    if (u>entre) entre=u;
    if (v<sort) sort=v;
    u=(boites[b+2]-oz)*iz; v=(boites[b+5]-oz)*iz;
    if (u>v) { const s=u; u=v; v=s; }
    if (u>entre) entre=u;
    if (v<sort) sort=v;
    if (sort<entre || sort<tmin || entre>mieux) continue;
    if (!nombre[i]) { pile[haut++]=i+1; pile[haut++]=droite[i]; continue; }
    for (let k=droite[i],f=k+nombre[i];k<f;k++) {
      const t=9*k;
      const ux=faces[t+3], uy=faces[t+4], uz=faces[t+5], vx=faces[t+6], vy=faces[t+7], vz=faces[t+8];
      const px=dy*vz-dz*vy, py=dz*vx-dx*vz, pz=dx*vy-dy*vx, det=ux*px+uy*py+uz*pz;
      if (det>-1e-12 && det<1e-12) continue;
      const inverse=1/det, sx=ox-faces[t], sy=oy-faces[t+1], sz=oz-faces[t+2];
      const a=(sx*px+sy*py+sz*pz)*inverse;
      if (a<0 || a>1) continue;
      const qx=sy*uz-sz*uy, qy=sz*ux-sx*uz, qz=sx*uy-sy*ux, c=(dx*qx+dy*qy+dz*qz)*inverse;
      if (c<0 || a+c>1) continue;
      const d=(vx*qx+vy*qy+vz*qz)*inverse;
      if (d>tmin && d<mieux) { mieux=d; cote=det>0?1:-1; }
    }
  }
  return cote*mieux;
}
// Directions réparties selon le cosinus, en spirale autour de la normale.
function spirale(n) {
  return Array.from({length:n},(_,i)=>{
    const r=Math.sqrt((i+.5)/n), a=i*2.399963229728653;
    return [r*Math.cos(a),Math.sqrt(1-r*r),r*Math.sin(a)];
  });
}
// recoit et cache : groupes qui portent le résultat, et qui font écran. Les
// vitres laissent passer le ciel. Au-delà de « portee » mètres une pièce ne
// compte plus, et d'autant moins qu'elle est loin.
module.exports.abriter=function abriter(buffer,{recoit,cache=()=>true,portee=.55,rayons=64}) {
  const f=new Float32Array(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length));
  const ecrans=[], sommets=new Map(), bouts=[3,4,5,9,10,11];
  for (let i=0;i<f.length;i+=3*PAS) {
    if (f[i+9]<.99999) continue;
    if (cache(f[i+11])) for (let k=i;k<i+3*PAS;k+=PAS) ecrans.push(f[k],f[k+1],f[k+2]);
    if (!recoit(f[i+11])) continue;
    const g=[0,1,2].map(a=>(f[i+a]+f[i+PAS+a]+f[i+2*PAS+a])/3);
    const [ux,uy,uz,vx,vy,vz]=bouts.map(b=>b<6 ? f[i+PAS+b-3]-f[i+b-3] : f[i+2*PAS+b-9]-f[i+b-9]);
    const aire=.5*Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
    for (let k=i;k<i+3*PAS;k+=PAS) {
      const cle=buffer.latin1Slice(4*k,4*k+24)+f[k+11];
      let s=sommets.get(cle);
      if (!s) sommets.set(cle,s={places:[],essais:[]});
      s.places.push(k);
      if (aire<1e-10) continue;
      // Rentrer d'un centimètre vers le centre de la face : le sommet caché
      // dans la pièce voisine n'assombrit pas tout son triangle.
      const l=Math.hypot(g[0]-f[k],g[1]-f[k+1],g[2]-f[k+2]), m=Math.min(.33,.012/Math.max(l,1e-6));
      s.essais.push({aire,x:f[k]+(g[0]-f[k])*m,y:f[k+1]+(g[1]-f[k+1])*m,z:f[k+2]+(g[2]-f[k+2])*m});
    }
  }
  if (!sommets.size) return 0;
  const arbre=ranger(new Float32Array(ecrans)), directions=spirale(rayons);
  for (const {places,essais} of sommets.values()) {
    const k=places[0], nx=f[k+3], ny=f[k+4], nz=f[k+5];
    // Repère continu autour de la normale : deux sommets voisins lancent les
    // mêmes rayons, et le grain du calcul ne se voit pas.
    const [rx,ry]=Math.abs(ny)<.9?[0,1]:[1,0];
    let ux=-nz*ry, uy=nz*rx, uz=nx*ry-ny*rx;
    const l=Math.hypot(ux,uy,uz); ux/=l; uy/=l; uz/=l;
    const vx=ny*uz-nz*uy, vy=nz*ux-nx*uz, vz=nx*uy-ny*ux;
    let somme=0, poids=0;
    for (const {aire,x,y,z} of essais.sort((a,b)=>b.aire-a.aire).slice(0,3)) {
      let masque=0, dos=0;
      for (const [a,b,c] of directions) {
        const d=lancer(arbre,x+4e-4*nx,y+4e-4*ny,z+4e-4*nz,a*ux+b*nx+c*vx,a*uy+b*ny+c*vy,a*uz+b*nz+c*vz,.0025,portee);
        if (!d) continue;
        dos+=d<0;
        const reste=1-Math.abs(d)/portee;
        masque+=reste*Math.sqrt(reste);
      }
      // Un point enfermé dans une autre pièce ne se voit pas : il ne compte
      // que si tous ses voisins le sont aussi.
      const p=aire*(dos>.55*rayons ? 1e-6 : 1);
      somme+=p*masque/rayons; poids+=p;
    }
    const abri=poids ? Math.round(64*Math.min(1,somme/poids))/64 : 0;
    for (const i of places) buffer.writeFloatLE(1+abri,4*(i+9));
  }
  return sommets.size;
};
