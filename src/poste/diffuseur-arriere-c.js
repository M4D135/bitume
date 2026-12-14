(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='diffuseur-arriere-c', PI=Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Sections transversales CCW dans le plan yz ; vrais rayons de congé.
  function section(x,y,z,hy,hz,ry,rz,n,camber=0,large=false){
    const p=[];
    for(let k=0;k<4;k++){
      const sy=k===0||k===3?1:-1, sz=k<2?1:-1;
      for(let j=0;j<=n;j++){
        const a=(k+j/n)*PI/2;
        const zz=sz*(hz-rz)+rz*Math.sin(a);
        p.push([x,y+sy*(hy-ry)+ry*Math.cos(a)+camber*(1-(zz/hz)**2),z+zz]);
      }
      if(large&&(k===1||k===3))for(let j=1;j<=4;j++){
        const zz=(k===1?1:-1)*(hz-rz)*(1-2*j/5);
        p.push([x,y+sy*hy+camber*(1-(zz/hz)**2),z+zz]);
      }
    }
    return p;
  }
  // Le balayage se fait d'avant en arrière (-x). Normales pondérées par
  // l'angle, sans mélanger les bouchons plats avec la peau longitudinale.
  function sweep(piece,rings,transform=p=>p){
    const n=rings[0].length, m=rings.length, p=rings.flat(), f=[];
    const sums=p.map(()=>[0,0,0]);
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;
      f.push([a,c,b],[b,c,d]);
    }
    for(const t of f){
      const face=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const a=sub(p[t[(j+1)%3]],p[t[j]]),b=sub(p[t[(j+2)%3]],p[t[j]]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let k=0;k<3;k++)sums[t[j]][k]+=w*face[k];
      }
    }
    const normals=sums.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>transform(p[i])),...t.map(i=>transform(normals[i]))]);
    for(const end of [0,m-1]){
      const ring=rings[end], c=ring.reduce((s,v)=>s.map((a,k)=>a+v[k]/n),[0,0,0]);
      c[0]=ring[0][0];
      const normal=transform([end===0?1:-1,0,0]);
      for(let j=0;j<n;j++){
        const a=ring[j],b=ring[(j+1)%n];
        piece.tri.push([transform(c),transform(end===0?a:b),transform(end===0?b:a),normal,normal.slice(),normal.slice()]);
      }
    }
  }
  const x=t=>.30-.66*t;
  const width=t=>.39+.11*Math.sin(t*PI/2);
  const roof=t=>.078+.177*(.20*t+.80*t*t*(3-2*t));
  const thick=t=>.011+.005*t**8;
  const bottom=t=>t<.22?.022*(1-t/.22):.030*((t-.22)/.78)**1.55+.012*Math.max(0,(t-.90)/.10)**2;
  const camber=(t,z)=>.0036*(1-(z/width(t))**2);
  function box(piece,xa,xb,y,z,hy,hz,ry,rz,n){
    sweep(piece,[section(xa,y,z,hy,hz,ry,rz,n),section(xb,y,z,hy,hz,ry,rz,n)]);
  }
  function bolt(piece,cx,cy,cz,r){
    const rings=[cy+.0025,cy+.0017,cy-.001].map((h,i)=>Array.from({length:8},(_,j)=>{
      const a=j*PI/4,rr=r*(i===0?.73:1);return [h,cz+rr*Math.cos(a),cx+rr*Math.sin(a)];
    }));
    // Permutation cyclique, determinant +1 : x local -> y monde.
    sweep(piece,rings,p=>[p[2],p[0],p[1]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.05,souplesse:0,rayon:.61,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,g=seed(o.graine);
      const v=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.004;
      const pieces=[];
      const part=(n,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+n,mat,couleur,groupe:NOM,tri:[]};pieces.push(p);return p;};
      const carbone=part('rampe-carbone',7.125,[.035+v,.039+v,.044+v]);
      const cloisons=part('six-cloisons',7.125,[.028+v,.031+v,.035+v]);
      const stations=lo?[0,.22,1]:[0,.045,.10,.16,.22,.32,.43,.54,.65,.76,.86,.94,1];
      sweep(carbone,stations.map(t=>section(x(t),roof(t),0,thick(t)/2,width(t),.0035,.004,lo?1:3,.0036,!lo)));
      // Six parois forment cinq passages ouverts. Les extérieures évasées
      // suivent la largeur ; les quatre internes restent minces et indépendantes.
      const fractions=[-1,-.60,-.20,.20,.60,1];
      for(const q of fractions){
        const outer=Math.abs(q)===1;
        sweep(cloisons,(lo?stations:stations.filter(t=>t!==.10&&t!==.86)).map(t=>{
          const hz=(outer?.008:.0045)*(1-.18*t),z=q*(width(t)-(outer?hz:0));
          const low=bottom(t),high=roof(t)-thick(t)*.32+camber(t,z);
          return section(x(t),(high+low)/2,z,(high-low)/2,hz,.0025,hz*.57,lo?1:2);
        }));
      }
      // Feu arrière réellement saillant : support, boîtier et lentille séparés.
      const boitier=part('boitier-feu',7.375,[.018,.021,.024]);
      const lentille=part('lentille-rouge',17,[.31,.008,.012]);
      sweep(boitier,[section(-.315,.278,0,.024,.044,.006,.007,lo?1:3),section(-.369,.284,0,.033,.059,.006,.007,lo?1:3)]);
      box(lentille,-.367,-.382,.284,0,.026,.052,.005,.006,lo?1:3);
      if(!lo){
        const bord=part('jonc-de-sortie',7.125,[.049+v,.052+v,.058+v]);
        sweep(bord,[.970,.985,1].map((t,i)=>section(x(t)-.003,roof(t)+.0008,0,thick(t)/2+.0013,width(t)-.002,.003,.004,2,.0036,true)));
        const cellules=part('facettes-du-feu',16,[.52,.016,.023]);
        for(let i=0;i<3;i++)for(let j=0;j<5;j++){
          box(cellules,-.3818,-.3838,.284+(i-1)*.014,(j-2)*.018,.0053,.0075,.0018,.0018,1);
        }
        const raidisseurs=part('nervures-moulees',7.125,[.043+v,.047+v,.053+v]);
        for(const q of [-.74,.74])sweep(raidisseurs,[.32,.43,.54,.65].map((t,i)=>{
          const z=q*width(t),h=i===1||i===2?.0042:.0018;
          return section(x(t),roof(t)+thick(t)/2+camber(t,z)-.0011,z,h,i===1||i===2?.010:.004,.0009,.002,1);
        }));
        const attaches=part('fixations-encastrees',1.125,[.14,.15,.16]);
        for(const t of [.18,.87])for(const q of [-.90,-.43,.43,.90]){
          const z=q*width(t);bolt(attaches,x(t),roof(t)+thick(t)/2+camber(t,z),z,.0044);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
