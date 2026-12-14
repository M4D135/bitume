(function(B){'use strict';B.poste=B.poste||{};
  // Tribune rurale de course, ouverte vers -z (route parallèle à x).
  // Bois grisé à coeur brun, métal galvanisé terne, toile écrue usagée.
  const NOM='tribune-bois-d', PI=Math.PI;
  const palette={ossature:[26,[.125,.091,.065]],bois:[26,[.205,.162,.116]],
    grise:[26,[.243,.224,.193]],sombre:[26,[.141,.121,.098]],
    chants:[26,[.29,.226,.159]],bout:[26,[.103,.079,.057]],
    metal:[1.125,[.19,.175,.146]],rouille:[7,[.146,.074,.035]],
    toile:[29.125,[.51,.445,.339]],coutures:[29.125,[.38,.323,.237]],
    poussiere:[18.125,[.18,.15,.111]],socles:[23,[.16,.145,.12]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 613;}
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function triangle(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){triangle(p,a,b,c,na,nb,nc);triangle(p,a,c,d,na,nc,nd);}
  // Prisme fermé, chanfreins longitudinaux à normales interpolées, bouts nets.
  // a,b désignent l'axe ; w est la largeur, h l'épaisseur dans le plan transversal.
  function beam(p,a,b,w,h,ch=0){const W=unit(sub(b,a));
    const U=unit(cross(Math.abs(W[1])>.98?[0,0,1]:[0,1,0],W)),V=cross(W,U);
    const u=w/2,v=h/2,k=Math.min(ch,u*.28,v*.28);
    const ring=k>0?[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]]:[[-u,-v],[u,-v],[u,v],[-u,v]];
    const r=ring.map(([x,y])=>add(mul(U,x),mul(V,y))), A=r.map(x=>add(a,x)),C=r.map(x=>add(b,x)),n=r.length;
    const normals=r.map((_,i)=>unit(cross(sub(r[(i+1)%n],r[i]),W)));
    for(let i=0;i<n;i++){const j=(i+1)%n;let l=normals[i],m=l;
      if(k&&i%2){l=unit(add(normals[(i+n-1)%n],normals[i]));m=unit(add(normals[i],normals[j]));}
      quad(p,A[i],A[j],C[j],C[i],l,m,m,l);}
    for(let i=1;i<n-1;i++){triangle(p,A[0],A[i+1],A[i]);triangle(p,C[0],C[i],C[i+1]);}
  }
  function box(p,x0,x1,y0,y1,z0,z1,ch=0){beam(p,[x0,(y0+y1)/2,(z0+z1)/2],[x1,(y0+y1)/2,(z0+z1)/2],z1-z0,y1-y0,ch);}
  function cyl(p,a,b,r,n){const W=unit(sub(b,a)),U=unit(cross(Math.abs(W[1])>.98?[0,0,1]:[0,1,0],W)),V=cross(W,U);
    const N=Array.from({length:n},(_,i)=>add(mul(U,Math.cos(2*PI*i/n)),mul(V,Math.sin(2*PI*i/n))));
    const A=N.map(v=>add(a,mul(v,r))),C=N.map(v=>add(b,mul(v,r)));
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,A[i],A[j],C[j],C[i],N[i],N[j],N[j],N[i]);}
    for(let i=1;i<n-1;i++){triangle(p,A[0],A[i+1],A[i]);triangle(p,C[0],C[i],C[i+1]);}}
  const placement={recul:[4.5,12],pas:12,souplesse:0,rayon:4.5,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine);
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const pieces=[],par=Object.create(null),piece=k=>{if(!par[k]){const [mat,col]=palette[k],couleur=col.slice();
      // Les objets non végétaux ne changent pas de forme avec les saisons.
      if(k==='toile'||k==='coutures'){const f=saison==='ete'?1.035:saison==='hiver'?.94:saison==='printemps'?.985:1;couleur.forEach((v,i)=>couleur[i]=v*f);}
      par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};pieces.push(par[k]);}return par[k];};
    const bois=(k,a,b,w,h,ch=.008)=>beam(piece(k),a,b,w,h,loin||k==='ossature'?0:ch);
    const bloc=(k,x0,x1,y0,y1,z0,z1,ch=.006)=>box(piece(k),x0,x1,y0,y1,z0,z1,loin||k==='ossature'||k==='socles'||k==='bout'?0:ch);
    const teintes=['bois','grise','sombre','grise','bois','chants'],assises=[];
    const choix=()=>teintes[Math.floor(r()*teintes.length)];
    const sides=[[-3.91,-.45],[.45,3.91]], supports=[-3.72,-1.35,1.35,3.72];
    const H=i=>.29+i*.39, Z=i=>-1.42+i*.75;
    // Quatre rangées : lames de plancher, nez de bancs, allée axiale à demi-marches.
    for(let i=0;i<4;i++){const y=H(i),z=Z(i);
      for(const [a,b] of sides){
        if(loin){bloc(choix(),a,b,y-.062,y,z,z+.735);bloc('grise',a,b,y+.36,y+.422,z+.39,z+.72);}
        else{
          for(let j=0;j<3;j++){const z0=z+j*.247+.004,zm=z0+.237;
            const joint=(a+b)/2+(r()-.5)*.24;
            bloc(choix(),a,joint-.003,y-.055,y+(r()-.5)*.003,z0,zm,0);
            bloc(choix(),joint+.003,b,y-.055,y+(r()-.5)*.003,z0,zm,0);}
          for(let j=0;j<2;j++){const zz=z+.39+j*.167,dy=(r()-.5)*.004;
            bloc(choix(),a,b,y+.36+dy,y+.422+dy,zz,zz+.158,.008);assises.push([a,b,y+.422+dy,zz]);}
          // Face de marche assombrie par ruissellement, jeu entre planches.
          bloc('bout',a,b,y-.22,y-.064,z+.009,z+.038,.003);
          for(const x of [a+.24,b-.24,(a+b)/2]){
            bloc('ossature',x-.065,x+.065,y-.045,y+.36,z+.5,z+.62);
            cyl(piece('metal'),[x,y+.419,z+.455],[x,y+.426,z+.455],.009,4);}
        }
      }
      // Traverse sous chaque gradin et potelets d'appui des bancs en LOD.
      bloc('ossature',-3.91,3.91,y-.145,y-.055,z+.43,z+.56,.007);
      if(loin)for(const x of [-2.4,2.4])bloc('ossature',x-.09,x+.09,y-.01,y+.36,z+.48,z+.62);
      const yy=i===0?.145:y-.195;
      bloc('grise',-.445,.445,i===0?0:yy-.07,yy,z-.36,z+.001);
      bloc('bois',-.445,.445,y-.07,y,z+.004,z+.74);
      if(!loin){bloc('bout',-.442,.442,Math.max(0,yy-.145),yy-.071,z-.355,z-.324,.003);
        if(i>0)bloc('ossature',-.085,.085,yy-.21,yy-.068,z-.33,z-.03,0);}
    }
    bois('ossature',[0,.055,Z(0)-.26],[0,H(3)-.20,Z(3)+.52],.15,.10,0);
    // Chevalets porteurs, longerons et croix de contreventement aux extrémités.
    const appuis=loin?[-3.72,3.72]:supports;
    for(const x of appuis){for(const i of [0,2,3]){const y=H(i),z=Z(i)+.5;
      if(!loin||i!==2)bloc('socles',x-.13,x+.13,0,.085,z-.14,z+.14,.006);
      bois('ossature',[x,loin&&i===2?0:.08,z],[x,y-.055,z],.13,.14,.006);}
      bois('ossature',[x,.145,Z(0)+.46],[x,H(3)-.12,Z(3)+.52],.13,.19);
      if(!loin){bois('ossature',[x,.22,Z(3)+.5],[x,H(2)-.14,Z(2)+.48],.085,.10);}}
    if(!loin)for(const z of [Z(2)+.5,Z(3)+.5])for(let i=0;i<supports.length-1;i++){
      const a=supports[i],b=supports[i+1];bois('ossature',[a,.19,z],[b,H(z>1?3:2)-.14,z],.075,.095);}
    // Garde-corps latéraux en pente et retour arrière, sans fermer l'allée avant.
    const rail=(a,b)=>bois('bois',a,b,.085,.075,.009);
    for(const x of [-3.88,3.88]){
      const a=[x,H(0)+.88,Z(0)+.03],b=[x,H(3)+.88,Z(3)+.68];rail(a,b);
      if(!loin)rail([x,a[1]-.42,a[2]],[x,b[1]-.42,b[2]]);
      for(const i of (loin?[0,3]:[0,1,2,3])){const z=Z(i)+(i===3?.67:.03),t=(z-a[2])/(b[2]-a[2]);
        bois('ossature',[x,H(i)-.045,z],[x,a[1]+(b[1]-a[1])*t,z],.08,.08,.006);}}
    const zr=1.54;rail([-3.88,2.34,zr],[3.88,2.34,zr]);
    if(loin)bois('ossature',[0,H(3)-.045,zr],[0,2.34,zr],.08,.08,0);
    if(!loin){rail([-3.88,1.92,zr],[3.88,1.92,zr]);for(const x of [-2.58,-1.29,0,1.29,2.58])bois('ossature',[x,H(3)-.05,zr],[x,2.34,zr],.07,.08);}
    // Quatre fermes transversales, auvent à faîtage arrondi sous tension.
    const zf=-1.72,zb=1.78,span=zb-zf,xmin=-4,xmax=4;
    const yRoof=(x,z)=>{const t=(z-zf)/span;let j=0;while(j<supports.length-2&&x>supports[j+1])j++;
      const u=Math.max(0,Math.min(1,(x-supports[j])/(supports[j+1]-supports[j])));
      return 3.32+.34*Math.sin(PI*t)+.18*t-.069*Math.pow(Math.sin(PI*u),2)*Math.pow(Math.sin(PI*t),.8);};
    for(const x of (loin?[-3.72,3.72]:supports)){
      for(const z of [-1.57,1.63]){const base=0,y=yRoof(x,z)-.06;
        bois('ossature',[x,base+(loin?0:.065),z],[x,y,z],.13,.13,.01);
        if(!loin)bloc('socles',x-.125,x+.125,0,.08,z-.125,z+.125,.005);
        if(!loin){const direction=x<0?1:-1;bois('ossature',[x,y-.55,z],[x+direction*.48,y-.06,z],.08,.10,.006);}}
      if(loin){const z=(zf+zb)/2;bois('ossature',[x,yRoof(x,zf)-.12,zf],[x,yRoof(x,z)-.12,z],.09,.12);bois('ossature',[x,yRoof(x,z)-.12,z],[x,yRoof(x,zb)-.12,zb],.09,.12);}
      else for(let j=0;j<6;j++){const za=zf+j*span/6,zc=zf+(j+1)*span/6;
        bois('ossature',[x,yRoof(x,za)-.07,za],[x,yRoof(x,zc)-.07,zc],.085,.105,.006);}}
    for(const z of [zf+.06,zb-.06])bois('ossature',[-3.97,yRoof(-4,z)-.08,z],[3.97,yRoof(4,z)-.08,z],.10,.14,.008);
    // Surface épaisse et fermée, normales analytiques approchées par différences.
    const xs=loin?[-4,-3.72,0,3.72,4]:[-4,-3.72,-3.13,-2.535,-1.945,-1.35,-.675,0,.675,1.35,1.945,2.535,3.13,3.72,4];
    const nx=xs.length-1,nz=loin?4:10,T=.012,top=piece('toile'),grid=[],bottom=[],norm=[];
    const normal=(x,z)=>{const e=.0001,x0=Math.max(xmin,x-e),x1=Math.min(xmax,x+e),z0=Math.max(zf,z-e),z1=Math.min(zb,z+e);
      return unit([-(yRoof(x1,z)-yRoof(x0,z))/(x1-x0),1,-(yRoof(x,z1)-yRoof(x,z0))/(z1-z0)]);};
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const x=xs[i],z=zf+span*j/nz,y=yRoof(x,z);grid.push([x,y,z]);bottom.push([x,y-T,z]);norm.push(normal(x,z));}
    const idx=(i,j)=>i*(nz+1)+j;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=idx(i,j),b=idx(i,j+1),c=idx(i+1,j+1),d=idx(i+1,j);
      quad(top,grid[a],grid[b],grid[c],grid[d],norm[a],norm[b],norm[c],norm[d]);
      quad(top,bottom[a],bottom[d],bottom[c],bottom[b],mul(norm[a],-1),mul(norm[d],-1),mul(norm[c],-1),mul(norm[b],-1));}
    const edge=(a,b)=>quad(top,grid[b],grid[a],bottom[a],bottom[b]);
    for(let j=0;j<nz;j++){edge(idx(0,j),idx(0,j+1));edge(idx(nx,j+1),idx(nx,j));}
    for(let i=0;i<nx;i++){edge(idx(i+1,0),idx(i,0));edge(idx(i,nz),idx(i+1,nz));}
    if(!loin){
      const cordon=(pts,r)=>{const p=piece('coutures'),rings=[],ns=[];for(let i=0;i<pts.length;i++){
        const W=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)])),U=unit(cross([0,1,0],W)),V=cross(W,U);
        const n=[U,V,mul(U,-1),mul(V,-1)];ns.push(n);rings.push(n.map(v=>add(pts[i],mul(v,r))));}
        for(let i=0;i<pts.length-1;i++)for(let j=0;j<4;j++){const k=(j+1)%4;quad(p,rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],ns[i][j],ns[i][k],ns[i+1][k],ns[i+1][j]);}
        const a=rings[0],b=rings[rings.length-1];quad(p,a[0],a[3],a[2],a[1]);quad(p,b[0],b[1],b[2],b[3]);};
      for(const x of [-1.35,1.35])cordon(Array.from({length:nz+1},(_,j)=>{const z=zf+span*j/nz;return [x,yRoof(x,z)+.003,z];}),.008);
      // Ourlet continu, pas de petites capsules qui se chevauchent.
      for(const z of [zf+.012,zb-.012])cordon(xs.map(x=>[x,yRoof(x,z)+.002,z]),.015);
      for(const x of supports)for(const z of [-1.57,1.63]){
        const y=yRoof(x,z)-.15;cyl(piece('metal'),[x,y,z-.067],[x,y,z-.082],.018,6);
        cyl(piece('rouille'),[x,y-.09,z-.067],[x,y-.09,z-.078],.014,6);}
      // Fines veines en relief sur les assises et traces de frottement irrégulières.
      for(const [a,b,y,z] of assises)for(let k=0;k<3;k++){
        const x=a+.12+r()*(b-a-.58),zz=z+.024+r()*.11,l=.08+.27*r();
        bloc(k%3?'chants':'poussiere',x,x+l,y-.0008,y+.0008,zz,zz+.003+.004*r(),0);}
      // Nœuds ovales très sobres, légèrement enfoncés dans les assises.
      for(const [a,b,y,z] of assises){const x=a+.4+r()*(b-a-.8),zz=z+.07;
        beam(piece('sombre'),[x-.032,y,zz],[x+.032,y,zz],.019,.0015,.0003);}

    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
