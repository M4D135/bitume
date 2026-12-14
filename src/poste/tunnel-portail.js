(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tunnel-portail', PI=Math.PI, L=4.5, H=2.4, V=3.65, W=5.5, T=6.78;
  const palette={joint:[23,[.066,.061,.053]], granit0:[23,[.220,.207,.185]],
    granit1:[23,[.194,.189,.178]], granit2:[23,[.253,.240,.216]],
    granit3:[23,[.163,.169,.158]], claveau0:[23,[.304,.284,.249]],
    claveau1:[23,[.236,.227,.210]], corniche:[23,[.207,.201,.184]],
    humide:[17,[.112,.119,.110]], calcaire:[23,[.295,.278,.244]],
    fer:[7,[.047,.048,.045]], verre:[17,[.91,.56,.20]], grille:[1.125,[.19,.18,.16]], voute:[23,[.102,.099,.091]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 134;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par groupe de lissage : les lits et les parements restent des plis.
  function mesh(p,pts,faces){const sums=new Map(), ready=[];
    for(const [a,b,c,g,d] of faces){let ids=[a,b,c],f=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));
      if(dot(f,d)<0){ids=[a,c,b];f=f.map(v=>-v);}const n=unit(f);ready.push([ids,g,n]);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(pts[ids[(j+1)%3]],pts[i]),v=sub(pts[ids[(j+2)%3]],pts[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),k=g+':'+i,s=sums.get(k)||[0,0,0];
        sums.set(k,s.map((x,h)=>x+n[h]*angle));}}
    for(const [ids,g,n] of ready){const ns=ids.map(i=>{const s=unit(sums.get(g+':'+i));return dot(s,n)>1e-5?s:n;});
      p.tri.push([...ids.map(i=>pts[i]),...ns]);}}
  function quad(f,a,b,c,d,g,n){f.push([a,b,c,g,n],[a,c,d,g,n]);}
  const rect=(z0,y0,z1,y1)=>[[z0,y0],[z1,y0],[z1,y1],[z0,y1]];
  // Polygones convexes en (z,y), extrudés selon la route. Chanfrein sur les deux faces.
  function prism(p,poly,x0,x1,bevel=0,side=0){const n=poly.length,ctr=poly.reduce((a,v)=>[a[0]+v[0]/n,a[1]+v[1]/n],[0,0]);
    const cap=poly.map(v=>mix(v,ctr,bevel));const d=Math.min(.034,(x1-x0)*.24);
    const rings=bevel?[[x0,cap],[x0+d,poly],[x1-d,poly],[x1,cap]]:[[x0,poly],[x1,poly]];
    const pts=rings.flatMap(([x,r])=>r.map(([z,y])=>[x,y,z])),f=[],last=(rings.length-1)*n;
    if(bevel){const h=pts.length;pts.push([x0+.006+.011*Math.abs(Math.sin(ctr[0]*9+ctr[1]*13+x0*41)),ctr[1],ctr[0]]);
      for(let i=0;i<n;i++)f.push([h,i,(i+1)%n,'face',[-1,0,0]]);}
    else for(let i=1;i<n-1;i++)f.push([0,i,i+1,'face',[-1,0,0]]);
    for(let i=1;i<n-1;i++)f.push([last,last+i,last+i+1,'dos',[1,0,0]]);
    for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=r*n+i,b=r*n+j;
      const v=[0,(poly[i][1]+poly[j][1])/2-ctr[1],(poly[i][0]+poly[j][0])/2-ctr[0]];
      quad(f,a,b,b+n,a+n,bevel?'biseau':('flanc'+i),v);}
    if(side){const transform=v=>[side*v[2],v[1],-side*v[0]];mesh(p,pts.map(transform),f.map(([a,b,c,g,n])=>[a,b,c,g,transform(n)]));}else mesh(p,pts,f);return cap;}
  // Extrados rectangulaire et intrados elliptique : pas de surface dans le vide routier.
  function arc(a,rz,ry){return [rz*Math.cos(a),H+ry*Math.sin(a)];}
  function portique(p,x0,x1,n){const angles=Array.from({length:n+1},(_,i)=>i*PI/n);
    const largeur=W-.06,li=L+.055,vi=V+.04,coin=Math.atan2((T-H)*li,largeur*vi);angles.push(coin,PI-coin);angles.sort((a,b)=>a-b);
    const inner=[[li,0]],outer=[[largeur,0]];
    for(const a of angles){const [z,y]=arc(a,li,vi),dy=y-H,k=Math.min(largeur/Math.max(1e-12,Math.abs(z)),(T-H)/Math.max(1e-12,dy));inner.push([z,y]);outer.push([z*k,H+dy*k]);}
    inner.push([-li,0]);outer.push([-largeur,0]);const m=inner.length;
    const pts=[x0,x1].flatMap(x=>[inner,outer].flatMap(r=>r.map(([z,y])=>[x,y,z]))),f=[];
    for(let i=0;i<m-1;i++){const j=i+1,di=[0,(inner[i][1]+inner[j][1]-outer[i][1]-outer[j][1])/2,(inner[i][0]+inner[j][0]-outer[i][0]-outer[j][0])/2];
      quad(f,i,j,m+j,m+i,'front',[-1,0,0]);quad(f,2*m+i,2*m+j,3*m+j,3*m+i,'arriere',[1,0,0]);
      quad(f,i,2*m+i,2*m+j,j,'voute',di);
      quad(f,m+i,m+j,3*m+j,3*m+i,'exterieur'+i,di.map(v=>-v));}
    for(const i of [0,m-1])quad(f,i,m+i,3*m+i,2*m+i,'sol',[0,-1,0]);
    mesh(p,pts,f);}
  // Intersection d'un polygone convexe avec le demi-plan f>=0.
  function clip(poly,f){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],u=f(a),v=f(b);if(u>=0)out.push(a);if((u>=0)!==(v>=0))out.push(mix(a,b,u/(u-v)));}return out;}
  function aire(p){return Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0))/2;}
  B.poste[NOM]={
    // Centre de la chaussée, à 4,5 m en dedans de son bord ; non raccordable.
    placement:{recul:[-4.5,-4.5],pas:120,souplesse:0,rayon:6.2,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],mats=new Map();
      const piece=k=>{if(!mats.has(k)){const [mat,couleur]=palette[k],p={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};mats.set(k,p);pieces.push(p);}return mats.get(k);};
      const pierre=()=>piece('granit'+Math.floor(r()*4));
      const b=loin?0:.095, n=loin?12:32;
      const filets=[-5.06+(r()-.5)*.25,-3.65+(r()-.5)*.36,.63+(r()-.5)*.60,4.96+(r()-.5)*.30];
      function eau(cap,x,prob=.55){if(loin)return;
        const milieu=cap.reduce((a,v)=>a+v[0]/cap.length,0),dist=Math.min(...filets.map(v=>Math.abs(v-milieu)));
        if(r()>prob*(dist<.42?1:.13))return;
        const z=milieu+(r()-.5)*.07,ys=[];
        for(let i=0;i<cap.length;i++){const a=cap[i],b=cap[(i+1)%cap.length];if((a[0]<=z&&b[0]>z)||(b[0]<=z&&a[0]>z))ys.push(mix(a,b,(z-a[0])/(b[0]-a[0]))[1]);}
        if(ys.length<2)return;const lo=Math.min(...ys),hi=Math.max(...ys),h=hi-lo;
        if(h<.13)return;
        const y0=lo+(.08+.27*r())*h,y1=hi-.018*h,ym=(y0+y1)/2,w=.011+.043*r();
        let streak=[[z-w*.43,y1],[z+w*.67,y1-.10*h],[z+.004,y0],[z-w*.58,ym-.10*h]];
        // Le filet est découpé par le contour du bloc, y compris les pierres en coin.
        const sens=Math.sign(cap.reduce((s,a,i)=>{const b=cap[(i+1)%cap.length];return s+a[0]*b[1]-a[1]*b[0];},0));
        for(let i=0;i<cap.length;i++){const a=cap[i],b=cap[(i+1)%cap.length];streak=clip(streak,v=>sens*((b[0]-a[0])*(v[1]-a[1])-(b[1]-a[1])*(v[0]-a[0]))-.0001);}
        if(streak.length>=3&&aire(streak)>.00025)prism(piece(r()<.22?'calcaire':'humide'),streak,x-.004,x-.002);
      }
      portique(piece('joint'),-.87,2.7,n);
      // Une maçonnerie en anneau indépendante du fond de joint. Les joints sont creux.
      const ar=loin?10:30;
      for(let i=0;i<ar;i++){const a=PI*i/ar+.003,c=PI*(i+1)/ar-.003,ray=5.06+(r()-.5)*.045,haut=4.18+(r()-.5)*.045;
        const p=[arc(a,L+.008,V+.008),arc(a,ray,haut),arc(c,ray,haut),arc(c,L+.008,V+.008)];
        const x=-1.13+(r()-.5)*.028;const cap=prism(piece('claveau'+(r()<.36?1:0)),p,x,-.72,b);eau(cap,x,.29);}
      // Piedroits en blocs d'appareil et pierres de taille alternées.
      const rangs=loin?3:8;
      for(const s of [-1,1])for(let i=0;i<rangs;i++){const y0=i*H/rangs+.012,y1=(i+1)*H/rangs-.012;
        const z0=4.51,z1=5.48,sep=5.05+(r()-.5)*.1;
        const q=rect(s>0?z0:-sep,y0,s>0?sep:-z0,y1),f=-1.115+(r()-.5)*.018;
        eau(prism(piece('claveau'+(i%2)),q,f,-.72,b),f,.48);
        prism(pierre(),rect(s>0?sep+.022:-z1,y0,s>0?z1:-sep-.022,y1),-.995+(r()-.5)*.02,-.70,b);}
      // Moellons d'écoinçon, taillés contre l'extrados ; rangées décalées.
      const rows=loin?4:11,step=(T-H)/rows;
      const bord=y=>5.02*Math.sqrt(Math.max(0,1-((y-H)/4.18)**2));
      for(let i=0;i<rows;i++){const y0=H+i*step+.013,y1=H+(i+1)*step-.013;
        const z0=bord(y0),z1=bord(y1),width=loin?1.55:.70;
        for(const s of [-1,1]){let z=-((i%2)*width*.48);while(z<W){const next=Math.min(W,z+width*(.83+.34*r()));
          let p=rect(Math.max(.012,z+.012),y0,next-.012,y1);
          if(next-.012>Math.max(.012,z+.012))p=clip(p,v=>v[0]-(z0+(z1-z0)*(v[1]-y0)/(y1-y0))+.015);else p=[];
          if(p.length>=3&&aire(p)>.012){p=p.map(([z,y])=>[s*z,y]);const x=-1.006+(r()-.5)*.027;
            const cap=prism(pierre(),p,x,-.70,b);
            eau(cap,x,.74);}
          z=next;}}}
      // Anneau de reprise au revers : pierre humide, relief hors du gabarit routier.
      if(!loin){for(let i=0;i<16;i++){const a=i*PI/16+.004,c=(i+1)*PI/16-.004;
          prism(piece('voute'),[arc(a,L+.014,V+.015),arc(a,L+.12,V+.12),arc(c,L+.12,V+.12),arc(c,L+.014,V+.015)],.19,.48);}
        for(const s of [-1,1])prism(piece('voute'),rect(s>0?4.514:-4.65,.006,s>0?4.65:-4.514,H-.006),.19,.48);}
      // Retour latéral appareillé, sur les deux joues, à largeur constante.
      // Au LOD un seul retour par joue, le fond conserve le volume.
      for(const s of [-1,1]){const rows=loin?1:6,cols=loin?1:3;
        for(let i=0;i<rows;i++){const y0=i*T/rows+(loin?0:.012),y1=(i+1)*T/rows-(loin?0:.012);
          let z=-.87;for(let j=0;j<cols;j++){const next=j===cols-1?2.7:-.87+(j+1)*3.57/cols+(r()-.5)*.24;
            prism(pierre(),rect(s>0?z+.008:-next+.008,y0,s>0?next-.008:-z-.008,y1),-W,-W+.14,b,s);z=next;}}}
      // Chaperon saillant : joints décalés, haut exactement à 7 m.
      const blocs=loin?3:14;
      for(let i=0;i<blocs;i++)prism(piece('corniche'),rect(-W+i*11/blocs+.006,T,-W+(i+1)*11/blocs-.006,7),-1.28,-.48,b*.65);
      // Petites lanternes protégées, deux sur les jambages et deux sous la voûte.
      for(const s of [-1,1]){const z=s*4.82;
        prism(piece('fer'),rect(z-.15,1.98,z+.15,2.36),-1.28,-1.09,b);
        prism(piece('verre'),rect(z-.105,2.035,z+.105,2.30),-1.31,-1.26,b);
        if(!loin){for(let j=-1;j<=1;j++)prism(piece('grille'),rect(z+j*.078-.009,2.025,z+j*.078+.009,2.31),-1.325,-1.30,b);}}
      for(const x of [.40,1.92]){prism(piece('fer'),rect(-.28,5.86,.28,6.03),x-.22,x+.22,b);
        prism(piece('verre'),rect(-.23,5.80,.23,5.88),x-.17,x+.17,b);}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
