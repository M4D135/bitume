(function(B){'use strict';B.poste=B.poste||{};
  // Voie de mine étroite, trois bennes rivetées, charbon et scories. Unités SI.
  const TAU=2*Math.PI;
  const palette={
    'rail-tete':[1.125,[.19,.18,.165]], 'rail-ame':[7,[.09,.047,.028]],
    traverses:[26,[.083,.055,.035]], chassis:[7,[.044,.039,.034]],
    roues:[1.125,[.125,.117,.103]], caisse:[17,[.15,.084,.042]],
    rouille:[18.125,[.18,.071,.032]], patine:[7,[.103,.059,.032]],
    minerai:[23,[.20,.135,.083]], 'minerai-sombre':[23,[.11,.073,.043]],
    charbon:[23,[.024,.023,.024]], 'charbon-eclat':[23,[.043,.042,.044]],
    scories:[23,[.115,.118,.112]], 'scories-claires':[23,[.166,.149,.127]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 151;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function face(p,a,b,c,ns){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,...(ns||[n,n,n])]);}
  function quad(p,a,b,c,d){face(p,a,b,c);face(p,a,c,d);}
  // Polyèdre convexe : contrôle du sens, puis normales lissées par angle si demandé.
  function poly(p,v,f,smooth=false){const centre=mul(v.reduce(add,[0,0,0]),1/v.length), sum=v.map(()=>[0,0,0]);
    const fs=f.map(t=>{let [a,b,c]=t;let n=unit(cross(sub(v[b],v[a]),sub(v[c],v[a])));
      if(dot(n,sub(v[a],centre))<0){[b,c]=[c,b];n=mul(n,-1);}const ids=[a,b,c];
      if(smooth)for(let k=0;k<3;k++){const i=ids[k],u=sub(v[ids[(k+1)%3]],v[i]),w=sub(v[ids[(k+2)%3]],v[i]);sum[i]=add(sum[i],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}
      return {ids,n};});
    const normals=smooth?sum.map(unit):null;
    for(const {ids,n} of fs)face(p,...ids.map(i=>v[i]),smooth?ids.map(i=>dot(normals[i],n)>1e-6?normals[i]:n):null);
  }
  function ring(x,y,z,rx,rz){return [[x-rx,y,z-rz],[x+rx,y,z-rz],[x+rx,y,z+rz],[x-rx,y,z+rz]];}
  function box(p,x,y,z,dx,dy,dz,angle=0){const v=[...ring(0,-dy/2,0,dx/2,dz/2),...ring(0,dy/2,0,dx/2,dz/2)].map(([a,b,c])=>[x+a*Math.cos(angle)-c*Math.sin(angle),y+b,z+a*Math.sin(angle)+c*Math.cos(angle)]);
    poly(p,v,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);}
  // Révolution autour de z : flancs plats, surfaces roulantes à normales radiales.
  // Profil ordonné de z négatif à z positif, chaque anneau est partagé.
  function cyl(p,x,y,z,profil,n){const v=profil.map(([dz,r])=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*TAU/n),y+r*Math.sin(i*TAU/n),z+dz]));
    for(let k=0;k<v.length-1;k++){const dr=profil[k+1][1]-profil[k][1], dz=profil[k+1][0]-profil[k][0];
      const normal=i=>unit([dz*Math.cos(i*TAU/n),dz*Math.sin(i*TAU/n),-dr]);
      for(let i=0;i<n;i++){const j=(i+1)%n,a=v[k][i],b=v[k][j],c=v[k+1][j],d=v[k+1][i],ni=normal(i),nj=normal(j);
        face(p,a,b,c,[ni,nj,nj]);face(p,a,c,d,[ni,nj,ni]);}}
    const a=v[0],b=v[v.length-1];for(let i=1;i<n-1;i++){face(p,a[0],a[i+1],a[i]);face(p,b[0],b[i],b[i+1]);}}
  function benne(p,x){const a=ring(x,.64,0,.91,.57),b=ring(x,1.58,0,1.20,.79),c=ring(x,1.58,0,1.14,.73),d=ring(x,.70,0,.86,.52);
    // Tôle à épaisseur visible : quatre parois externes, lèvres, intérieur et fond.
    quad(p,a[0],a[1],a[2],a[3]);quad(p,d[0],d[3],d[2],d[1]);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(p,a[i],b[i],b[j],a[j]);quad(p,b[i],c[i],c[j],b[j]);quad(p,c[i],d[i],d[j],c[j]);}}
  // Pierres en deux anneaux irréguliers. Ancrage exactement au plan de support.
  function roche(p,x,y,z,rx,rz,h,n,r,lisse=false,ancre=false){const v=[[x,y,z],[x+(r()-.5)*rx*.45,y+h,z+(r()-.5)*rz*.45]],f=[];const a0=r()*TAU;
    for(let i=0;i<n;i++){const a=a0+i*TAU/n,s=.76+.24*r();v.push([x+rx*s*Math.cos(a),y+(ancre?0:h*(.12+.17*r())),z+rz*s*Math.sin(a)]);
      if(lisse)v.push([x+rx*s*.61*Math.cos(a),y+h*(.36+.19*r()),z+rz*s*.61*Math.sin(a)]);}
    for(let i=0;i<n;i++){const a=2+i*(lisse?2:1),b=2+((i+1)%n)*(lisse?2:1);f.push([0,b,a]);if(lisse)f.push([a,b,b+1],[a,b+1,a+1],[1,a+1,b+1]);else f.push([1,a,b]);}poly(p,v,f,lisse&&!ancre);}
  // Projection verticale sur le tas déjà construit, pour incruster les éclats.
  function surface(tris,x,z,sol){let y=sol;for(const [a,b,c] of tris){const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],d=ux*vz-uz*vx;if(Math.abs(d)<1e-10)continue;
    const u=((x-a[0])*vz-(z-a[2])*vx)/d,v=(ux*(z-a[2])-uz*(x-a[0]))/d;
    if(u>=0&&v>=0&&u+v<=1)y=Math.max(y,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));}return y;}
  B.poste['wagonnets']={placement:{recul:[2.8,5.5],pas:15,souplesse:0,rayon:6.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],m=Object.create(null);
    const P=nom=>{if(!m[nom]){const [mat,couleur]=palette[nom];m[nom]={nom:'poste-wagonnets-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'wagonnets'};pieces.push(m[nom]);}return m[nom];};
    // Voie de 11 m, écartement intérieur de 0,875 m. Rail à patin, âme et table.
    for(const z of [-.48,.48]){box(P('rail-ame'),0,.086,z,11,.026,.13);box(P('rail-ame'),0,.132,z,11,.068,.035);box(P('rail-tete'),0,.177,z,11,.022,.085);}
    const nt=loin?6:15;for(let i=0;i<nt;i++){const x=-5.15+10.3*i/(nt-1);box(P('traverses'),x,.038,0,.22,.076,1.47,loin?0:(r()-.5)*.032);
      if(!loin)for(const z of [-.48,.48])for(const s of [-1,1])box(P('patine'),x,.084,z+s*.082,.075,.030,.037);}
    for(let i=0;i<3;i++){const x=(i-1)*3.1;benne(P('caisse'),x);box(P('chassis'),x,.58,0,2.52,.12,1.17);
      for(const a of [-.78,.78]){if(!loin)cyl(P('chassis'),x+a,.449,0,[[-.56,.055],[.56,.055]],8);
        for(const z of [-.48,.48]){const prof=loin?[[-.045,.261],[.045,.261]]:z<0?[[-.078,.235],[-.062,.261],[.046,.261],[.054,.289],[.078,.289]]:[[-.078,.289],[-.054,.289],[-.046,.261],[.062,.261],[.078,.235]];
          cyl(P('roues'),x+a,.449,z,prof,loin?8:12);
          if(!loin)cyl(P('chassis'),x+a,.449,z+Math.sign(z)*.085,[[-.035,.10],[.035,.10]],8);}}
      if(!loin){for(const z of [-.79,.79])box(P('rouille'),x,1.585,z,2.46,.065,.06);
        for(const a of [-1.22,1.22])box(P('patine'),x+a,1.585,0,.065,.065,1.52);
        // Nervures trapézoïdales suivant la pente des tôles ; rivets saillants.
        for(const s of [-1,1])for(const a of [-.72,0,.72]){const v=[...ring(x+a,.70,s*.59,.032,.025),...ring(x+a,1.55,s*.795,.037,.025)];
          poly(P('rouille'),v,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);
          for(const y of [.82,1.43]){const zz=s*(.57+(y-.64)*.22/.94+.027);box(P('patine'),x+a,y,zz,.037,.035,.038);}}
        for(const s of [-1,1])for(let j=0;j<7;j++){const px=x+(r()-.5)*1.46,py=.82+.48*r(),w=.008+.025*r(),h=.07+.17*r();
          const pt=(a,b,t)=>[a,b,s*(.57+(b-.64)*.22/.94+t)];const v=[pt(px-w,py,.001),pt(px+w,py+h*.22,.001),pt(px+w*.12,py+h,.001),pt(px-w,py,.004),pt(px+w,py+h*.22,.004),pt(px+w*.12,py+h,.004)];
          poly(P(j%3?'rouille':'patine'),v,[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);}
        for(const a of [-1,1]){box(P('patine'),x+a*1.29,.58,0,.18,.15,.37);box(P('rouille'),x+a*1.12,1.15,0,.065,.48,.12);}}
      // Chargement affleurant : silhouette commune aux LOD, fragments en niveau proche.
      const h=[.59,.43,.53][i],fond=P('minerai-sombre'),debut=fond.tri.length,rm=rng(seed(o.graine)^Math.imul(i+1,0x9e3779b1));roche(fond,x,1.15,0,1.02,.64,h,loin?6:10,rm,!loin,true);
      const dessus=fond.tri.slice(debut);if(!loin)for(let j=0;j<24;j++){const az=r()*TAU,t=Math.sqrt(r())*.84,dx=Math.cos(az)*.99*t,dz=Math.sin(az)*.60*t;
        const y=surface(dessus,x+dx,dz,1.15)-.035;roche(P(j%3?'minerai':'minerai-sombre'),x+dx,y,dz,.09+.10*r(),.07+.08*r(),.075+.10*r(),5,r);}
    }
    for(const x of [-1.55,1.55])box(P('chassis'),x,.57,0,.70,.095,.12);
    // Tas latéraux indépendants : charbon anthracite et scories grises et brunes.
    for(let i=0;i<2;i++){const x=i?2.45:-2.45,z=1.98,rx=i?1.18:1.28,rz=.91,h=i?.62:.87;
      const base=i?'scories':'charbon',eclat=i?'scories-claires':'charbon-eclat';
      const fond=P(base),debut=fond.tri.length,rm=rng(seed(o.graine)^Math.imul(i+4,0x9e3779b1));roche(fond,x,0,z,rx,rz,h,loin?9:12,rm,!loin,true);
      const dessus=fond.tri.slice(debut);if(!loin)for(let j=0;j<48;j++){const a=r()*TAU,t=Math.sqrt(r())*.99,dx=rx*Math.cos(a)*t,dz=rz*Math.sin(a)*t;
        const y=Math.max(0,surface(dessus,x+dx,z+dz,0)-.025),s=.11+.16*r();roche(P(j%4?base:eclat),x+dx,y,z+dz,s,s*(.63+.36*r()),s*(.36+.44*r()),5,r);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
