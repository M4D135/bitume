(function(B){'use strict';B.poste=B.poste||{};
  // Placage local, x longitudinal, z transversal, y relief. À plaquer sur
  // la carrosserie par transformation rigide (y=0 est le plan de contact).
  const palette = {
    fond: [18.125,[.104,.086,.068]],
    gris: [18.125,[.180,.155,.128]], cendre: [18.125,[.207,.184,.153]],
    argile: [18.125,[.200,.167,.132]], brun: [18.125,[.163,.139,.114]],
    sec: [18.125,[.222,.199,.166]], limon: [18.125,[.185,.162,.137]],
    grain: [23,[.277,.250,.210]], sombre: [23,[.115,.096,.073]]
  };
  const teintes=['gris','cendre','argile','brun','sec','limon'];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 146;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Découpe de Voronoï par demi-plans : fissures communes et non un semis
  // de cailloux. Le contour du dépôt est convexe avant érosion des bords.
  function couper(poly,a,b,c){
    const out=[];for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],d=a*p[0]+b*p[1]-c,e=a*q[0]+b*q[1]-c;
      if(d<=0)out.push(p);
      if((d<0&&e>0)||(d>0&&e<0)){const t=d/(d-e);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
    }return out.filter((p,i)=>Math.hypot(p[0]-out[(i+out.length-1)%out.length][0],p[1]-out[(i+out.length-1)%out.length][1])>1e-7);
  }
  const centre=p=>p.reduce((s,v)=>[s[0]+v[0]/p.length,s[1]+v[1]/p.length],[0,0]);
  function diametre(p){let d=0;for(const a of p)for(const b of p)d=Math.max(d,Math.hypot(a[0]-b[0],a[1]-b[1]));return d;}
  // Surface optionnelle cylindrique : raccord à un passage de roue, rayon
  // en mètres. Rayon nul = surface plate. Le contact reste au-dessus de y=0.
  function deformer(p){
    const a0=Math.atan2(p[1]/.089,p[0]/.166),d=Math.min(1,Math.hypot(p[0]/.166,p[1]/.089)),k=1+d*d*(.065*Math.sin(5*a0)+.034*Math.cos(9*a0));
    return [p[0]*k,p[1]*k];
  }
  function position(p,h,rayon){
    if(!rayon)return [p[0],h,p[1]];
    const a=p[0]/rayon;return [(rayon-h)*Math.sin(a),rayon-(rayon-h)*Math.cos(a),p[1]];
  }
  function volume(piece,poly,bas,haut,centreH,rayon){
    const n=poly.length,c=centre(poly),v=[];
    for(let i=0;i<n;i++)v.push(position(poly[i],bas,rayon));
    for(let i=0;i<n;i++)v.push(position(poly[i],haut[i],rayon));
    v.push(position(c,bas,rayon),position(c,centreH,rayon));
    const faces=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([2*n,i,j,0],[2*n+1,n+j,n+i,1],[i,n+i,n+j,2+i],[i,n+j,j,2+i]);}
    // Normales interpolées séparées aux plis francs (dessus, dessous,
    // tranches). Pondération angulaire, repli sur la face aux plis extrêmes.
    const sommes=new Map(), normals=[];
    for(const f of faces){
      const N=unit(cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]])));normals.push(N);
      for(let j=0;j<3;j++){const i=f[j],u=sub(v[f[(j+1)%3]],v[i]),w=sub(v[f[(j+2)%3]],v[i]);
        const a=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w)),k=f[3]+':'+i,s=sommes.get(k)||[0,0,0];
        sommes.set(k,s.map((x,l)=>x+N[l]*a));}
    }
    const lisses=new Map();for(const [k,s] of sommes)lisses.set(k,unit(s));
    faces.forEach((f,j)=>{const ns=f.slice(0,3).map(i=>{const n=lisses.get(f[3]+':'+i);return dot(n,normals[j])>1e-7?n:normals[j];});piece.tri.push([v[f[0]],v[f[1]],v[f[2]],...ns]);});
  }
  // Grains anguleux incrustés sur le dessus, dans le repère tangent réel de
  // chaque triangle : ils suivent aussi une arche courbe, sans texture externe.
  function miette(piece,tri,r){
    const [a,b,c]=tri,u=unit(sub(b,a)),n=unit(cross(sub(b,a),sub(c,a))),v=cross(n,u);
    const t=.18+.48*r(),w=(1-t)*(.25+.50*r()),p=a.map((x,i)=>x+t*(b[i]-x)+w*(c[i]-x));
    const taille=.00035+.00105*r(),az=r()*Math.PI*2,pts=[];
    for(let i=0;i<3;i++){const angle=az+i*2*Math.PI/3,q=taille*(.65+.35*r());pts.push(p.map((x,j)=>x+q*(u[j]*Math.cos(angle)+v[j]*Math.sin(angle))-.00003*n[j]));}
    const h=taille*(.24+.52*r());pts.push(p.map((x,j)=>x+h*n[j]));
    for(const f of [[0,2,1],[0,1,3],[1,2,3],[2,0,3]]){const [a,b,c]=f.map(i=>pts[i]),normal=unit(cross(sub(b,a),sub(c,a)));piece.tri.push([a,b,c,normal,normal,normal]);}
  }
  B.poste['boue-seche']={
    placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.20,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=rng(g);
      const rayon=Number.isFinite(o.rayonCourbure)&&o.rayonCourbure>0?Math.max(.25,Math.min(5,o.rayonCourbure)):0;
      const pieces=[],parNom=new Map(),surfaces=[];let total=0;
      const piece=nom=>{if(!parNom.has(nom)){const [mat,couleur]=palette[nom],p={nom:'poste-boue-seche-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'boue-seche'};pieces.push(p);parNom.set(nom,p);}return parNom.get(nom);};
      const phase=r()*.4,contour=[];
      const nx=loin?4:10,nz=loin?2:5,n=loin?10:20;
      for(let i=0;i<n;i++){const a=phase+i*2*Math.PI/n;contour.push([.166*Math.cos(a)+.012*Math.sin(a),.089*Math.sin(a)]);}
      volume(piece('fond'),contour.map(deformer),0,contour.map(()=>.00028),.00065,rayon);total+=4*n;
      const sites=[];
      for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
        sites.push([-.166+(ix+.5+(r()-.5)*.62)*.332/nx,-.089+(iz+.5+(r()-.5)*.62)*.178/nz]);
      }
      for(let i=0;i<sites.length;i++){
        const p=sites[i],s=rng(g^Math.imul(i+1,0x9e3779b1));let poly=contour.slice();
        for(let j=0;j<sites.length&&poly.length;j++)if(j!==i){const q=sites[j];poly=couper(poly,q[0]-p[0],q[1]-p[1],(dot(q,q)-dot(p,p))/2);}
        if(poly.length<3||diametre(poly)<.012)continue;
        const c=centre(poly),bord=Math.hypot(c[0]/.166,c[1]/.089);
        if(!loin&&bord>.88&&s()<.19)continue;
        const d=diametre(poly),echelle=loin?.95:Math.min(.97,.046/d)*(bord>.84?.96:1);
        poly=poly.map(v=>[c[0]+(v[0]-c[0])*echelle,c[1]+(v[1]-c[1])*echelle]);
        if(loin&&poly.length>4)poly=Array.from({length:4},(_,j)=>poly[Math.floor(j*poly.length/4)]);
        if(!loin&&poly.length>8)poly=Array.from({length:8},(_,j)=>poly[Math.floor(j*poly.length/8)]);
        if(!loin){
          // Cassures secondaires : décrochements rentrants, jamais des bords parfaitement rectilignes.
          const detail=[];for(let j=0;j<poly.length;j++){
            const a=poly[j],b=poly[(j+1)%poly.length];detail.push(a);
            if(j%2===i%2&&Math.hypot(a[0]-b[0],a[1]-b[1])>.014){
              const t=.28+.44*s(),m=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],k=.05+.11*s();
              detail.push([m[0]+(c[0]-m[0])*k,m[1]+(c[1]-m[1])*k]);
            }
          }poly=detail;
        }
        poly=poly.map(deformer);
        if(!loin){const d=diametre(poly),c0=centre(poly),k=Math.min(1,.049/d);poly=poly.map(v=>[c0[0]+(v[0]-c0[0])*k,c0[1]+(v[1]-c0[1])*k]);}
        if(total+4*poly.length>(loin?200:1580))continue;
        const cp=centre(poly),lever=s()<.34,az=s()*Math.PI*2,h=.001+.0015*s();
        const haut=poly.map(v=>{const a=Math.atan2(v[1]-cp[1],v[0]-cp[0]);return h*(.45+.90*s())+(lever?.0052*Math.max(0,Math.cos(a-az))**4:0);});
        const couleur=teintes[Math.floor(s()*teintes.length)];
        const cible=piece(couleur),debut=cible.tri.length;
        volume(cible,poly,.00022,haut,h*(.78+.48*s()),rayon);total+=4*poly.length;
        for(let j=0;j<poly.length;j++){const t=cible.tri[debut+4*j+1];if(Math.hypot(...cross(sub(t[1],t[0]),sub(t[2],t[0])))>1e-5)surfaces.push(t);}
      }
      // Grains de sable et petites miettes dans les interstices et au bord.
      if(!loin)for(let i=0;i<8&&total+12<=1800;i++){
        const s=rng(g^Math.imul(i+73,0x85ebca6b)),a=s()*2*Math.PI,d=.76+.24*s(),x=.166*d*Math.cos(a)+.012*d*Math.sin(a),z=.089*d*Math.sin(a),sz=.0007+.0018*s();
        const p=[];for(let j=0;j<3;j++){const t=a+j*2*Math.PI/3;p.push([x+sz*Math.cos(t),z+sz*Math.sin(t)]);}
        volume(piece(i%3?'grain':'sombre'),p.map(deformer),.0002,p.map(()=>.00065+.0005*s()),.0014+.0008*s(),rayon);total+=12;
      }
      if(!loin&&surfaces.length)for(let i=0;i<88&&total+4<=1800;i++){
        const s=rng(g^Math.imul(i+181,0xc2b2ae35)),t=surfaces[Math.floor(s()*surfaces.length)];
        miette(piece(i%4?'grain':'sombre'),t,s);total+=4;
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
