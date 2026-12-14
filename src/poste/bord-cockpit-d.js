(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='bord-cockpit-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Courbe de l'ouverture: plus large derrière les épaules, ogive à l'avant.
  // Le datum y=0 est le bas de la coque, pas la hauteur de montage sur la voiture.
  function repere(a){
    const c=Math.cos(a),s=Math.sin(a);
    const p=[.465*c*(1+.08*s*s),.041+.075*(1+c)/2+.008*s*s,.267*s*(1-.18*c+.11*c*c)];
    const t=[.465*s*(-1-.08*s*s+.16*c*c),0,.267*(c*(1-.18*c+.11*c*c)+s*s*(.18-.22*c))];
    const n=unit([t[2],0,-t[0]]);
    return [p,n];
  }
  function point(a,u,h){const [p,n]=repere(a),v=u*(1+.12*Math.cos(a)-.08*Math.cos(2*a));return [p[0]+v*n[0],p[1]+h,p[2]+v*n[2]];}
  // Normales pondérées par angle, indépendantes de la diagonale des quadrangles.
  function maillage(piece,p,f){
    const ns=p.map(()=>[0,0,0]);
    for(const ids of f){
      const a=p[ids[0]],b=p[ids[1]],c=p[ids[2]],n=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const normals=ns.map(unit);
    for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],normals[a],normals[b],normals[c]]);
  }
  // Balayage dans le sens trigonométrique x/z; section horaire dans le plan u/y.
  // Contrairement à un volume convexe, le centre du tore ne peut orienter ses faces.
  function anneau(piece,n,profil){
    const p=[],f=[],m=profil.length;
    for(let i=0;i<n;i++)for(const [u,h] of profil)p.push(point(i*TAU/n,u,h));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,b,c],[a,c,d]);
    }
    maillage(piece,p,f);
  }
  const dessus=[[.006,.016],[.045,.013],[.086,.001]];
  // Deux peintures crème réellement plaquées sur les trois points de la coque.
  // Mince volume fermé, sans interstice ni z-fighting avec les facettes du support.
  function bande(piece,n,debut,fin){
    const p=[],f=[],haut=n===20?dessus:[...dessus,[.100,-.011]],m=haut.length*2;
    const prof=[...haut.map(([u,h])=>[u,h+.00032]),...haut.slice().reverse().map(([u,h])=>[u,h-.00024])];
    for(let i=debut;i<=fin;i++)for(const [u,h] of prof)p.push(point(i*TAU/n,u,h));
    const k=fin-debut;
    for(let i=0;i<k;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=(i+1)*m+j,c=(i+1)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,b,c],[a,c,d]);
    }
    // Les embouts ont leurs propres normales, mais les mêmes positions.
    for(const [i,sens] of [[0,1],[k,-1]]){
      const o=p.length;for(let j=0;j<m;j++)p.push(p[i*m+j]);
      for(let j=0;j<haut.length-1;j++)for(const q of [[j,j+1,m-2-j],[j,m-2-j,m-1-j]]){
        const ids=q.map(j=>j+o);f.push(sens>0?ids:ids.reverse());
      }
    }
    maillage(piece,p,f);
  }
  // Coordonnée sur les triangles supérieurs EXACTS du support à chaque LOD.
  function surface(n,a,u){
    const q=((a/TAU*n)%n+n)%n,i=Math.floor(q),t=q-i;
    const j=u<=dessus[1][0]?0:1,[u0,h0]=dessus[j],[u1,h1]=dessus[j+1],v=(u-u0)/(u1-u0);
    const A=point(i*TAU/n,u0,h0),B=point(((i+1)%n)*TAU/n,u0,h0);
    const C=point(((i+1)%n)*TAU/n,u1,h1),D=point(i*TAU/n,u1,h1);
    return t>=v?add(A,add(mul(sub(B,A),t),mul(sub(C,B),v))):add(A,add(mul(sub(C,D),t),mul(sub(D,A),v)));
  }
  function cadre(n,a,u){
    const p=surface(n,a,u),t=unit(sub(surface(n,a+.0001,u),surface(n,a-.0001,u)));
    const v0=unit(sub(surface(n,a,u+.00005),surface(n,a,u-.00005))),w=unit(cross(t,v0)),v=cross(w,t);
    return [p,t,v,w];
  }
  // Tête matée affleurante, à lèvre très fine; aucune empreinte ni texte.
  function rivet(piece,n,a,u,r,loin,creme){
    const [p,t,v,w]=cadre(n,a,u),s=loin?4:8,pts=[],f=[];
    const decal=creme?.00032:0;
    const at=(x,y,h)=>add(p,add(add(mul(t,x),mul(v,y)),mul(w,h+decal)));
    if(loin){
      pts.push(at(0,0,-.0012),at(0,0,.0010));
      for(let i=0;i<s;i++){const b=i*TAU/s;pts.push(at(r*Math.cos(b),r*Math.sin(b),.0001));}
      for(let i=0;i<s;i++){const j=2+i,k=2+(i+1)%s;f.push([0,k,j],[1,j,k]);}
    }else{
      pts.push(at(0,0,-.0014),at(0,0,.00115));
      for(let j=0;j<2;j++)for(let i=0;i<s;i++){
        const b=i*TAU/s,k=j?.79:1;
        pts.push(at(k*r*Math.cos(b),k*r*Math.sin(b),j?.0010:-.00035));
      }
      for(let i=0;i<s;i++){
        const j=(i+1)%s,a0=2+i,b=2+j,c=2+s+j,d=2+s+i;
        f.push([0,b,a0],[a0,b,c],[a0,c,d],[1,d,c]);
      }
    }
    maillage(piece,pts,f);
  }
  // Minces éclats irréguliers: les fonds sont enfouis, les reliefs sous 0,2 mm.
  // Pas d'objets flottants ni de gros cratères sur la laque.
  function eclat(piece,n,a,u,l,b,az,creme,r){
    const [p,t,v,w]=cadre(n,a,u),d=add(mul(t,Math.cos(az)),mul(v,Math.sin(az))),e=add(mul(v,Math.cos(az)),mul(t,-Math.sin(az)));
    const h=creme?.00032:0,at=(x,y,z)=>add(p,add(add(mul(d,x),mul(e,y)),mul(w,z+h)));
    const pts=[at(0,0,-.00035),at(l*.12,0,.00013)],f=[];
    for(let i=0;i<5;i++){const theta=i*TAU/5,k=.78+.22*r();pts.push(at(l*k*Math.cos(theta),b*k*Math.sin(theta),.00006));}
    for(let i=0;i<5;i++){const j=2+i,k=2+(i+1)%5;f.push([0,k,j],[1,j,k]);}
    maillage(piece,pts,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.61,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?20:64,r=rng(seed(o.graine));
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const rouge=piece('coque-laquee',16,[.42,.022,.016]);
      const profil=loin?[[-.014,-.014],[-.010,.012],...dessus,[.100,-.026],[.083,-.041]]:
        [[-.014,-.014],[-.016,.002],[-.010,.012],...dessus,[.100,-.011],[.100,-.026],[.083,-.041],[.006,-.030],[-.010,-.022]];
      anneau(rouge,n,profil);
      const creme=piece('bandes-creme',16,[.72,.62,.50]);
      const d=loin?2:6,f=loin?4:13;
      bande(creme,n,d,f);bande(creme,n,n-f,n-d);
      function estCreme(a){const q=((a/TAU*n)%n+n)%n;return (q>d&&q<f)||(q>n-f&&q<n-d);}
      if(!loin)anneau(piece('doublure-interieure',7.375,[.029,.025,.023]),n,[[-.019,-.020],[-.021,.001],[-.015,.008],[-.010,-.014]]);
      const roul=piece('ourlet-alu',1.125,[.32,.27,.23]);
      const tour=[],k=loin?4:8;
      for(let i=0;i<k;i++){const a=Math.PI-i*TAU/k;tour.push([-.009+.0078*Math.cos(a),.008+.0078*Math.sin(a)]);}
      anneau(roul,n,tour);
      const riv=piece('rivets-mates',1.125,[.25,.23,.21]);
      for(let i=0;i<24;i++){
        const a=(i+.5)*TAU/24+(r()-.5)*.004,u=.024+(r()-.5)*.001;
        rivet(riv,n,a,u,.0050+(.00045*(r()-.5)),loin,estCreme(a));
      }
      if(!loin){
        const fond=piece('eclats-appret',17,[.26,.22,.17]);
        const use=piece('frottements',17,[.35,.065,.037]);
        const poussiere=piece('poussiere',18.125,[.29,.22,.16]);
        for(let i=0;i<34;i++){
          const a=r()*TAU,c=estCreme(a),u=.012+r()*.064;
          const cible=c?poussiere:i%4===0?fond:use;
          eclat(cible,n,a,u,.0014+r()*.0041,.0004+r()*.0009,(r()-.5)*.6,c,r);
        }
        // Accumulation discrète autour du bord roulé et des têtes de fixation.
        for(let i=0;i<20;i++){
          const a=r()*TAU,u=.013+r()*.008;
          eclat(poussiere,n,a,u,.0008+r()*.0018,.00035+r()*.0007,r()*TAU,estCreme(a),r);
        }
        return pieces.filter(p=>p.tri.length);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
