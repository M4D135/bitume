(function(B){'use strict';B.poste=B.poste||{};
  // Filtre sec, cotes en mètres, x avant, y haut, z droite. RGB linéaire.
  const palette={cuve:[7.375,[.022,.025,.028]],couvercle:[7.375,[.032,.035,.038]],
    joint:[7.25,[.018,.016,.013]],papier:[29.125,[.64,.49,.32]],
    clips:[1.125,[.31,.33,.35]],ancrages:[7.375,[.016,.019,.022]],
    axes:[1.25,[.42,.43,.44]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  // Lissage angulaire des chanfreins, arêtes franches sur les plis du papier.
  function mesh(p,V,F,seuil=.58){
    const N=F.map(f=>unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]]))));
    const adj=V.map(()=>[]);
    F.forEach((f,i)=>f.forEach((v,j)=>{
      const a=sub(V[f[(j+1)%3]],V[v]),b=sub(V[f[(j+2)%3]],V[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    F.forEach((f,i)=>p.tri.push([...f.map(j=>V[j]),...f.map(j=>{
      const s=[0,0,0];
      for(const [k,w] of adj[j])if(dot(N[i],N[k])>seuil)for(let a=0;a<3;a++)s[a]+=N[k][a]*w;
      return unit(s);
    })]));
  }
  function contour(a,b,c,y,x=0,z=0){
    return (c? [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]:
      [[-a,-b],[a,-b],[a,b],[-a,b]]).map(([u,v])=>[x+u,y,z+v]);
  }
  // Profil fermé, ou boucle de sections (cadre à véritable ouverture).
  function loft(p,r,boucle=false,trans=v=>v){
    const n=r[0].length,V=r.flat().map(trans),F=[];
    for(let k=0;k<r.length-(boucle?0:1);k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%r.length)*n+i,d=((k+1)%r.length)*n+(i+1)%n;
      F.push([a,c,d],[a,d,b]);
    }
    if(!boucle){const k=(r.length-1)*n;for(let i=1;i<n-1;i++)F.push([0,i,i+1],[k,k+i+1,k+i]);}
    mesh(p,V,F);
  }
  function box(p,x,y,z,a,h,b,c=0,trans=v=>v){
    loft(p,[contour(a,b,c,y,x,z),contour(a,b,c,y+h,x,z)],false,trans);
  }
  // Un volume de papier accordéon : fond, flancs et sommets solidaires.
  // Les méplats des crêtes détaillées évitent les reflets d'arêtes impossibles.
  function plis(p,n,detail){
    const a=.137,b=.065,bas=.020,creux=detail?.034:.054,haut=.072,V=[],F=[],P=[];
    for(let i=0;i<n;i++){
      const x=-a+2*a*i/n,d=2*a/n;
      P.push([x,creux]);
      if(detail)P.push([x+d*.44,haut],[x+d*.56,haut]);else P.push([x+d*.5,haut]);
    }
    P.push([a,creux]);
    const k=P.length,step=detail?3:2;
    for(const z of [-b,b])for(const [x,y] of P)V.push([x,y,z]);
    V.push([-a,bas,-b],[a,bas,-b],[-a,bas,b],[a,bas,b]);
    for(let i=0;i<k-1;i++)F.push([i,k+i,k+i+1],[i,k+i+1,i+1]);
    // Les deux flancs triangulés par cellules; aucune diagonale ne traverse un creux.
    for(const s of [0,1]){
      const off=s*k,L=2*k+2*s,R=L+1;
      const face=(a,b,c)=>F.push(s?[a,c,b]:[a,b,c]);
      for(let i=0;i<n;i++){
        const l=off+i*step,r=l+step;
        face(L,l,r);
        for(let j=l+1;j<r;j++)face(l,j,j+1);
      }
      face(L,off+k-1,R);
    }
    F.push([2*k,2*k+1,2*k+3],[2*k,2*k+3,2*k+2]);
    F.push([2*k,2*k+2,k],[2*k,k,0]);
    F.push([2*k+1,k-1,2*k-1],[2*k+1,2*k-1,2*k+3]);
    mesh(p,V,F,.97);
  }
  function axe(p,x,y,z){
    const V=[],F=[],n=8;
    for(const dz of [-.012,.012])for(let i=0;i<n;i++){
      const t=2*Math.PI*i/n;V.push([x+.005*Math.cos(t),y+.005*Math.sin(t),z+dz]);
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;F.push([i,j,n+j],[i,n+j,n+i]);}
    for(let i=1;i<n-1;i++)F.push([0,i+1,i],[n,n+i,n+i+1]);
    mesh(p,V,F);
  }
  function hash(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['filtr-air']={placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.23,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      // Fermé par défaut; ouvert:true = 65 degrés; angle (degrés) prioritaire.
      const deg=Number.isFinite(o.angle)?Math.min(85,Math.max(0,o.angle)):o.ouvert===true?65:0;
      const t=deg*Math.PI/180,C=Math.cos(t),S=Math.sin(t),pivot=-.170,py=.080;
      const tourner=([x,y,z])=>[pivot+(x-pivot)*C-(y-py)*S,py+(x-pivot)*S+(y-py)*C,z];
      const pieces=[],P=Object.create(null),g=hash(o.graine);
      const variation=.97+.06*((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967295);
      const p=nom=>{
        if(!P[nom]){const [mat,couleur]=palette[nom];P[nom]={nom:'poste-filtr-air-'+nom,mat,couleur:couleur.map(v=>nom==='papier'?v*variation:v),groupe:'filtr-air',tri:[]};pieces.push(P[nom]);}
        return P[nom];
      };
      const c=loin?0:.009,r=(a,b,y)=>contour(a,b,c,y);
      loft(p('cuve'),loin?[r(.159,.084,0),r(.175,.100,.080),r(.154,.079,.080),r(.150,.075,.010)]:[
        r(.156,.082,0),r(.162,.088,.004),r(.162,.088,.061),r(.172,.097,.068),
        r(.175,.100,.076),r(.175,.100,.080),r(.154,.079,.080),r(.150,.075,.010)]);
      loft(p('couvercle'),loin?[r(.174,.099,.081),r(.165,.090,.110)]:[
        r(.174,.099,.081),r(.174,.099,.089),r(.165,.090,.106),r(.158,.083,.110)],false,tourner);
      if(!loin){
        loft(p('joint'),[r(.149,.074,.061),r(.149,.074,.078),r(.136,.064,.078),r(.136,.064,.061)],true);
        for(const x of [-.110,-.055,0,.055,.110])box(p('couvercle'),x,.109,0,.006,.003,.071,0,tourner);
        for(const x of [-.070,.070])box(p('couvercle'),x,.075,0,.005,.0065,.063,0,tourner);
        for(const z of [-1,1])for(const x of [-.105,0,.105])box(p('cuve'),x,.012,z*.088,.004,.046,.004);
        for(const z of [-.052,.052])axe(p('axes'),-.168,.081,z);
      }
      plis(p('papier'),loin?4:24,!loin);
      for(const s of [-1,1])for(const x of [-.119,0,.119]){
        if(!loin)box(p('ancrages'),x,.055,s*.092,.014,.016,.005);
        // Les six ressorts restent sur la cuve lorsque le couvercle pivote.
        if(loin){
          const z=s*.099,a=.011,b=.0025,y=.066,h=deg>0?.012:.027;
          const V=[];for(const dx of [-a,a])V.push([x+dx,y,z+b],[x+dx,y,z-b],[x+dx,y+h,z+s*b]);
          mesh(p('clips'),V,[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]]);
        }else{
          const h=deg>0?.014:.026;
          box(p('clips'),x,.066,s*.099,.010,h,.0025,.0015);
        }
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
