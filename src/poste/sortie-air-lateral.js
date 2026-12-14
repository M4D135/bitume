(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Deux évents par flanc, x avant, y haut, z droite. Origine au bas des pièces.
  // u = x local, v = hauteur autour du centre, w = profondeur vers l'extérieur.
  const NOM = 'sortie-air-lateral';
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
  function seed(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g==='string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function tirage(g) {
    let h=g>>>0;
    return () => { h=(h+0x6d2b79f5)>>>0; let t=Math.imul(h^(h>>>15),h|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Normales par angle de sommet ; les plis d'usinage restent francs.
  // La réflexion du flanc gauche inverse également l'ordre des indices.
  function mesh(piece,p,f,cx,s,bandes) {
    const normales=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    const adj=p.map(()=>[]);
    f.forEach((t,k)=>t.forEach((i,j)=>{
      const a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
      adj[i].push([k,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    const world=p.map(([u,v,w])=>[cx+u,.05+v,s*(.68+w)]);
    f.forEach((t,k)=>{
      const order=s>0?t:[t[0],t[2],t[1]];
      const ns=order.map(i=>{
        const a=[0,0,0],n=normales[k];
        for(const [j,w] of adj[i]) if(dot(n,normales[j])>.45 && (!bandes || bandes[j]===bandes[k]))
          for(let d=0;d<3;d++) a[d]+=normales[j][d]*w;
        const u=unit(a); return [u[0],u[1],s*u[2]];
      });
      piece.tri.push([...order.map(i=>world[i]),...ns]);
    });
  }
  // Anneaux rectangulaires arrondis, ouverts au centre et fermés dans leur épaisseur.
  function contour(a,b,r,n,w) {
    const p=[];
    for(let k=0;k<4;k++) for(let j=0;j<n;j++) {
      const t=k*Math.PI/2+j*Math.PI/(2*(n-1));
      const x=(k===0||k===3?1:-1)*(a-r), y=(k<2?1:-1)*(b-r);
      p.push([x+r*Math.cos(t),y+r*Math.sin(t),w]);
    }
    return p;
  }
  function anneau(piece,profil,n,cx,s) {
    const p=profil.flatMap(([a,b,r,w])=>n===1?[[a,b,w],[-a,b,w],[-a,-b,w],[a,-b,w]]:contour(a,b,r,n,w));
    const m=4*n,f=[],bandes=[];
    for(let k=0;k<profil.length;k++) for(let i=0;i<m;i++) {
      const a=k*m+i,b=k*m+(i+1)%m,c=((k+1)%profil.length)*m+(i+1)%m,d=((k+1)%profil.length)*m+i;
      f.push([a,b,c],[a,c,d]);
      bandes.push(k===1?0:k,k===1?0:k);
    }
    mesh(piece,p,f,cx,s,profil.length===5?bandes:undefined);
  }
  // Extrusion fermée d'une section convexe CCW dans le plan (y,w).
  function prisme(piece,section,x0,x1,cx,s) {
    const n=section.length,p=[...section.map(([v,w])=>[x0,v,w]),...section.map(([v,w])=>[x1,v,w])],f=[];
    for(let i=1;i<n-1;i++) f.push([0,i+1,i],[n,n+i,n+i+1]);
    for(let i=0;i<n;i++) { const j=(i+1)%n; f.push([i,j,j+n],[i,j+n,i+n]); }
    mesh(piece,p,f,cx,s);
  }
  function lamelle(piece,v,angle,loin,cx,s) {
    const l=loin?.010:.012,t=.00135, a=Math.sin(angle), b=Math.cos(angle);
    const section=loin?[[-l,0],[l,-t],[l,t]]:[[-l,0],[-l+.0018,-t],[l-.0018,-t],[l,0],[l-.0018,t],[-l+.0018,t]];
    prisme(piece,section.map(([u,k])=>[v+a*u-b*k,(loin?-.013:-.011)+b*u+a*k]),loin?-.0695:-.0615,loin?.0695:.0615,cx,s);
  }
  function pivot(piece,v,x0,x1,cx,s) {
    const p=Array.from({length:4},(_,i)=>[v+.0018*Math.cos(i*Math.PI/2),-.011+.0018*Math.sin(i*Math.PI/2)]);
    prisme(piece,p,x0,x1,cx,s);
  }
  // Tête de fixation chanfreinée, huit pans, normale de face polie.
  function vis(piece,u,cx,s) {
    const p=[],f=[];
    for(const [r,w] of [[.0025,.001],[.0018,.0021]]) for(let i=0;i<8;i++) {
      const a=Math.PI/8+i*Math.PI/4; p.push([u+r*Math.cos(a),r*Math.sin(a),w]);
    }
    for(let i=1;i<7;i++) f.push([0,i+1,i],[8,8+i,9+i]);
    for(let i=0;i<8;i++){const j=(i+1)%8;f.push([i,j,j+8],[i,j+8,i+8]);}
    mesh(piece,p,f,cx,s);
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:1.01,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const angle=Math.max(-45,Math.min(45,Number.isFinite(o.angle)?o.angle:35))*Math.PI/180;
      const r=tirage(seed(o.graine)), pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const cadre=piece('cadres',1.125,[.065,.070,.075]);
      const nuance=.94+.10*r();
      const inox=piece('lamelles-inox',1.125,[.46,.48,.50].map(c=>c*nuance));
      const conduit=loin?null:piece('conduits',7.375,[.018,.021,.024]);
      const axes=loin?null:piece('axes-inox',1.25,[.32,.34,.36]);
      const visserie=loin?null:piece('fixations',1.25,[.48,.49,.50]);
      for(const s of [-1,1]) for(const cx of [-.65,.65]) {
        const profil=loin?[[.075,.05,0,-.023],[.075,.05,0,.001],[.063,.038,0,-.002]]:
          [[.075,.05,.009,-.009],[.075,.05,.009,-.001],[.073,.048,.007,.001],[.064,.039,.006,.001],[.064,.039,.006,-.009]];
        anneau(cadre,profil,loin?1:3,cx,s);
        if(!loin) anneau(conduit,[[.066,.041,.007,-.009],[.064,.039,.006,-.008],[.057,.033,.006,-.048]],2,cx,s);
        for(const v of loin?[-.025,0,.025]:[-.027,-.009,.009,.027]) {
          lamelle(inox,v,angle,loin,cx,s);
          if(!loin) {pivot(axes,v,-.066,-.061,cx,s);pivot(axes,v,.061,.066,cx,s);}
        }
        if(!loin) {vis(visserie,-.0695,cx,s);vis(visserie,.0695,cx,s);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
