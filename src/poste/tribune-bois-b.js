(function(B){'use strict';B.poste=B.poste||{};
  // x vers la piste, z le long des huit mètres de tribune. Cotes en mètres.
  const N='tribune-bois-b', P={
    charpente:[26,[.137,.108,.081]], bois0:[26,[.235,.199,.155]],
    bois1:[26,[.181,.158,.131]], bois2:[26,[.288,.242,.184]],
    chant:[26,[.101,.077,.050]], rail:[26,[.168,.132,.093]],
    toile:[29.125,[.62,.53,.39]], ourlet:[29.125,[.40,.33,.23]],
    acier:[1.125,[.23,.20,.17]], pierre:[23,[.16,.145,.12]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 427;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Face orientée par une normale de référence, arêtes franches sur les bouts.
  function tri(p,a,b,c,na,nb,nc){if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);else p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Poutres à arêtes adoucies : grandes faces planes, interpolation sur chanfreins.
  function beam(p,a,b,w,h,e=0,twist=0){
    const k=unit(sub(b,a)), U=unit(cross(Math.abs(k[1])>.98?[1,0,0]:[0,1,0],k)), V=cross(k,U);
    const u=add(mul(U,Math.cos(twist)),mul(V,Math.sin(twist))),v=cross(k,u);
    const W=w/2,H=h/2,E=Math.min(e,W*.48,H*.48);
    const q=E?[[W-E,H],[W,H-E],[W,-H+E],[W-E,-H],[-W+E,-H],[-W,-H+E],[-W,H-E],[-W+E,H]]:[[W,H],[W,-H],[-W,-H],[-W,H]];
    const ns=E?[v,u,u,mul(v,-1),mul(v,-1),mul(u,-1),mul(u,-1),v]:null;
    const ring=c=>q.map(([x,y])=>add(c,add(mul(u,x),mul(v,y))));const A=ring(a),C=ring(b),n=q.length;
    for(let i=0;i<n;i++){const j=(i+1)%n;const normal=unit(add(mul(u,q[i][0]+q[j][0]),mul(v,q[i][1]+q[j][1])));
      // For a rectangle the edge normal is perpendicular to its edge, not its diagonal.
      const f=unit(add(mul(u,q[i][1]-q[j][1]),mul(v,q[j][0]-q[i][0])));
      const out=dot(f,normal)>0?f:mul(f,-1);quad(p,A[i],A[j],C[j],C[i],ns?ns[i]:out,ns?ns[j]:out,ns?ns[j]:out,ns?ns[i]:out);}
    for(let i=1;i<n-1;i++){tri(p,A[0],A[i],A[i+1],mul(k,-1),mul(k,-1),mul(k,-1));tri(p,C[0],C[i],C[i+1],k,k,k);}
  }
  B.poste[N]={placement:{recul:[2.8,7.5],pas:11,souplesse:0,rayon:4.7,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,r=rng(seed(o.graine)), pieces=[], cache={};
    const piece=n=>cache[n]||(pieces.push(cache[n]={nom:'poste-'+N+'-'+n,tri:[],mat:P[n][0],couleur:P[n][1].slice(),groupe:N}),cache[n]);
    const bar=(n,a,b,w,h,e=.008,t=0)=>beam(piece(n),a,b,w,h,loin?0:e,t);
    const long=(n,x,y,z0,z1,w,h,e=.005,t=0)=>bar(n,[x,y,z0],[x,y,z1],w,h,e,t);
    const teinte=()=>['bois0','bois1','bois2'][Math.floor(r()*3)];
    const phase=r()*.75-.375;
    const zP=[-3.68,-1.91,.12,1.94,3.66], xs=[1.43,.49,-.45,-1.39], ys=[.25,.61,.97,1.33];
    // Quatre niveaux de plancher ouvert sur la charpente, une allée à gauche.
    for(let i=0;i<4;i++){
      const x=xs[i],y=ys[i];
      if(loin){long('bois0',x,y,-3.82,3.82,.91,.075);long('bois2',x-.22,y+.36,-2.81,3.81,.31,.095);}
      else{
        for(let j=0;j<4;j++){
          const xx=x-.34+j*.226+(r()-.5)*.009;
          const cuts=[-3.82,-.92+(r()-.5)*.62,1.49+(r()-.5)*.7,3.82];
          for(let k=0;k<3;k++)long(teinte(),xx,y+(r()-.5)*.009,cuts[k]+.006,cuts[k+1]-.006,.216,.072,.005,(r()-.5)*.022);
        }
        for(let j=0;j<2;j++){
          const cuts=[-2.81,-.42+(r()-.5)*.95,1.87+(r()-.5)*.8,3.81];
          for(let k=0;k<3;k++)long(teinte(),x-.30+j*.16,y+.36+(r()-.5)*.014,cuts[k]+.004,cuts[k+1]-.004,.151,.087,.009,(r()-.5)*.04);
        }
      }
      long('chant',x+.445,y-.067,-3.82,3.82,.085,.13,.006);
      for(const z of (loin?[-2.65,.16,3.55]:[-2.64,-.94,.39,1.86,3.55]))bar('charpente',[x-.22,y+.025,z],[x-.22,y+.32,z+.006],.075,.075,.005);
    }
    // Poteaux porteurs et limons. Les appuis ne débouchent pas dans l'assise.
    for(const z of (loin?[-3.68,.12,3.66]:zP)){
      bar('pierre',[1.50,.035,z-.11],[1.50,.035,z+.11],.27,.07,0);
      bar('charpente',[1.50,.12,z],[-1.85,1.39,z+.012],.17,.19,.012);
      bar('charpente',[-1.65,.06,z],[-1.65,1.27,z],.17,.16,.01);
      if(!loin){bar('charpente',[-.64,.06,z],[-.64,.91,z+.008],.13,.14,.01);bar('charpente',[-1.57,.14,z],[.26,.69,z+.014],.095,.13,.008);}
    }
    // Sept petites marches intermédiaires dans l'allée, nez irréguliers.
    for(let i=0;i<3;i++){const x=xs[i]-.47,y=ys[i]+.18;long('bois1',x,y,-3.78,-2.86,.42,.075,.006);}
    // Auvent incliné, textile sous tension, quatre lignes de poteaux non clonées.
    const roof=(t,s)=>{const a=Math.sin(Math.PI*t),b=Math.sin(Math.PI*s);
      return [-2.02+4.04*t+.045*Math.sin(s*9.1)*Math.sin(Math.PI*t),3.72-.43*t-.13*a*(.56+.44*b)+.036*Math.sin(s*6.7+.3+phase)+.014*a*Math.sin(s*25.1+phase),-4+8*s];};
    const postes=[[-1.82,-3.68],[-1.82,.12],[-1.82,3.66],[1.78,-3.68],[1.78,3.66]];
    postes.forEach(([x,z],i)=>{const a=[x,.08,z], b=[x+(i%2?.018:-.014),roof((x+2.02)/4.04,(z+4)/8)[1]-.20,z+(i-2)*.007];
      bar('charpente',a,b,.15,.17,.011,(i-2)*.009);
      bar('pierre',[x,.04,z-.12],[x,.04,z+.12],.25,.08,0);
      if(!loin){bar('charpente',[x,b[1]-.52,z],[x+(x<0?.42:-.42),b[1]-.07,z+.017],.095,.12,.007);}
    });
    for(const x of [-1.82,1.78]){const a=roof((x+2.02)/4.04,.025),b=roof((x+2.02)/4.04,.975);a[1]-=.22;b[1]-=.22;bar('charpente',a,b,.13,.13,.008);}
    for(const z of (loin?[-3.7,3.7]:[-3.7,-1.89,.12,1.96,3.7])){const a=roof(.04,(z+4)/8),b=roof(.96,(z+4)/8);a[1]-=.25;b[1]-=.25;bar('charpente',a,b,.095,.105,.007);}
    // Garde-corps arrière et latéraux, avec potelets et une lisse intermédiaire.
    for(const z of [-3.8,3.8]){
      for(const i of [0,1,2,3])bar('rail',[xs[i],ys[i],z],[xs[i]+.012,ys[i]+.94,z+.006],.075,.075,.007);
      for(const h of (loin?[.94]:[.48,.94]))bar('rail',[xs[0]+.10,ys[0]+h,z],[xs[3]-.24,ys[3]+h,z],.073,.089,.006);
    }
    for(const z of (loin?[-3.72,3.72]:[-3.72,-1.92,.17,1.98,3.72]))bar('rail',[-1.78,1.29,z],[-1.78,2.27,z+.006],.075,.075,.006);
    for(const y of (loin?[2.27]:[1.82,2.27]))long('rail',-1.78,y,-3.81,3.81,.08,.09,.006);
    // Surface fermée mince ; normales dérivées des tangentes locales.
    const nx=loin?2:8,nz=loin?6:22,A=[],D=[],ns=[];
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const t=i/nx,s=j/nz,p=roof(t,s),dt=sub(roof(t+.0001,s),roof(t-.0001,s)),ds=sub(roof(t,s+.0001),roof(t,s-.0001));
      A.push(p);D.push(add(p,[0,-.018,0]));ns.push(unit(cross(ds,dt)));
    }
    const T=piece('toile'),id=(i,j)=>j*(nx+1)+i;
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=id(i,j),b=id(i,j+1),c=id(i+1,j+1),d=id(i+1,j);
      quad(T,A[a],A[b],A[c],A[d],ns[a],ns[b],ns[c],ns[d]);quad(T,D[a],D[b],D[c],D[d],mul(ns[a],-1),mul(ns[b],-1),mul(ns[c],-1),mul(ns[d],-1));}
    const edge=(a,b,n)=>quad(T,A[a],A[b],D[b],D[a],n);
    for(let j=0;j<nz;j++){edge(id(0,j),id(0,j+1),[-1,0,0]);edge(id(nx,j),id(nx,j+1),[1,0,0]);}
    for(let i=0;i<nx;i++){edge(id(i,0),id(i+1,0),[0,0,-1]);edge(id(i,nz),id(i+1,nz),[0,0,1]);}
    if(!loin){for(const s of [.13,.37,.61,.84])for(let i=0;i<8;i++){const a=roof(i/8,s),b=roof((i+1)/8,s);a[1]+=.008;b[1]+=.008;bar('ourlet',a,b,.022,.012,0);}}
    if(!loin)for(const t of [0,1])for(let j=0;j<6;j++){const a=roof(t,.003+.994*j/6),b=roof(t,.003+.994*(j+1)/6);a[1]-=.022;b[1]-=.022;bar('ourlet',a,b,.027,.039,0);}
    for(const [x,z] of postes){const t=x<0?.045:.94,s=(z+4)/8,a=roof(t,s);
      bar('acier',[a[0],a[1]-.245,z],[a[0]+(x<0?-.035:.035),a[1]-.023,z+.012],.025,.032,0);
      if(!loin)bar('acier',[x+.078,1.02,z-.044],[x+.078,1.02,z+.044],.012,.045,0);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
