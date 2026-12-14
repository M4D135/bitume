(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'cadre-inox-noud', R = .015, TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  function frame(w) {
    const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0]));
    return [u,cross(w,u)];
  }
  const radial = (u,v,t) => add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
  // Intersection d'une génératrice du tube secondaire avec le rail principal (axe x).
  function saddle(w,e,r) {
    const a=w[1]*w[1]+w[2]*w[2], b=r*(w[1]*e[1]+w[2]*e[2]);
    const c=r*r*(e[1]*e[1]+e[2]*e[2])-R*R;
    return (-b+Math.sqrt(Math.max(0,b*b-a*c)))/a;
  }
  function emit(p,a,b,c,na,nb,nc) { p.tri.push([a,b,c,na,nb,nc]); }
  function strip(p,A,C,na,nc,reverse) {
    for (let i=0;i<A.length;i++) {
      const j=(i+1)%A.length;
      if (!reverse) {
        emit(p,A[i],A[j],C[j],na[i],na[j],nc[j]);
        emit(p,A[i],C[j],C[i],na[i],nc[j],nc[i]);
      } else {
        emit(p,A[i],C[j],A[j],na[i],nc[j],na[j]);
        emit(p,A[i],C[i],C[j],na[i],nc[i],nc[j]);
      }
    }
  }
  function cap(p,ring,w,reverse) {
    const centre=mul(ring.reduce(add,[0,0,0]),1/ring.length), n=reverse?mul(w,-1):w;
    for (let i=0;i<ring.length;i++) {
      const j=(i+1)%ring.length;
      emit(p,centre,ring[reverse?j:i],ring[reverse?i:j],n,n,n);
    }
  }
  // Huit cordons en selle : section elliptique fermée, écailles de solidification
  // et teintes thermiques discrètes. Pas de sphères factices aux nœuds.
  function weld(p,centre,w,rand) {
    const [u,v]=frame(w), n=18, m=5, path=[], es=[], phase=(rand()-.5)*.8;
    const amp=.00070+.00015*rand();
    for (let i=0;i<n;i++) {
      const t=TAU*i/n, e=radial(u,v,t); es.push(e);
      const tige=saddle(w,e,.0141)+.00065+.00040*Math.cos(6*t+phase-.45);
      path.push(add(centre,add(mul(e,.01505+.00022*Math.cos(6*t+phase)),mul(w,tige))));
    }
    const points=[], normals=[];
    for (let i=0;i<n;i++) {
      const tangent=unit(sub(path[(i+1)%n],path[(i+n-1)%n]));
      const U=unit(sub(es[i],mul(tangent,dot(es[i],tangent)))), V=cross(tangent,U);
      const t=TAU*i/n, petale=Math.cos(6*t+phase), f=1+amp/.0024*petale;
      const a=.0024*f, b=.00165*(1+.24*petale), ring=[], ns=[];
      for (let j=0;j<m;j++) {
        const q=TAU*j/m, c=Math.cos(q), s=Math.sin(q);
        ring.push(add(path[i],add(mul(U,a*c),mul(V,b*s))));
        ns.push(unit(add(mul(U,c/a),mul(V,s/b))));
      }
      points.push(ring); normals.push(ns);
    }
    // U × V = tangente ; le profil précède le déplacement longitudinal.
    for (let i=0;i<n;i++) strip(p,points[i],points[(i+1)%n],normals[i],normals[(i+1)%n],false);
  }
  B.poste[NOM] = {
    placement: { recul:[.4,1.3], pas:1.05, souplesse:0, rayon:.43, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, rand=rng(seed(o.graine));
      const pieces=[], palette=Object.create(null);
      function piece(nom,mat,couleur) {
        if (!palette[nom]) { palette[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM}; pieces.push(palette[nom]); }
        return palette[nom];
      }
      const acier=piece('inox-miroir',1.25,[.63,.66,.68]);
      const interne=piece('alesage',1.125,[.105,.115,.12]);
      const or=piece('tig-petales-or',1.25,[.64,.42,.19]);
      const paille=piece('tig-paille',1.25,[.70,.53,.30]);
      const bronze=piece('tig-bronze',1.25,[.43,.25,.13]);
      const n=loin?6:14;
      function tube(a,b,joinA,joinB,index) {
        const w=unit(sub(b,a)), [u,v]=frame(w), e=Array.from({length:n},(_,i)=>radial(u,v,TAU*i/n));
        const ra=e.map(q=>add(a,add(mul(q,joinA?.0142:R),mul(w,joinA?saddle(w,q,.0142)-.001:0))));
        const rb=e.map(q=>add(b,add(mul(q,joinB?.0142:R),mul(w,joinB?-saddle(mul(w,-1),q,.0142)+.001:0))));
        const choix=[or,paille,or,bronze,paille,or,or,bronze];
        let debut=ra, fin=rb;
        if (joinA) {
          debut=ra.map((p,i)=>add(p,add(mul(w,.0045),mul(e[i],R-.0142))));
          strip(loin?choix[index%8]:acier,ra,debut,e,e,false);
        }
        if (joinB) {
          fin=rb.map((p,i)=>add(p,add(mul(w,-.0045),mul(e[i],R-.0142))));
          strip(loin?choix[(index+1)%8]:acier,fin,rb,e,e,false);
        }
        strip(acier,debut,fin,e,e,false);
        function end(ring,c,attached,start) {
          if (attached||loin) { cap(attached?acier:interne,ring,w,start); return; }
          // Chant de coupe et alésage de 25,6 mm, profondeur visible 24 mm.
          const normal=start?mul(w,-1):w, ns=e.map(()=>normal), inside=e.map(q=>mul(q,-1));
          const lip=e.map(q=>add(c,mul(q,.0128))), deep=lip.map(p=>add(p,mul(normal,-.024)));
          strip(acier,ring,lip,ns,ns,start);
          if (start) strip(interne,lip,deep,inside,inside,true);
          else strip(interne,deep,lip,inside,inside,true);
          cap(interne,deep,w,start);
        }
        end(ra,a,joinA,true); end(rb,b,joinB,false);
        if (!loin) {
          if (joinA) weld(choix[index%8],a,w,rand);
          if (joinB) weld(choix[(index+1)%8],b,mul(w,-1),rand);
        }
      }
      // Section latérale triangulée et deux départs transversaux. Dimensions hors
      // tout choisies pour un tronçon de démonstration ; diamètre nominal 30 mm.
      const y=.018, h=.285, z=-.145;
      const low=x=>[x,y,z], high=x=>[x,h,z];
      tube(low(-.36),low(.36),false,false,0);
      tube(high(-.36),high(.36),false,false,0);
      tube(low(-.30),high(-.30),true,true,0);
      tube(low(.30),high(.30),true,true,2);
      tube(low(-.185),high(.185),true,true,4);
      tube(low(-.245),[-.245,y,.19],true,false,6);
      tube(low(.245),[.245,y,.19],true,false,7);
      // Le point le plus bas (cordon compris) repose sur y=0. Chaque tableau
      // n'est translaté qu'une fois, même s'il est partagé entre triangles.
      let ymin=Infinity; const points=new Set();
      for (const p of pieces) for (const t of p.tri) for(let i=0;i<3;i++) { points.add(t[i]); ymin=Math.min(ymin,t[i][1]); }
      for (const p of points) p[1]-=ymin;
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
