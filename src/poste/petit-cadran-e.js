(function(B){'use strict';B.poste=B.poste||{};
  // Instrument analogique de 55 mm, face vers le pilote (-x), axe x.
  // Les couleurs sont linéaires ; l'éclairage fournit les reflets du métal.
  const NOM = 'petit-cadran-e', R = .0275, TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
  const pol = (x,r,a) => [x,R+r*Math.cos(a),r*Math.sin(a)];
  const rad = (a,x=0,r=1) => [x,r*Math.cos(a),r*Math.sin(a)];
  const pos = (x,r,t,a) => [x,R+r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a)];
  function graine32(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g==='string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 46;
  }
  function tirage(g) { let h=(g+0x9e3779b9)>>>0; h=Math.imul(h^(h>>>16),0x21f0aaad); h=Math.imul(h^(h>>>15),0x735a2d97); return ((h^(h>>>15))>>>0)/4294967296; }
  function tri(p,a,b,c,na,nb,nc) { p.tri.push([a,b,c,na,nb,nc]); }
  function plat(p,a,b,c) { const n=unit(cross(sub(b,a),sub(c,a))); tri(p,a,b,c,n,n,n); }
  function quad(p,a,b,c,d,na,nb,nc,nd) { tri(p,a,b,c,na,nb,nc); tri(p,a,c,d,na,nc,nd); }
  // Profil annulaire fermé, ordonné dans le sens trigonométrique (x,r).
  // Normales analytiques du profil, lissées sur le pourtour et le chanfrein.
  function anneau(p,profil,n) {
    const m=profil.length;
    const normales=profil.map((v,i)=>{
      const a=profil[(i+m-1)%m], b=profil[(i+1)%m];
      const u=unit([v[1]-a[1],a[0]-v[0]]), w=unit([b[1]-v[1],v[0]-b[0]]);
      return unit([u[0]+w[0],u[1]+w[1]]);
    });
    const P=profil.map(([x,r])=>Array.from({length:n},(_,j)=>pol(x,r,j*TAU/n)));
    const N=normales.map(([x,r])=>Array.from({length:n},(_,j)=>rad(j*TAU/n,x,r)));
    for(let i=0;i<m;i++) for(let j=0;j<n;j++) {
      const k=(i+1)%m,l=(j+1)%n;
      quad(p,P[i][j],P[k][j],P[k][l],P[i][l],N[i][j],N[k][j],N[k][l],N[i][l]);
    }
  }
  // Corps cylindrique étanche, faces planes et flanc à normales radiales.
  function cylindre(p,avant,arriere,r,n,encastre) {
    const A=[],D=[],I=[],N=[],C=[], f=[-1,0,0], b=[1,0,0];
    const ca=[avant,R,0], cd=[arriere,R,0];
    for(let j=0;j<n;j++) {
      const a=j*TAU/n;
      A.push(pol(avant-(encastre?.0008:0),r,a)); D.push(pol(arriere,r,a)); N.push(rad(a));
      if(encastre){I.push(pol(avant,r-.0016,a)); C.push(rad(a,-2/Math.sqrt(5),-1/Math.sqrt(5)));}
    }
    const F=encastre?I:A;
    for(let j=0;j<n;j++) {const k=(j+1)%n;
      tri(p,ca,F[k],F[j],f,f,f); tri(p,cd,D[j],D[k],b,b,b);
      quad(p,D[j],A[j],A[k],D[k],N[j],N[j],N[k],N[k]);
      if(encastre) quad(p,A[j],I[j],I[k],A[k],C[j],C[j],C[k],C[k]);
    }
  }
  // Prisme fermé ; contour (rayon,tangente) trigonométrique.
  // Les arêtes des marques en relief restent nettes, pas de lissage du plan.
  function prisme(p,contour,a,avant,arriere) {
    const A=contour.map(([r,t])=>pos(avant,r,t,a));
    const D=contour.map(([r,t])=>pos(arriere,r,t,a));
    for(let j=1;j<A.length-1;j++){plat(p,A[0],A[j+1],A[j]);plat(p,D[0],D[j],D[j+1]);}
    for(let j=0;j<A.length;j++){const k=(j+1)%A.length;plat(p,D[j],A[j],A[k]);plat(p,D[j],A[k],D[k]);}
  }
  // LOD : marquages plans décalés du fond, relief réservé au niveau 0.
  function marqueLointaine(p,a,r0,r1,largeur) {
    const x=-.00405, f=[-1,0,0];
    const A=pos(x,r0,-largeur,a),B=pos(x,r1,-largeur,a),C=pos(x,r1,largeur,a),D=pos(x,r0,largeur,a);
    quad(p,A,D,C,B,f,f,f,f);
  }
  // Capuchon lenticulaire fermé : huit côtés au LOD, pas de pivot carré.
  function capuchon(p,n) {
    const a=[-.0062,R,0], b=[-.00515,R,0], x=-.00582, r=.0023;
    const P=Array.from({length:n},(_,j)=>pol(x,r,j*TAU/n));
    const A=[-1,0,0],D=[1,0,0];
    const N=Array.from({length:n},(_,j)=>rad(j*TAU/n));
    for(let j=0;j<n;j++){const k=(j+1)%n;tri(p,a,P[k],P[j],A,N[k],N[j]);tri(p,b,P[j],P[k],D,N[j],N[k]);}
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:R,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const corps=piece('fond-boitier',7,[.010,.009,.0075]);
      cylindre(corps,-.0038,.0195,.0261,loin?16:48,!loin);
      const chrome=piece('lunette-chromee',1.25,[.39,.35,.30]);
      const profil=loin?[[.0008,R],[-.0063,.0264],[-.0028,.0251]]:
        [[.0008,.0270],[-.0004,R],[-.0045,R],[-.0060,.0269],[-.0063,.0261],[-.0045,.0254],[.0008,.0254]];
      anneau(chrome,profil,loin?16:48);
      const petits=piece('graduations-secondaires',18.125,[.30,.23,.16]);
      const grands=piece('graduations-principales',18.125,[.46,.35,.24]);
      for(let j=0;j<20;j++) {
        const a=(-135+270*j/19)*Math.PI/180, majeure=j%5===0||j===19;
        const p=majeure?grands:petits,r1=.0238,r0=r1-(majeure?.0035:(j%2===0?.00215:.00175)),w=majeure?.00037:.00024;
        if(loin) marqueLointaine(p,a,r0,r1,w);
        else prisme(p,[[r0,-w],[r1,-w],[r1,w],[r0,w]],a,-.00422,-.0038);
      }
      const valeur=typeof o.valeur==='number'&&Number.isFinite(o.valeur)?Math.max(0,Math.min(1,o.valeur)):.04+.115*tirage(graine32(o.graine));
      const angle=(-135+270*valeur)*Math.PI/180;
      const aiguille=piece('aiguille-orange',17,[.72,.125,.014]);
      const contour=loin?[[-.0034,-.00075],[.0205,0],[-.0034,.00075]]:
        [[-.0034,-.00075],[.0024,-.00080],[.0205,0],[.0024,.00080],[-.0034,.00075]];
      prisme(aiguille,contour,angle,-.0056,-.00465);
      const moyeu=piece('moyeu',1.125,[.046,.037,.027]);
      capuchon(moyeu,loin?8:20);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
