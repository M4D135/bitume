(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const NOM = 'derive-centrale';
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v/Math.hypot(...a));
  // Anneaux CCW vus depuis la direction positive de l'axe du loft.
  // Flancs lissés, bouchons plans à normales indépendantes (pli industriel).
  function loft(piece, rings, axe) {
    const n = rings[0].length, m = rings.length, p = rings.flat();
    const f = [], norm = p.map(() => [0,0,0]);
    for (let k=0;k<m-1;k++) for (let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      f.push([a,b,c],[a,c,d]);
    }
    for (const t of f) {
      const u=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const a=t[j],v=sub(p[t[(j+1)%3]],p[a]),w=sub(p[t[(j+2)%3]],p[a]);
        const angle=Math.atan2(Math.hypot(...cross(v,w)),dot(v,w));
        for(let l=0;l<3;l++) norm[a][l]+=u[l]*angle;
      }
    }
    const smooth=norm.map(unit);
    for(const [a,b,c] of f) piece.tri.push([p[a],p[b],p[c],smooth[a],smooth[b],smooth[c]]);
    for(const k of [0,m-1]) {
      const r=rings[k], centre=[0,1,2].map(j=>r.reduce((s,v)=>s+v[j],0)/n);
      const normal=axe.map(v=>k?v:-v);
      for(let i=0;i<n;i++) {
        const a=r[i],b=r[(i+1)%n];
        piece.tri.push(k?[centre,a,b,normal,normal,normal]:[centre,b,a,normal,normal,normal]);
      }
    }
  }
  // NACA 0008 à bord de fuite fini ; t est mesuré depuis le bord d'attaque (+x).
  function profil(y, avant, corde, ep, n) {
    const r=[];
    function point(i,signe) {
      const t=(1-Math.cos(Math.PI*i/n))/2;
      const z=5*ep*corde*(.2969*Math.sqrt(t)-.1260*t-.3516*t*t+.2843*t*t*t-.1015*t*t*t*t);
      return [avant-corde*t,y,signe*z];
    }
    for(let i=0;i<=n;i++) r.push(point(i,1));
    for(let i=n;i>=1;i--) r.push(point(i,-1));
    return r.reverse();
  }
  // Semelles chanfreinées et axes traversants en inox, deux fixations au pied.
  function semelle(piece,x,loin) {
    const rings=(loin?[[0,1],[.016,1]]:[[0,.87],[.003,1],[.013,1],[.016,.86]]).map(([y,s])=>{
      const w=.039*s,d=.034*s,c=.007*s;
      const contour=loin?[[w,-d],[-w,-d],[-w,d],[w,d]]:[[w,-d+c],[w-c,-d],[-w+c,-d],[-w,-d+c],[-w,d-c],[-w+c,d],[w-c,d],[w,d-c]];
      return contour.map(([u,v])=>[x+u,y,v]);
    });
    loft(piece,rings,[0,1,0]);
    // Deux oreilles de chape par semelle, avec une tête arrondie autour de l'axe.
    const contour=loin?[[-.024,.012],[.024,.012],[.017,.064],[-.017,.064]]:[[-.024,.012],[.024,.012]];
    if(!loin) for(let i=0;i<=8;i++) {const a=Math.PI*i/8;contour.push([.021*Math.cos(a),.047+.021*Math.sin(a)]);}
    for(const [a,b] of [[-.032,-.017],[.017,.032]]) {
      loft(piece,[a,b].map(z=>contour.map(([u,y])=>[x+u,y,z])),[0,0,1]);
    }
  }
  function pivot(piece,x,loin) {
    const n=loin?6:16;
    const section=loin?[[-.042,.014],[.042,.014]]:[[-.043,.011],[-.040,.015],[-.031,.015],[-.029,.011],[.029,.011],[.031,.015],[.040,.015],[.043,.011]];
    const rings=section.map(([z,r])=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n;
      return [x+r*Math.cos(a),.047+r*Math.sin(a),z];
    }));
    loft(piece,rings,[0,0,1]);
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:1, souplesse:0, rayon:.23, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p);return p;
      };
      const carbone=piece('carbone',7.125,[.042,.050,.070]);
      const n=loin?6:18;
      const sections=loin?[[.030,.2,.4,.080],[.36,.159,.355,.079],[.75,.096,.275,.073],[.9,.046,.202,.072]]:
        [[.030,.2,.4,.080],[.048,.2,.4,.080],[.12,.194,.393,.080],[.24,.177,.375,.080],[.36,.159,.355,.079],[.48,.139,.331,.077],[.60,.120,.307,.075],[.72,.101,.282,.074],[.81,.086,.262,.073],[.87,.074,.244,.072],[.895,.056,.217,.072],[.9,.046,.202,.072]];
      loft(carbone,sections.map(s=>profil(...s,n)),[0,1,0]);
      const socles=piece('semelles-inox',1.125,[.24,.27,.31]);
      const axes=piece('pivots-inox',1.25,[.49,.53,.58]);
      for(const x of [-.118,.118]) {semelle(socles,x,loin);pivot(axes,x,loin);}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
