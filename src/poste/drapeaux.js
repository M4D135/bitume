(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const fini = (v,d) => Number.isFinite(v) ? v : d;
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  function seed(g) {
    if (Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 7;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h^g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  function hasard(g,i) {
    let h = (g ^ Math.imul(i+1,0x9e3779b1)) >>> 0;
    h = Math.imul(h^(h>>>16),0x7feb352d);
    h = Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967296;
  }
  function triangle(p,a,b,c,na,nb,nc) {
    p.tri.push([a,b,c,na,nb,nc]);
  }
  function plat(p,a,b,c) {
    const n=unit(cross(sub(b,a),sub(c,a)));
    triangle(p,a,b,c,n,n,n);
  }
  // Profil axial fermé : normales lisses sur les flancs, caps à arête franche.
  function tube(p,a,b,profil,n) {
    const w=unit(sub(b,a));
    const u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)), v=cross(w,u);
    const d=Math.hypot(...sub(b,a));
    const radial=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));
    const pts=profil.map(([t,r])=>radial.map(q=>add(add(a,mul(w,d*t)),mul(q,r))));
    const normales=profil.map(([t,r],j)=>{
      const [t0,r0]=profil[Math.max(0,j-1)], [t1,r1]=profil[Math.min(profil.length-1,j+1)];
      const pente=(r1-r0)/(d*(t1-t0));
      return radial.map(q=>unit(sub(q,mul(w,pente))));
    });
    for(let k=0;k<pts.length-1;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n, A=pts[k], C=pts[k+1], N=normales[k], M=normales[k+1];
      triangle(p,A[i],A[j],C[j],N[i],N[j],M[j]);
      triangle(p,A[i],C[j],C[i],N[i],M[j],M[i]);
    }
    const bas=add(a,mul(w,d*profil[0][0])), haut=add(a,mul(w,d*profil.at(-1)[0]));
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      triangle(p,bas,pts[0][j],pts[0][i],mul(w,-1),mul(w,-1),mul(w,-1));
      triangle(p,haut,pts.at(-1)[i],pts.at(-1)[j],w,w,w);
    }
  }
  // Une membrane mince et fermée, deux faces indépendantes, ourlet arrondi.
  // u = guindant -> battant, v = haut -> bas. Ondes voyageuses, pas de hasard temporel.
  function toile(p,x,z,L,H,vent,phase,g,i,loin) {
    const nu=loin?6:18, nv=loin?2:9;
    const repos=TAU*hasard(g,i), phi=phase+repos, deploiement=Math.sqrt(vent);
    const extension=.155+.79*deploiement;
    const amplitude=.29*deploiement;
    function position(u,v) {
      const libre=u*u*(3-2*u), bord=Math.sin(Math.PI*v);
      const onde=TAU*(1.45*u-.19*v)-phi;
      const pli=TAU*(2.5*u+.38*v)-2*phi;
      const mou=.78*(1-deploiement);
      return [x+.088+L*extension*u - .11*vent*libre*(.5+.5*Math.cos(onde+.7*v))
          +.035*(1-deploiement)*Math.sin(Math.PI*u)*Math.sin(TAU*v+repos),
        7.79-H*v-L*mou*u-.085*deploiement*Math.sin(Math.PI*u)
          +libre*.195*deploiement*Math.sin(onde+.8*v)
          +.045*(1-deploiement)*libre*Math.sin(TAU*(u+.3*v)+repos),
        z+libre*(amplitude*Math.sin(onde)+(.10*deploiement)*Math.sin(pli))
          +.105*(1-deploiement)*u*Math.sin(TAU*(1.5*v+.4*u)+repos)
          +.035*u*bord];
    }
    const grille=[], normale=[];
    for(let a=0;a<=nu;a++) for(let b=0;b<=nv;b++) {
      const u=a/nu,v=b/nv,e=.0001;
      const q=position(u,v);
      const n=unit(cross(sub(position(u+e,v),position(u-e,v)),sub(position(u,v+e),position(u,v-e))));
      grille.push(q); normale.push(n);
    }
    const ep=j=>j%(nv+1)===0||j%(nv+1)===nv||j<nv+1||j>=nu*(nv+1) ? .004 : .0015;
    const faces=[grille.map((q,j)=>add(q,mul(normale[j],ep(j)))),grille.map((q,j)=>sub(q,mul(normale[j],ep(j))))];
    const id=(a,b)=>a*(nv+1)+b;
    // Normales calculées à partir des facettes réelles de chaque LOD.
    for(let cote=0;cote<2;cote++) {
      const pts=faces[cote], ns=pts.map(()=>[0,0,0]), fs=[];
      function face(a,b,c) {
        if(cote) [b,c]=[c,b];
        fs.push([a,b,c]);
        const n=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));
        for(const j of [a,b,c]) ns[j]=add(ns[j],n);
      }
      for(let a=0;a<nu;a++) for(let b=0;b<nv;b++) {
        const A=id(a,b), B=id(a+1,b), C=id(a+1,b+1), D=id(a,b+1);
        face(A,B,C); face(A,C,D);
      }
      const n=ns.map(unit);
      for(const [a,b,c] of fs) {
        const f=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
        const ajuste=q=>dot(q,f)>.04?q:unit(add(q,mul(f,.04-dot(q,f))));
        triangle(p,pts[a],pts[b],pts[c],ajuste(n[a]),ajuste(n[b]),ajuste(n[c]));
      }
    }
    // Contour de la face avant, fermé vers la face arrière (3 à 8 mm).
    function rive(a,b) {
      const A=faces[0][a], B=faces[0][b], C=faces[1][b], D=faces[1][a];
      plat(p,B,A,D); plat(p,B,D,C);
    }
    for(let a=0;a<nu;a++) { rive(id(a,0),id(a+1,0)); rive(id(a+1,nv),id(a,nv)); }
    for(let b=0;b<nv;b++) { rive(id(nu,b),id(nu,b+1)); rive(id(0,b+1),id(0,b)); }
  }
  B.poste['drapeaux']={
    placement:{recul:[4,10],pas:22,souplesse:.95,rayon:6.3,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const g=seed(o.graine), loin=o.niveau===1, vent=clamp(fini(o.vent,0),0,1);
      const phase=fini(o.phase,0)%TAU, pieces=[];
      function piece(nom,mat,couleur) {
        const p={nom:'poste-drapeaux-'+nom,tri:[],mat,couleur,groupe:'drapeaux'};
        pieces.push(p); return p;
      }
      const mats=piece('mats',1.125,[.44,.47,.49]);
      const socles=piece('socles',23,[.26,.25,.23]);
      const ferrures=piece('ferrures',1.25,[.33,.36,.38]);
      const cordes=loin?null:piece('drisses',29.125,[.43,.42,.37]);
      const couleurs=[[.40,.035,.026],[.025,.105,.27],[.78,.65,.39]];
      for(let i=0;i<3;i++) {
        const x=(i-1)*3.5,z=(i===1?.12:0), n=loin?6:12;
        const H=1.28+.12*hasard(g,i+4), L=2.35+.10*hasard(g,i+7);
        tube(mats,[x,0,z],[x,8,z],loin?[[0,.087],[.97,.048],[1,.041]]:
          [[0,.087],[.012,.087],[.38,.074],[.74,.060],[.982,.048],[.994,.047],[1,.030]],n);
        tube(socles,[x,0,z],[x,.13,z],loin?[[0,.22],[1,.18]]:[[0,.23],[.76,.23],[1,.18]],loin?6:10);
        if(!loin) {
          tube(ferrures,[x,.13,z],[x,.20,z],[[0,.124],[1,.124]],10);
          for(let k=0;k<4;k++) {
            const a=(k+.5)*TAU/4, bx=x+.103*Math.cos(a), bz=z+.103*Math.sin(a);
            tube(ferrures,[bx,.20,bz],[bx,.22,bz],[[0,.014],[1,.014]],4);
          }
          tube(ferrures,[x,7.88,z],[x,7.95,z],[[0,.067],[1,.067]],10);
          tube(cordes,[x-.077,.22,z],[x-.06,7.88,z],[[0,.006],[1,.006]],5);
        }
        // Deux attaches courtes, proches du guindant, conservées aux deux LOD.
        for(const y of [7.79,7.79-H])
          tube(ferrures,[x+.045,y,z],[x+.09,y,z],[[0,.017],[1,.017]],loin?3:6);
        toile(piece(['rouge','bleu','ocre'][i],29.125,couleurs[i]),x,z,L,H,vent,phase,g,i,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
