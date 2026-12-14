(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Repere metrique : x avant, y haut, z droite. Montage au plan y=0.
  const NOM = 'aileron-fleche', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  const angle = x => Number.isFinite(x) ? clamp(x,-8,32)*Math.PI/180 : 10*Math.PI/180;
  function seed(g) {
    if (Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 46;
    let h=2166136261;
    for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Anneaux en ordre direct, autour d'un axe de la premiere vers la derniere section.
  // Normales ponderees par angle sur les flancs ; plis nets aux bouchons usines.
  function volume(piece, rings, axe, lisse=true) {
    const n=rings[0].length, m=rings.length, p=rings.flat(), f=[];
    for(let k=0;k<m-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      f.push([a,b,c],[a,c,d]);
    }
    const sums=p.map(()=>[0,0,0]);
    for(const t of f) {
      const v=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const i=t[j], a=sub(p[t[(j+1)%3]],p[i]), b=sub(p[t[(j+2)%3]],p[i]);
        sums[i]=add(sums[i],mul(v,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const smooth=sums.map(unit);
    for(const t of f) {
      const v=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      const normals=t.map(i=>lisse && dot(v,smooth[i])>1e-6?smooth[i]:v);
      piece.tri.push([...t.map(i=>p[i]),...normals]);
    }
    for(let i=1;i<n-1;i++) {
      const k=(m-1)*n, a=mul(axe,-1), b=axe;
      piece.tri.push([p[0],p[i+1],p[i],a,a,a], [p[k],p[k+i],p[k+i+1],b,b,b]);
    }
  }
  function tube(piece,a,b,r,n,phase=0) {
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
    volume(piece,[a,b].map(c=>Array.from({length:n},(_,i)=>{
      const t=phase+i*TAU/n;
      return add(c,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t))));
    })),w,n>6);
  }
  // Pattes rectangulaires a chanfrein constant ; ordre direct autour de +y.
  function rectangle(piece,x,z,levels,loin) {
    const rings=levels.map(([y,hx,hz,dx=0])=>{
      const b=loin?0:Math.min(.004,hx*.22,hz*.22);
      const contour=b?[[hx-b,-hz],[-hx+b,-hz],[-hx,-hz+b],[-hx,hz-b],[-hx+b,hz],[hx-b,hz],[hx,hz-b],[hx,-hz+b]]:
        [[hx,-hz],[-hx,-hz],[-hx,hz],[hx,hz]];
      return contour.map(([a,c])=>[x+dx+a,y,z+c]);
    });
    // Contour direct autour de +y.
    volume(piece,rings,[0,1,0],false);
  }
  const courbe = x => .315 + .17*(.25-x);
  const lead = z => .25-.12*Math.abs(z)/.8;
  const hinge = z => -.045-.065*Math.abs(z)/.8;
  const trail = z => -.235-.015*Math.abs(z)/.8;
  // Profil ferme, bord d'attaque arrondi, bord de fuite mince mais non degenere.
  function profil(piece,zs,n,volet,alpha) {
    const rings=zs.map(z=>Array.from({length:n},(_,i)=>{
      const t=i*TAU/n, q=(1-Math.cos(t))*.5;
      const a=volet?hinge(z)-.006:lead(z), b=volet?trail(z):hinge(z);
      const x=a+(b-a)*q;
      const ep=(volet?.010:.026)*(1-.18*Math.abs(z)/.8)*(1.36-.89*q);
      const cambrure=-(volet?.003:.009)*Math.sin(Math.PI*q);
      const y=courbe(x)+cambrure+ep*Math.sin(t);
      if(!volet) return [x,y,z];
      const px=hinge(z),py=courbe(px),dx=x-px,dy=y-py;
      return [px+dx*Math.cos(alpha)+dy*Math.sin(alpha),py-dx*Math.sin(alpha)+dy*Math.cos(alpha),z];
    }));
    volume(piece,rings,[0,0,1]);
  }
  const stations=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));
  B.poste[NOM] = {
    placement: { recul:[0,0],pas:2,souplesse:0,rayon:.84,raccord:0 },
    // voletGauche et voletDroit en degres : configurations independantes, sans animation implicite.
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const g=seed(o.graine), nuance=(g%101)/100, pieces=[];
      function piece(nom,mat,couleur) {
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;
      }
      const carbone=[.019+.004*nuance,.021+.004*nuance,.025+.004*nuance];
      const principal=piece('plan-carbone',7.125,carbone.slice());
      profil(principal,stations(-.8,.8,loin?3:13),loin?8:32,false,0);
      const inox=piece('supports-inox',1.125,[.47,.50,.53]);
      const platines=piece('platines-inox',1.125,[.36,.40,.43]);
      const boulons=piece('boulons',1.25,[.58,.62,.65]);
      const charnieres=piece('charnieres',1.125,[.26,.29,.32]);
      const corps=piece('verins-corps',1.125,[.28,.31,.34]);
      const tiges=piece('verins-tiges',1.25,[.65,.68,.71]);
      const rondelles=loin?boulons:piece('rondelles',1.125,[.28,.31,.33]);
      for(const s of [-1,1]) {
        const alpha=angle(s<0?o.voletGauche:o.voletDroit);
        const flap=piece(s<0?'volet-gauche':'volet-droit',7.125,carbone.slice());
        profil(flap,s<0?stations(-.8,-.006,loin?2:7):stations(.006,.8,loin?2:7),loin?8:24,true,alpha);
        const z=s*.46, x=.035;
        rectangle(platines,x,z,[[0,.083,.045],[.012,.083,.045]],loin);
        rectangle(inox,x,z,[[.012,.029,.022],[.322,.026,.018,-.015]],loin);
        rectangle(platines,x-.015,z,[[.322,.051,.030],[.336,.051,.030]],loin);
        for(const dx of [-.058,.058]) for(const dz of loin?[0]:[-.028,.028]) {
          const a=[x+dx,.012,z+dz];
          if(!loin) tube(rondelles,a,add(a,[0,.002,0]),.0085,12);
          tube(boulons,add(a,[0,loin?0:.002,0]),add(a,[0,.009,0]),.0065,6,Math.PI/6);
        }
        const hz=s*.57,hx=hinge(hz),hy=courbe(hx);
        for(const h of [s*.22,hz]) {
          const a=hinge(h),b=courbe(a);
          tube(charnieres,[a,b,h-.024],[a,b,h+.024],.008,loin?5:12);
        }
        const fixe=[x-.012,.16,z], dx=-.075,dy=-.005;
        const mobile=[hx+dx*Math.cos(alpha)+dy*Math.sin(alpha),hy-dx*Math.sin(alpha)+dy*Math.cos(alpha),hz];
        const milieu=add(fixe,mul(sub(mobile,fixe),.61));
        tube(corps,fixe,milieu,.011,loin?5:12);
        tube(tiges,milieu,mobile,.0055,loin?5:12);
        if(!loin) {
          tube(charnieres,add(fixe,[0,0,-.013]),add(fixe,[0,0,.013]),.010,8);
          tube(charnieres,add(mobile,[0,0,-.010]),add(mobile,[0,0,.010]),.006,8);
          const haut=add(mobile,[.008*Math.sin(alpha),.008*Math.cos(alpha),0]);
          tube(charnieres,mobile,haut,.007,8);
          for(const dx of [-.036,.036]) tube(boulons,[x-.015+dx,.316,z],[x-.015+dx,.322,z],.005,6);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
