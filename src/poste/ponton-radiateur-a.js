(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ponton-radiateur-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // Sections x, hauteur centrale, demi-hauteur, centre z, demi-largeur.
  // Nez arrondi, épaule pleine, contraction vers la décharge arrière.
  const PROFIL=[
    [.550,.201,.137,-.006,.169], [.544,.203,.151,-.006,.183],
    [.527,.205,.168,-.006,.200], [.477,.209,.181,-.008,.216],
    [.350,.211,.190,-.007,.226], [.160,.201,.190,-.003,.226],
    [-.065,.182,.176,.004,.207], [-.265,.148,.148,.014,.177],
    [-.440,.122,.111,.022,.132], [-.528,.108,.090,.025,.112],
    [-.550,.106,.080,.025,.101]
  ];
  // Retour de lèvre avant, conduit puis sortie arrière : pas de bouchon.
  const DEDANS=[
    [-.550,.106,.065,.025,.085], [-.515,.108,.066,.025,.085],
    [-.360,.138,.100,.017,.127], [-.150,.176,.130,.009,.166],
    [.140,.199,.151,-.003,.187], [.350,.206,.149,-.006,.184],
    [.490,.204,.137,-.006,.168], [.535,.202,.123,-.006,.154],
    [.550,.201,.125,-.006,.157]
  ];
  const PALETTE={rouge:[16,[.42,.022,.016]], blanc:[16,[.72,.62,.50]],
    conduit:[7.125,[.022,.025,.027]], cadre:[17,[.044,.047,.049]],
    matrice:[7,[.026,.028,.030]], ailettes:[1.125,[.31,.33,.34]],
    cuves:[1.125,[.19,.20,.21]],
    fixation:[1.25,[.44,.45,.46]], deflecteurs:[7.125,[.034,.036,.038]]};
  function section(r,t){
    const c=Math.cos(t),s=Math.sin(t), puissance=.67;
    return [r[0],r[1]+r[2]*Math.sign(c)*Math.pow(Math.abs(c),puissance),
      r[3]+r[4]*Math.sign(s)*Math.pow(Math.abs(s),puissance)];
  }
  // Parametrisation commune de la coque et de la peinture : pas de facettes
  // en concurrence sur la surface. Les frontières suivent la flèche du motif.
  function angle(x,i,n){
    const t=Math.max(0,Math.min(1,(.477-x)/1.005));
    const m=(.50-.14*t)*Math.PI, w=(.12+.09*Math.sin(Math.PI*t)+.035*t)*Math.PI;
    const k=n===16?2:10, a=n/2-k, h=a/2;
    const j=i>n/2?n-i:i;
    const l=m-w,r=m+w;
    let theta;
    if(j<=h)theta=l*j/h;
    else if(j<=h+k)theta=l+(r-l)*(j-h)/k;
    else theta=r+(Math.PI-r)*(j-h-k)/h;
    return i>n/2?TAU-theta:theta;
  }
  // Normales par angle de coin ; les plis durs gardent leur normale de face.
  function mesh(p,V,F,dur=false){
    const N=V.map(()=>[0,0,0]);
    const faces=F.map(f=>{
      const a=V[f[0]],b=V[f[1]],c=V[f[2]],n=unit(cross(sub(b,a),sub(c,a)));
      if(!dur) for(let j=0;j<3;j++){
        const u=sub(V[f[(j+1)%3]],V[f[j]]),v=sub(V[f[(j+2)%3]],V[f[j]]);
        N[f[j]]=add(N[f[j]],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }return n;
    });
    const smooth=dur?null:N.map(unit);
    F.forEach((f,i)=>{const n=faces[i]; p.tri.push([...f.map(j=>V[j]),...f.map(j=>dur||dot(smooth[j],n)<.15?n:smooth[j])]);});
    return smooth;
  }
  function anneaux(p,R,n,motif=false){
    const V=R.flatMap(r=>Array.from({length:n},(_,i)=>section(r,motif?angle(r[0],i,n):i*TAU/n))),F=[];
    for(let k=0;k<R.length;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=((k+1)%R.length)*n+i,c=((k+1)%R.length)*n+(i+1)%n,d=k*n+(i+1)%n;
      F.push([a,b,c],[a,c,d]);
    }return mesh(p,V,F);
  }
  // Parallélépipède fermé : les arêtes d'une ailette emboutie restent nettes.
  function boite(p,x0,x1,y0,y1,z0,z1){
    const V=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],
      [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    const F=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],
      [3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
    mesh(p,V,F,true);
  }
  // Peinture blanche fermée, mêmes sommets et même triangulation que la coque.
  function bande(p,R,n,cote,normales,debut){
    const k=n===16?2:10,h=(n/2-k)/2,m=R.length,stride=k+1,V=[],F=[];
    for(let couche=0;couche<2;couche++)for(const r of R)for(let j=0;j<=k;j++){
      const a=angle(r[0],cote>0?h+j:n-h-j,n),v=section(r,a);
      const e=couche?.00045:.00070;
      v[1]+=e*Math.cos(a);v[2]+=e*Math.sin(a);V.push(v);
    }
    const off=m*stride;
    function quad(a,b,c,d,rev=false){if(rev)F.push([a,c,b],[a,d,c]);else F.push([a,b,c],[a,c,d]);}
    for(let i=0;i<m-1;i++)for(let j=0;j<k;j++){
      const a=i*stride+j,b=a+stride,c=b+1,d=a+1;
      // Diagonale inversée sur le flanc miroir, conforme au maillage rouge.
      if(cote>0){quad(a,b,c,d);quad(a+off,d+off,c+off,b+off);}
      else{quad(d,c,b,a);quad(d+off,a+off,b+off,c+off);}
    }
    for(let i=0;i<m-1;i++){
      const a=i*stride,b=a+stride;
      quad(a,a+off,b+off,b,cote<0);quad(a+k,b+k,b+k+off,a+k+off,cote<0);
    }
    for(let j=0;j<k;j++){
      quad(j,j+1,j+1+off,j+off,cote<0);
      const a=(m-1)*stride+j;quad(a,a+off,a+1+off,a+1,cote<0);
    }
    const debutTri=p.tri.length;mesh(p,V,F,true);
    // Normales communes sur la laque, arêtes franches sur le chant micrométrique.
    const nbSurface=4*(m-1)*k;
    for(let i=0;i<nbSurface;i++){
      const tri=p.tri[debutTri+i],face=tri[3];
      for(let j=0;j<3;j++){
        const v=F[i][j], couche=v>=off, q=v%off, row=Math.floor(q/stride), col=q%stride;
        const idx=cote>0?h+col:n-h-col;
        const normal=mul(normales[(debut+row)*n+idx],couche?-1:1);
        if(dot(normal,face)>.15)tri[3+j]=normal;
      }
    }
  }
  function vis(p,x,y,z,r,n){
    const V=[],F=[];
    for(const xx of [x,x+.003])for(let i=0;i<n;i++){
      const t=TAU*i/n;V.push([xx,y+r*Math.cos(t),z+r*Math.sin(t)]);
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;F.push([i,j,j+n],[i,j+n,i+n]);}
    for(let i=1;i<n-1;i++)F.push([0,i+1,i],[n,n+i,n+i+1]);
    mesh(p,V,F);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.10,souplesse:0,rayon:.60,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const P=[],par=Object.create(null);
      const p=nom=>{if(!par[nom]){const [mat,couleur]=PALETTE[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};P.push(par[nom]);}return par[nom];};
      const ext=loin?[0,2,3,4,5,7,8,10].map(i=>PROFIL[i]):PROFIL;
      const intr=loin?[0,2,4,6,8].map(i=>DEDANS[i]):DEDANS;
      const sides=loin?16:56;
      const normales=anneaux(p('rouge'),ext.concat(intr),sides,true);
      // Revêtement carbone intérieur, ouvert aux deux bouts, séparé du retour rouge.
      const noir=loin?[DEDANS[1],DEDANS[4],DEDANS[7]]:[DEDANS[1],DEDANS[2],DEDANS[3],DEDANS[4],DEDANS[5],DEDANS[6],DEDANS[7]];
      const decal=(r,e)=>[r[0],r[1],r[2]+e,r[3],r[4]+e];
      anneaux(p('conduit'),noir.map(r=>decal(r,-.0008)).reverse().concat(noir.map(r=>decal(r,-.0025))),loin?8:32);
      const debut=loin?2:3,peinture=ext.slice(debut,-1);
      bande(p('blanc'),peinture,sides,1,normales,debut);bande(p('blanc'),peinture,sides,-1,normales,debut);
      // Échangeur placé 16,5 cm derrière l'entrée, matrice et cuves verticales.
      const x=.385, y0=.074,y1=.327,z0=-.157,z1=.145;
      if(loin)boite(p('matrice'),x-.040,x-.012,y0,y1,z0,z1);
      else for(let i=0;i<11;i++){
        const z=z0+(z1-z0)*(i+.5)/11;
        boite(p('matrice'),x-.040,x-.012,y0,y1,z-.009,z+.009);
      }
      boite(p('cuves'),x-.049,x+.006,y0,y1,z0-.014,z0-.002);
      boite(p('cuves'),x-.049,x+.006,y0,y1,z1+.002,z1+.014);
      boite(p('cadre'),x-.045,x+.006,y0-.012,y0-.002,z0-.014,z1+.014);
      boite(p('cadre'),x-.045,x+.006,y1+.002,y1+.012,z0-.014,z1+.014);
      // Ailettes horizontales et tubes montants : vrais intervalles d'air sombres.
      const n=loin?7:29, dy=(y1-y0)/n;
      for(let i=0;i<n;i++){
        const y=y0+(i+.5)*dy, h=loin?.0032:.00135;
        boite(p('ailettes'),x-.011,x+.002,y-h,y+h,z0,z1);
        if(!loin)boite(p('ailettes'),x-.048,x-.041,y-h,y+h,z0,z1);
      }
      if(!loin){
        for(let i=1;i<10;i++){const z=z0+(z1-z0)*i/10;
          boite(p('cuves'),x+.003,x+.006,y0,y1,z-.0015,z+.0015);}
        for(const y of [y0-.007,y1+.007])for(const z of [z0-.008,z1+.008])vis(p('fixation'),x+.006,y,z,.004,10);
      }
      // Sortie arrière: deux fines aubes longitudinales noires derrière le radiateur.
      for(const z of [-.013,.064])boite(p('deflecteurs'),-.527,-.350,.068,.147,z-.003,z+.003);
      return P;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
