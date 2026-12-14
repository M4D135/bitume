(function(B){'use strict';B.poste=B.poste||{};
  const NOM='mini-carte-survol', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const fini=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;
  const fract=v=>v-Math.floor(v);
  function graine(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hasard(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales angle-pondérées ; les surfaces planes sont séparées aux plis.
  function mesh(p,pts,faces){
    const ns=pts.map(()=>[0,0,0]);
    for(const f of faces){
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){const a=f[j],u=sub(pts[f[(j+1)%3]],pts[a]),v=sub(pts[f[(j+2)%3]],pts[a]);ns[a]=add(ns[a],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const normals=ns.map(unit);
    for(const f of faces)p.tri.push([...f.map(i=>pts[i]),...f.map(i=>normals[i])]);
  }
  // Contour dans le plan x,z, quatre arcs tangents aux segments droits.
  function contour(hx,hz,r,n,y){
    const pts=[];
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2,cx=(k===0||k===3?1:-1)*(hx-r),cz=(k<2?1:-1)*(hz-r);
      for(let j=0;j<n;j++){const t=a+j*Math.PI/2/(n-1);pts.push([cx+r*Math.cos(t),y,cz+r*Math.sin(t)]);}
    }return pts;
  }
  function surface(p,rings,ferme){
    const n=rings[0].length,pts=rings.flat(),faces=[];
    for(let k=0;k<(ferme?rings.length:rings.length-1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%rings.length)*n+j,d=((k+1)%rings.length)*n+(j+1)%n;
      faces.push([a,c,d],[a,d,b]);
    }mesh(p,pts,faces);
  }
  function disque(p,anneau,haut){
    const n=anneau.length,centre=mul(anneau.reduce(add,[0,0,0]),1/n),pts=[...anneau,centre],faces=[];
    for(let j=0;j<n;j++)faces.push(haut?[n,(j+1)%n,j]:[n,j,(j+1)%n]);
    mesh(p,pts,faces);
  }
  function plaque(p,prof,n){
    const a=prof.map(([hx,hz,r,y])=>contour(hx,hz,r,n,y));surface(p,a,false);disque(p,a[0],false);disque(p,a[a.length-1],true);
  }
  function bord(p,prof,n){surface(p,prof.map(([hx,hz,r,y])=>contour(hx,hz,r,n,y)),true);}
  // Circuit fermé, sans intersection : épingle à droite, chicane et long retour.
  const CONTROLES=[[-.055,-.015],[-.049,-.031],[-.025,-.033],[-.008,-.020],[.015,-.029],[.045,-.032],[.055,-.014],[.048,.001],[.029,.007],[.040,.026],[.023,.033],[-.002,.027],[-.018,.012],[-.032,.023],[-.050,.024],[-.057,.006]];
  function trace(s,n){
    const r=hasard(s),c=CONTROLES.map(([x,z])=>[x+(r()-.5)*.0028,0,z+(r()-.5)*.0028]);
    const at=i=>c[(i+c.length)%c.length];
    return Array.from({length:n},(_,j)=>{const u=j*c.length/n,i=Math.floor(u),t=u-i,a=at(i-1),b=at(i),d=at(i+1),e=at(i+2);
      return b.map((v,k)=>.5*(2*v+(-a[k]+d[k])*t+(2*a[k]-5*v+4*d[k]-e[k])*t*t+(-a[k]+3*v-3*d[k]+e[k])*t*t*t));});
  }
  // Profil elliptique balayé le long du contour. Une section par sommet,
  // sans joint dupliqué ; la largeur est orthogonale à la tangente locale.
  function tube(p,chemin,y,w,h,sections){
    const n=chemin.length,rep=chemin.map((_,i)=>{const t=unit(sub(chemin[(i+1)%n],chemin[(i+n-1)%n]));return [t[2],0,-t[0]];});
    const rings=Array.from({length:sections},(_,k)=>{const a=-Math.PI/2+k*TAU/sections;return chemin.map((v,i)=>add(add(v,mul(rep[i],w*Math.cos(a))),[0,y+h*Math.sin(a),0]));});
    surface(p,rings,true);
  }
  function cercle(x,z,r,n){return Array.from({length:n},(_,j)=>[x+r*Math.cos(j*TAU/n),0,z+r*Math.sin(j*TAU/n)]);}
  function bille(p,x,z,y,r,n,m){
    const rings=[];for(let k=1;k<=m;k++){const a=-Math.PI/2+k*Math.PI/(m+1);rings.push(cercle(x,z,r*Math.cos(a),n).map(v=>[v[0],y+r*Math.sin(a)*.58,v[2]]));}
    const pts=rings.flat(),faces=[],bas=pts.length,haut=bas+1;pts.push([x,y-r*.58,z],[x,y+r*.58,z]);
    for(let j=0;j<n;j++){const q=(j+1)%n;faces.push([bas,j,q],[haut,(m-1)*n+q,(m-1)*n+j]);for(let k=0;k<m-1;k++)faces.push([k*n+j,(k+1)*n+j,(k+1)*n+q],[k*n+j,(k+1)*n+q,k*n+q]);}
    mesh(p,pts,faces);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.18,souplesse:0,rayon:.091,raccord:0},
    // x=150 mm, z=100 mm, y=0 au dessous. Temps en secondes, progression en tours.
    // Saison et vent n'affectent pas ce composant inerte. Le verre est simulé
    // par laque et chant poli (pas de matière diélectrique dédiée dans ce contrat).
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,s=graine(o.graine),n=loin?3:8;
      const temps=fini(o.temps,0),progression=fract(fini(o.progression,.22));
      const pulse=.5+.5*Math.sin(TAU*(temps%1.6)/1.6);
      const pieces=[],p=(nom,mat,couleur)=>{const v={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(v);return v;};
      plaque(p('fond-graphite',7.375,[.009,.0075,.0065]),[[.073,.048,.009,0],[.075,.050,.011,.002],[.071,.046,.008,.004]],n);
      // Chant de verre fermé : sous-face, tranche, bombé et retour interne.
      bord(p('chant-verre',16,[.050,.038,.028]),loin?[[.070,.045,.008,.00385],[.0745,.0495,.0105,.00398],[.0725,.0475,.0095,.0070],[.069,.044,.007,.0065]]:[[.070,.045,.008,.00385],[.074,.049,.010,.0040],[.0745,.0495,.0105,.0054],[.0741,.0491,.0101,.0063],[.0728,.0478,.0098,.0071],[.069,.044,.007,.0065]],n);
      if(!loin)bord(p('filet-poli',1.25,[.56,.24,.055]),[[.07265,.04765,.00965,.00695],[.07310,.04810,.01010,.00705],[.07272,.04772,.00972,.00725]],n);
      // Deux volumes superposés : diffusion ambrée sourde et filament fin.
      const chemin=trace(s,loin?18:88);
      if(!loin)tube(p('diffusion-ambre',17,[.11,.032,.006]),chemin,.00430,.00165,.00024,4);
      tube(p('trace-ambre',16,[.98,.40,.043]),chemin,.00476,.00104,.00042,loin?4:6);
      // Position en fraction de longueur parcourue, pas en indice de sommet.
      const longueurs=chemin.map((a,i)=>Math.hypot(...sub(chemin[(i+1)%chemin.length],a)));
      let distance=progression*longueurs.reduce((a,b)=>a+b,0),i=0;
      while(i<longueurs.length-1&&distance>longueurs[i])distance-=longueurs[i++];
      const v=mix(chemin[i],chemin[(i+1)%chemin.length],distance/longueurs[i]);
      if(!loin)tube(p('halo-curseur',17,[.33+.36*pulse,.085+.18*pulse,.012]),cercle(v[0],v[2],.0032+.0016*pulse,16),.00518,.00042,.00016,4);
      bille(p('curseur',16,[.76+.24*pulse,.32+.33*pulse,.075+.13*pulse]),v[0],v[2],.00625,.00190+.00045*pulse,loin?6:12,loin?2:4);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
