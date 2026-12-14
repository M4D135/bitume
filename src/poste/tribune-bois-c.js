(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tribune-bois-c';
  const palette={
    ossature:[26,[.125,.105,.079]], bois0:[26,[.224,.184,.135]],
    bois1:[26,[.177,.152,.117]], bois2:[26,[.262,.222,.166]],
    rive:[26,[.102,.088,.068]], garde:[26,[.197,.168,.126]],
    grain:[26,[.129,.105,.079]], acier:[1.125,[.19,.17,.145]],
    toile:[29.125,[.47,.391,.277]], ourlet:[29.125,[.347,.280,.190]],
    pierre:[23,[.132,.126,.113]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque primitive est un volume fermé. Les plis nets ne partagent pas
  // leurs normales avec la toile ou avec la face perpendiculaire d'une planche.
  function mesh(p,V,F,smooth,convex){
    const c=convex?mul(V.reduce(add,[0,0,0]),1/V.length):null;
    const adj=V.map(()=>[]), faces=[];
    for(const f of F){let [a,b,d]=f;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));
      if(c&&dot(n,sub(V[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}n=unit(n);
      const ids=[a,b,d];faces.push([ids,n]);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);adj[i].push([n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);}
    }
    for(const [ids,n] of faces){const ns=ids.map(i=>smooth?unit(adj[i].reduce((s,[q,w])=>dot(n,q)>.65?add(s,mul(q,w)):s,[0,0,0])):n.slice());p.tri.push([...ids.map(i=>V[i]),...ns]);}
  }
  // Poutres à chanfrein réel, sections octogonales ; le LOD emploie des prismes.
  function beam(p,a,b,w,h,r=0){
    const d=sub(b,a),L=Math.hypot(...d),t=unit(d),ref=Math.abs(t[1])>.9?[1,0,0]:[0,1,0];
    const u=unit(sub(ref,mul(t,dot(ref,t)))),v=cross(t,u);
    r=Math.min(r,L*.20,w*.20,h*.20);const W=w/2,H=h/2;
    const section=(A,B,k)=>k?[[A-k,B],[-A+k,B],[-A,B-k],[-A,-B+k],[-A+k,-B],[A-k,-B],[A,-B+k],[A,B-k]]:[[A,B],[-A,B],[-A,-B],[A,-B]];
    const rings=r?[[0,W,H,r],[L,W,H,r]]:[[0,W,H,0],[L,W,H,0]];
    const V=[],F=[],n=r?8:4;
    for(const [s,A,B,k] of rings)for(const [x,y] of section(A,B,k))V.push(add(add(add(a,mul(t,s)),mul(u,x)),mul(v,y)));
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n,a=i*n+j,b=i*n+k,c=(i+1)*n+k,d=(i+1)*n+j;F.push([a,b,c],[a,c,d]);}
    const last=(rings.length-1)*n;for(let j=1;j<n-1;j++)F.push([0,j+1,j],[last,last+j,last+j+1]);
    mesh(p,V,F,!!r,true);
  }
  function box(p,x,y,z,l,h,w,r=0){beam(p,[x-l/2,y,z],[x+l/2,y,z],h,w,r);}
  function clou(p,x,y,z,r){
    const V=[],F=[],n=6;
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){const a=j*Math.PI/3;V.push([x+r*Math.cos(a),y+k*.004,z+r*Math.sin(a)]);}
    for(let j=0;j<n;j++){const k=(j+1)%n;F.push([j,k,k+n],[j,k+n,j+n]);}for(let j=1;j<n-1;j++)F.push([0,j,j+1],[n,n+j+1,n+j]);mesh(p,V,F,false,true);
  }
  // L'auvent descend vers l'arrière. Les travées de toile sont légèrement
  // creusées entre les chevrons, avec une seconde courbure transversale.
  function toitY(x,z){const u=(z+1.72)/3.34;return 3.27-.37*u-.047*Math.sin(Math.PI*(x+4)/2)**2-.032*Math.sin(Math.PI*u)**2;}
  function toile(p,x0,x1,z0,z1,nx,nz,offset,ep){
    const V=[],F=[],row=nz+1,N=(nx+1)*row;
    for(let k=0;k<2;k++)for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz;V.push([x,toitY(x,z)+offset-k*ep,z]);}
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){let a=i*row+j,b=a+1,c=b+row,d=a+row;F.push([a,b,c],[a,c,d],[a+N,c+N,b+N],[a+N,d+N,c+N]);}
    const bord=[];for(let j=0;j<nz;j++)bord.push(j);for(let i=0;i<nx;i++)bord.push(i*row+nz);for(let j=nz;j>0;j--)bord.push(nx*row+j);for(let i=nx;i>0;i--)bord.push(i*row);
    for(let j=0;j<bord.length;j++){let a=bord[j],b=bord[(j+1)%bord.length];F.push([b,a,a+N],[b,a+N,b+N]);}mesh(p,V,F,true,false);
  }
  B.poste[NOM]={placement:{recul:[2.5,5],pas:10,souplesse:.04,rayon:4.4,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],map={};
      const P=k=>map[k]||(pieces.push(map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:NOM}),map[k]);
      const bois=()=>P('bois'+Math.floor(r()*3));
      const rond=loin?0:.006, cadres=[-3.72,-1.66,1.66,3.72];
      // Quatre rangées, deux blocs et un escalier central de 92 cm.
      for(let i=0;i<4;i++){
        const y=.20+.30*i,z=-1.47+.66*i;
        for(const s of [-1,1]){
          const x=s*2.15,l=3.38;
          const n=loin?1:3;
          for(let j=0;j<n;j++)box(bois(),x,y-.035,z+(j+.5)*.64/n,l,.07,.64/n-.009,rond);
          const m=loin?1:2;
          for(let j=0;j<m;j++)box(bois(),x,y+.32,z+.33+(j+.5)*.29/m,l,.072,.29/m-.006,rond);
          if(!loin){
            // Les têtes noyées dépassent de 4 mm, grain en relief très discret.
            for(const xx of [x-1.42,x+1.42]){clou(P('acier'),xx,y+.356,z+.405,.012);clou(P('acier'),xx,y+.356,z+.55,.012);}
            for(let j=0;j<3;j++){const xx=x+(r()-.5)*2.65,zz=z+(j%2?.49:.365)+r()*.10;
              box(P('grain'),xx,y+.357,zz,.16+r()*.42,.002,.003+r()*.003);}
            for(const xx of [x-1.40,x+1.40])box(P('ossature'),xx,y+.14,z+.475,.105,.32,.14);
            box(P('rive'),x,y-.084,z+.022,l,.088,.045,rond);
          }
        }
        if(loin)for(const s of [-1,1])box(P('ossature'),s*2.15,y+.14,z+.475,.15,.28,.14);
        for(let j=0;j<2;j++){const h=i===0?.1*(j+1):y-.15*(1-j);box(P('rive'),0,h-.045,z+(j+.5)*.33,.90,.09,.318,rond);if(!loin)box(P('ossature'),0,h/2-.022,z+(j+.5)*.33,.74,h-.044,.13);}
        box(P('ossature'),0,y-.12,z+.47,7.63,.13,.14);
      }
      if(loin)beam(P('ossature'),[0,.035,-1.12],[0,.92,1.04],.055,.15);
      // Portiques en bois, limons et contreventements : dessous ouvert.
      for(const x of cadres){
        for(const i of loin?[0,3]:[0,1,2,3]){const y=.2+.30*i,z=-1.47+.66*i+.48;
          if(!loin)box(P('pierre'),x,.035,z,.25,.07,.24);
          box(P('ossature'),x,loin?(y-.07)/2:y/2,z,.135,loin?y-.07:y-.14,.135);}
        beam(P('ossature'),[x,.105,-.80],[x,.82,1.08],.17,.145,0);
        if(!loin){beam(P('ossature'),[x,.10,.95],[x,.56,.14],.10,.10);beam(P('ossature'),[x,.09,-.95],[x,.36,.25],.09,.09);}
      }
      if(!loin)for(const x of [-2.7,2.7])beam(P('ossature'),[x-.8,.10,1.0],[x+.8,.94,1.0],.09,.09);
      // Garde-corps latéraux inclinés et arrière, l'accès central reste libre.
      for(const s of [-1,1]){const x=s*3.79;
        for(const i of loin?[0,3]:[0,1,2,3]){const z=-1.43+.66*i,y=.2+.30*i,h=1.16+.94*(z+1.46)/2.59-y;box(P('garde'),x,y+h/2,z,.085,h,.085,rond);}
        beam(P('garde'),[x,1.16,-1.46],[x,2.10,1.13],.095,.115,rond);
        if(!loin)beam(P('garde'),[x,.70,-1.46],[x,1.64,1.13],.055,.075,rond);
      }
      for(const x of [-3.79,0,3.79])box(P('garde'),x,1.60,1.13,.09,1,.09,rond);
      box(P('garde'),0,2.10,1.13,7.64,.10,.105,rond);
      if(!loin)box(P('garde'),0,1.63,1.13,7.64,.075,.08,rond);
      // Six montants, chevrons sous tension et lisses sous la toile.
      for(const x of cadres){box(P('ossature'),x,1.405,1.34,.14,2.81,.14,rond);
        if(Math.abs(x)>3){box(P('ossature'),x,1.56,-1.55,.14,3.12,.14,rond);}
        beam(P('garde'),[x,toitY(x,-1.59)-.125,-1.59],[x,toitY(x,1.48)-.125,1.48],.12,.11,rond);
        if(!loin)beam(P('ossature'),[x,2.38,1.34],[x,toitY(x,.74)-.16,.74],.085,.085);
      }
      for(const z of loin?[-1.60,1.48]:[-1.60,-.04,1.48])box(P('garde'),0,toitY(0,z)-.12,z,7.82,.12,.105,rond);
      toile(P('toile'),-4,4,-1.72,1.62,loin?5:24,loin?1:8,0,.026);
      if(!loin){for(const x of [-2,0,2])toile(P('ourlet'),x-.018,x+.018,-1.72,1.62,1,8,.007,.013);
        for(const z of [-1.70,1.60])toile(P('ourlet'),-4,4,z-.018,z+.018,24,1,.007,.013);
        for(const x of [-3.72,-1.66,1.66,3.72])for(const z of [-1.68,1.58])clou(P('acier'),x,toitY(x,z)+.007,z,.016);}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
