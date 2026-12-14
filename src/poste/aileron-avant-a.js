(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='aileron-avant-a', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  // Profil fermé : nez rond, épaisseur maximale vers 30 % de corde,
  // arrière aminci mais non coupant. La cambrure est celle d'un plan inversé.
  const A=.65, C=(Math.sqrt(1+8*A*A)-1)/(4*A), K=Math.sqrt(1-C*C)*(1+A*C);
  function profil(t,theta,z){
    const u=(1-Math.cos(theta))*.5, q=z/t.demi, q2=q*q, q4=q2*q2;
    const x=t.av-t.corde*u-.016*q4;
    const y=t.y+t.pente*u-t.cambre*Math.sin(Math.PI*u)+t.releve*q4*q2
      +t.ep*Math.sin(theta)*(1+A*Math.cos(theta))/(2*K);
    return [x,y,z];
  }
  function normale(t,a,z){
    // Dérivées du même profil dans les deux directions : pas de facettes
    // au raccord des stations, ni de normales dépendantes du LOD.
    const u=(1-Math.cos(a))*.5, du=Math.sin(a)*.5, q=z/t.demi;
    const dy=(t.pente-t.cambre*Math.PI*Math.cos(Math.PI*u))*du
      +t.ep/(2*K)*(Math.cos(a)+A*Math.cos(2*a));
    return unit(cross([-t.corde*du,dy,0],[-.064*q*q*q/t.demi,6*t.releve*q**5/t.demi,1]));
  }
  // Plus de stations près du bord de fuite afin de préserver son arrondi au LOD.
  const angle=(j,n)=>{const a=TAU*j/n;return a+.42*Math.sin(a);};
  function voile(piece,t,n,m,sol){
    const p=[], v=[];
    for(let i=0;i<=m;i++){
      const z=t.demi*(2*i/m-1), r=[], s=[];
      for(let j=0;j<n;j++){
        const a=angle(j,n), pos=profil(t,a,z);pos[1]-=sol;r.push(pos);s.push(normale(t,a,z));
      }
      p.push(r);v.push(s);
    }
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;
      piece.tri.push([p[i][j],p[i][k],p[i+1][k],v[i][j],v[i][k],v[i+1][k]],
        [p[i][j],p[i+1][k],p[i+1][j],v[i][j],v[i+1][k],v[i+1][j]]);
    }
    // Les chants sont fermés, avec un pli de normale au bord de la peau.
    for(const i of [0,m]){
      const centre=profil(t,0,p[i][0][2]);centre[0]-=t.corde*.43;
      const u=.43;centre[1]+=t.pente*u-t.cambre*Math.sin(Math.PI*u)-sol;
      const nn=[0,0,i===0?-1:1];
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        piece.tri.push(i===0?[centre,p[i][k],p[i][j],nn,nn,nn]:[centre,p[i][j],p[i][k],nn,nn,nn]);
      }
    }
  }
  // Deux petites pattes de réglage, indépendantes des dérives d'extrémité.
  // Section trapézoïdale fermée ; la fente reste libre sur le reste de la portée.
  function patte(piece,z,sol){
    const q=(z/.95)**4, dx=-.016*q, dy=.020*(z/.95)**6-sol;
    const xy=[[-.034,.030],[-.087,.044],[-.102,.058],[-.046,.044]];
    const p=[-1,1].flatMap(s=>xy.map(([x,y])=>[x+dx,y+dy,z+s*.007]));
    // xy est horaire : cap gauche dans l'ordre, droit inversé.
    const faces=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]];
    for(let i=0;i<4;i++){const j=(i+1)%4;faces.push([i,i+4,j+4],[i,j+4,j]);}
    for(const [a,b,c] of faces){const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));piece.tri.push([p[a],p[b],p[c],n,n,n]);}
  }
  // Têtes de fixation satinées, affleurantes, à chanfrein périphérique.
  function fixation(piece,t,u,z,sol){
    const c=profil(t,Math.acos(1-2*u),z);c[1]-=sol;
    const n=8, p=[], ns=[];
    for(const [r,h,ny] of [[.0042,-.0006,0],[.0042,.0002,0],[.0032,.0012,.7071067811865476]]){
      const ring=[], nor=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n, x=Math.cos(a), zz=Math.sin(a), nr=Math.sqrt(1-ny*ny);
        ring.push([c[0]+r*x,c[1]+h,c[2]+r*zz]);nor.push([nr*x,ny,nr*zz]);
      }
      p.push(ring);ns.push(nor);
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      for(let i=0;i<2;i++)piece.tri.push([p[i][j],p[i+1][j],p[i+1][k],ns[i][j],ns[i+1][j],ns[i+1][k]],
        [p[i][j],p[i+1][k],p[i][k],ns[i][j],ns[i+1][k],ns[i][k]]);
      const bas=[0,-1,0], haut=[0,1,0];
      piece.tri.push([[c[0],c[1]-.0006,c[2]],p[0][j],p[0][k],bas,bas,bas],
        [[c[0],c[1]+.0012,c[2]],p[2][k],p[2][j],haut,haut,haut]);
    }
  }
  B.poste[NOM]={
    // Accessoire de véhicule : pas de raccord ni de débattement au vent.
    placement:{recul:[0,0],pas:1.9,souplesse:0,rayon:1,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const principal={av:.25,corde:.30,demi:.95,y:.024,pente:.012,cambre:.006,ep:.030,releve:.020};
      const volet={av:-.076,corde:.17,demi:.93,y:.045,pente:.030,cambre:.006,ep:.019,releve:.020};
      const n=loin?24:48, nv=loin?24:40;
      // Origine verticale commune aux deux plans et aux pattes.
      let sol=Infinity;for(let j=0;j<48;j++)sol=Math.min(sol,profil(principal,angle(j,48),0)[1]);
      const piece=(nom,mat,couleur)=>({nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM});
      const plan=piece('plan-principal',16,[.72,.62,.50]);
      const flap=piece('volet',16,[.42,.022,.016]);
      const attaches=piece('pattes',7.125,[.035,.037,.039]);
      voile(plan,principal,n,loin?6:24,sol);
      voile(flap,volet,nv,loin?6:20,sol);
      for(const z of [-.80,.80])patte(attaches,z,sol);
      const pieces=[plan,flap,attaches];
      if(!loin){
        const vis=piece('fixations',1.125,[.34,.29,.25]);
        for(const z of [-.80,.80]){
          fixation(vis,principal,.93,z,sol);fixation(vis,volet,.16,z,sol);
        }
        pieces.push(vis);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
