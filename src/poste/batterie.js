(function(B){'use strict';
  B.poste=B.poste||{};
  // Batterie compacte : x avant, y haut, z droite. Dimensions en mètres.
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  const palette={
    cuve:[7.375,[.012,.025,.075]], couvercle:[7.375,[.019,.039,.106]],
    nervures:[7.375,[.012,.025,.075]], rouge:[7.25,[.32,.014,.009]],
    noir:[7.25,[.011,.012,.014]], metal:[1.125,[.29,.31,.33]],
    sangle:[29.125,[.009,.010,.012]], velcro:[29.125,[.016,.017,.019]],
    coutures:[29.125,[.032,.033,.036]]
  };
  // Normales par sommet, pondérées par angle, avec plis préservés à 62°.
  // Les faces des volumes convexes sont orientées par leur centre ; la
  // couronne de la sangle, non convexe, est explicitement orientée.
  function maillage(piece,p,f,convexe=true){
    const centre=[0,1,2].map(k=>p.reduce((s,v)=>s+v[k],0)/p.length);
    const adj=p.map(()=>[]);
    const faces=f.map(t=>{
      t=t.slice();let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(convexe&&dot(n,sub(p[t[0]],centre))<0){[t[1],t[2]]=[t[2],t[1]];n=n.map(v=>-v);}
      n=unit(n);
      t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);adj[v].push([n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);});
      return {t,n};
    });
    for(const {t,n} of faces){
      const ns=t.map(i=>{const s=[0,0,0];for(const [v,w] of adj[i])if(dot(n,v)>.469){for(let k=0;k<3;k++)s[k]+=v[k]*w;}return unit(s);});
      piece.tri.push([...t.map(i=>p[i]),...ns]);
    }
  }
  function contour(a,b,c,d,r){
    if(!r)return [[a,c],[b,c],[b,d],[a,d]];
    return [[a+r,c],[b-r,c],[b,c+r],[b,d-r],[b-r,d],[a+r,d],[a,d-r],[a,c+r]];
  }
  function empiler(piece,anneaux){
    const n=anneaux[0].length,p=anneaux.flat(),f=[];
    for(let k=0;k<anneaux.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const dernier=(anneaux.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[dernier,dernier+i+1,dernier+i]);
    maillage(piece,p,f);
  }
  // Coupe du boîtier injecté, ou simple parallélépipède en LOD 1.
  function boite(piece,x,z,profils){
    empiler(piece,profils.map(([y,hx,hz,r])=>contour(x-hx,x+hx,z-hz,z+hz,r).map(([a,b])=>[a,y,b])));
  }
  function cylindre(piece,x,z,profils,n,phase=0){
    empiler(piece,profils.map(([y,r])=>Array.from({length:n},(_,i)=>{const a=phase+i*2*Math.PI/n;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];})));
  }
  function bande(piece,x,largeur,loin){
    // Anneau fermé autour de la section yz, sans faces à travers le boîtier.
    const r=loin?0:.005;
    const ext=contour(0,.1224,-.075,.075,r);
    const int=contour(.0022,.1202,-.0732,.0732,loin?0:.0032);
    const n=ext.length,p=[],f=[];
    for(const a of [x-largeur/2,x+largeur/2])for(const q of [ext,int])for(const [y,z] of q)p.push([a,y,z]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      // Contours directs dans yz : côté +x, sens inverse côté -x.
      f.push([i,j,j+2*n],[i,j+2*n,i+2*n]); // extérieur
      f.push([i+n,j+3*n,j+n],[i+n,i+3*n,j+3*n]); // intérieur
      f.push([i,i+n,j+n],[i,j+n,j]); // tranche -x
      f.push([i+2*n,j+2*n,j+3*n],[i+2*n,j+3*n,i+3*n]); // tranche +x
    }
    maillage(piece,p,f,false);
  }
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['batterie']={
    placement:{recul:[0,0],pas:.25,souplesse:0,rayon:.125,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=graineEntiere(o.graine),phase=(g%37)*Math.PI/111;
      const pieces=[],parNom=Object.create(null);
      const piece=nom=>parNom[nom]||(parNom[nom]={nom:'poste-batterie-'+nom,tri:[],mat:palette[nom][0],couleur:palette[nom][1].slice(),groupe:'batterie'},pieces.push(parNom[nom]),parNom[nom]);
      boite(piece('cuve'),0,0,loin?[[.002,.1,.073,0],[.110,.1,.073,0]]:[
        [.002,.096,.069,.004],[.006,.1,.073,.0045],[.104,.1,.073,.0045],[.110,.097,.070,.004]]);
      boite(piece('couvercle'),0,0,loin?[[.110,.099,.073,0],[.120,.099,.073,0]]:[
        [.1095,.098,.071,.005],[.112,.099,.073,.006],[.117,.099,.073,.006],[.120,.096,.070,.005]]);
      if(!loin){
        // Renforts moulés minces sur les flancs longs, hors de la sangle.
        for(const z of [-.0725,.0725])for(const x of [-.076,-.049,.049,.076])
          boite(piece('nervures'),x,z,[[.012,.004,.0015,0],[Math.abs(x)>.06?.091:.081,.002,.0012,0]]);
      }
      for(const [nom,x] of [['rouge',-.068],['noir',.068]]){
        const z=.040;
        if(loin){boite(piece(nom),x,z,[[.1195,.017,.017,0],[.141,.011,.011,0]]);continue;}
        cylindre(piece(nom),x,z,[[.1195,.016],[.122,.018],[.125,.0165],[.132,.0165],[.136,.0115]],10,Math.PI/10);
        cylindre(piece('metal'),x,z,[[.1358,.0095],[.1395,.0095],[.141,.0075]],6,phase+(x>0?.25:0));
      }
      bande(piece('sangle'),0,.034,loin);
      if(!loin){
        boite(piece('velcro'),0,.026,[[.1222,.016,.030,.003],[.124,.015,.029,.003]]);
        for(const z of [.002,.050])boite(piece('coutures'),0,z,[[.1239,.012,.00055,0],[.1244,.012,.00055,0]]);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
