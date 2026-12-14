(function(B){'use strict';
  B.poste=B.poste||{};
  // FerroView : x avant (face visible vers -x), y haut, z droite. Mètres.
  const PAS=.06, HAUT=.02, DUREE=120;
  const palette={
    chassis:[7.375,[.018,.016,.014]],
    sections:[17,[.028,.026,.023]],
    pictos:[1.125,[.62,.55,.44]],
    soulignement:[16,[1,.36,.038]]
  };
  const fini=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;
  const onglet=(v,d)=>Math.max(0,Math.min(3,Math.round(fini(v,d))));
  const centre=i=>(i-1.5)*PAS;
  // Position absolue en z, temps écoulé en ms. Easing cubic smoothstep.
  // Le moteur peut déplacer la seule pièce soulignement sans recréer la barre.
  function positionSoulignement(options){
    const o=options||{}, a=onglet(o.actif,0), p=onglet(o.precedent,a);
    const t=Math.max(0,Math.min(1,fini(o.temps,DUREE)/DUREE));
    return centre(p)+(centre(a)-centre(p))*t*t*(3-2*t);
  }
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function face(p,a,b,c,na,nb,nc){
    const n=na||unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,n,nb||n,nc||n]);
  }
  // Prisme convexe, coins rayonnés et biseaux réellement maillés.
  // u=z, v=y : le parcours antihoraire regarde vers -x.
  function plaque(p,z,y,w,h,x0,x1,r,b,n,angle=0){
    const co=Math.cos(angle),si=Math.sin(angle);
    const point=(x,u,v)=>[x,y+u*si+v*co,z+u*co-v*si];
    if(!n){
      const a=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
      const f=a.map(q=>point(x0,...q)), k=a.map(q=>point(x1,...q));
      face(p,f[0],f[1],f[2]);face(p,f[0],f[2],f[3]);
      face(p,k[0],k[2],k[1]);face(p,k[0],k[3],k[2]);
      for(let i=0;i<4;i++){const j=(i+1)%4;face(p,f[i],k[i],k[j]);face(p,f[i],k[j],f[j]);}
      return;
    }
    const couronne=(x,d,nx)=>{
      const pts=[],norm=[];
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2, u=(k===0||k===3?1:-1)*(w/2-r),v=(k<2?1:-1)*(h/2-r);
        for(let j=0;j<=n;j++){
          const t=a+j*Math.PI/(2*n),c=Math.cos(t),s=Math.sin(t);
          pts.push(point(x,u+(r-d)*c,v+(r-d)*s));
          norm.push(nx?[nx,0,0]:[0,c*si+s*co,c*co-s*si]);
        }
      }
      return {pts,norm};
    };
    // Les anneaux plans ont une normale axiale, les flancs une normale radiale.
    const rings=[couronne(x0,b,-1),couronne(x0+b,0,0),couronne(x1-b,0,0),couronne(x1,b,1)];
    const f=rings[0],k=rings[3],N=f.pts.length;
    for(let i=1;i<N-1;i++){
      face(p,f.pts[0],f.pts[i],f.pts[i+1],f.norm[0],f.norm[i],f.norm[i+1]);
      face(p,k.pts[0],k.pts[i+1],k.pts[i],k.norm[0],k.norm[i+1],k.norm[i]);
    }
    for(let l=0;l<3;l++){
      const a=rings[l],c=rings[l+1];
      for(let i=0;i<N;i++){
        const j=(i+1)%N;
        face(p,a.pts[i],c.pts[i],c.pts[j],a.norm[i],c.norm[i],c.norm[j]);
        face(p,a.pts[i],c.pts[j],a.pts[j],a.norm[i],c.norm[j],a.norm[j]);
      }
    }
  }
  function anneau(p,z,y,r,ri,x0,x1,n){
    const point=(x,r,i)=>{const a=i*2*Math.PI/n;return [x,y+r*Math.sin(a),z+r*Math.cos(a)];};
    const fo=[],fi=[],ro=[],riP=[],no=[],ni=[];
    for(let i=0;i<n;i++){
      fo.push(point(x0,r,i));fi.push(point(x0,ri,i));ro.push(point(x1,r,i));riP.push(point(x1,ri,i));
      const a=i*2*Math.PI/n;no.push([0,Math.sin(a),Math.cos(a)]);ni.push([0,-Math.sin(a),-Math.cos(a)]);
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face(p,fo[i],fo[j],fi[j]);face(p,fo[i],fi[j],fi[i]);
      face(p,ro[i],riP[j],ro[j]);face(p,ro[i],riP[i],riP[j]);
      face(p,fo[i],ro[i],ro[j],no[i],no[i],no[j]);face(p,fo[i],ro[j],fo[j],no[i],no[j],no[j]);
      face(p,fi[i],riP[j],riP[i],ni[i],ni[j],ni[i]);face(p,fi[i],fi[j],riP[j],ni[i],ni[j],ni[j]);
    }
  }
  B.poste['tab-bar']={
    placement:{recul:[0,0],pas:.25,souplesse:0,rayon:.121,raccord:0},
    dureeTransition:DUREE,positionSoulignement,
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const pieces=Object.entries(palette).map(([nom,[mat,couleur]])=>({nom:'poste-tab-bar-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'tab-bar'}));
      const [chassis,sections,pictos,soulignement]=pieces;
      const rect=(p,z,y,w,h,x0,x1,r,b,n=3,a=0)=>plaque(p,z,y,w,h,x0,x1,r,b,loin?0:n,a);
      rect(chassis,0,HAUT/2,4*PAS,HAUT,0,.0036,.0018,.00035);
      for(let i=0;i<4;i++)rect(sections,centre(i),.010,.059,.019,-.00075,.00005,.0014,.00022);
      // Traits en relief, sans caractères. Interstices volontaires aux raccords.
      const trait=(i,u,v,U,V,largeur=.00082,avant=-.00113)=>{
        u*=1.17;v*=1.17;U*=1.17;V*=1.17;
        const du=U-u,dv=V-v,L=Math.hypot(du,dv),a=Math.atan2(dv,du);
        rect(pictos,centre(i)+(u+U)/2,.011+(v+V)/2,L-.00042,largeur,avant,-.00072,largeur*.42,.000085,1,a);
      };
      // Accueil : toit et trois côtés, circuit : boucle à décrochement.
      const formes=[
        [[-.0045,.0004,0,.0044],[0,.0044,.0045,.0004],[-.0033,.0004,-.0033,-.0035],[-.0033,-.0035,.0033,-.0035],[.0033,-.0035,.0033,.0004]],
        [[-.0047,-.0024,-.0038,.0032],[-.0038,.0032,.0011,.0036],[.0011,.0036,.0018,.0012],[.0018,.0012,.0044,.001],[.0044,.001,.0044,-.0029],[.0044,-.0029,-.0047,-.0024]],
        [[-.00345,.0013,-.0004,-.00035],[.00345,.0013,.0004,-.00035],[0,-.0006,0,-.00365]],
        [[-.0042,.0023,.0042,.0023],[-.0042,-.0023,.0042,-.0023]]
      ];
      formes.forEach((traits,i)=>traits.forEach(t=>trait(i,...t)));
      anneau(pictos,centre(2),.011,.00535,.00445,-.00113,-.00072,loin?6:24);
      // Curseurs sur une strate distincte pour éviter les faces coplanaires.
      trait(3,-.0018,.001,-.0018,.0036,.00105,-.00138);
      trait(3,.0021,-.0036,.0021,-.001,.00105,-.00138);
      rect(soulignement,positionSoulignement(o),.0024,.044,.00125,-.00138,-.00072,.00051,.00014,3);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
