(function(B){'use strict';B.poste=B.poste||{};
  // Jante nue, axe z, centre à 180 mm du sol. Face extérieure vers +z.
  const N='jante-sombre-b', T=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle de sommet, avec rupture aux vrais plis de fonderie.
  function mesh(piece,p,f,pli=.38){
    const adj=p.map(()=>[]), ns=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    f.forEach((face,i)=>face.forEach((v,j)=>{
      const a=sub(p[face[(j+1)%3]],p[v]),b=sub(p[face[(j+2)%3]],p[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((face,i)=>{
      const n=ns[i], normals=face.map(v=>{
        const s=[0,0,0];for(const [j,w] of adj[v])if(dot(n,ns[j])>pli)for(let k=0;k<3;k++)s[k]+=w*ns[j][k];
        const u=unit(s);return dot(n,u)>.08?u:n.slice();
      });
      piece.tri.push([...face.map(v=>p[v]),...normals]);
    });
  }
  // Profil fermé CCW dans (rayon, z). Le dernier point revient au premier :
  // véritable tonneau ouvert, pas de disque fictif au fond des ajours.
  function ring(piece,profile,n,cx=0,cy=.18,phase=0,shape,penche){
    const p=[],f=[],m=profile.length;
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const a=(shape?T*Math.floor(i/2)/6+(i%2?.075:-.075):T*i/n)+phase,r=profile[k][0];
      const z=profile[k][1],d=penche?z-.080:0;
      p.push([cx+r*Math.cos(a)+d*(penche?penche[0]:0),cy+r*Math.sin(a)+d*(penche?penche[1]:0),z]);
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,d=((k+1)%m)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    mesh(piece,p,f);
  }
  // Chaque branche est un volume forgé, à section octogonale chanfreinée.
  // Le déport se lit dans la courbe axiale, les fenêtres restent traversantes.
  function spoke(piece,sections,angle,far){
    const p=[],f=[],q=far?4:8;
    const outline=far?[[1,-1],[1,1],[-1,1],[-1,-1]]:[[1,-.60],[1,.60],[.65,1],[-.65,1],[-1,.60],[-1,-.60],[-.65,-1],[.65,-1]];
    for(const [r,a,z,w,h] of sections){
      const ca=Math.cos(angle+a),sa=Math.sin(angle+a);
      for(const [u,v] of outline)p.push([r*ca-u*w*sa,.18+r*sa+u*w*ca,z+v*h]);
    }
    for(let k=0;k<sections.length-1;k++)for(let i=0;i<q;i++){
      const a=k*q+i,b=k*q+(i+1)%q,c=b+q,d=a+q;f.push([a,b,c],[a,c,d]);
    }
    const end=(sections.length-1)*q;
    for(let i=1;i<q-1;i++)f.push([0,i+1,i],[end,end+i,end+i+1]);
    mesh(piece,p,f,.64);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},far=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+N+'-'+nom,mat,couleur,groupe:N,tri:[]};pieces.push(p);return p;};
    const n=far?20:48;
    const barrel=piece('tonneau',1.125,[.043,.047,.052]);
    ring(barrel,far?[[.168,-.118],[.180,-.110],[.180,.110],[.168,.118],[.150,.063],[.150,-.104]]:
      [[.171,-.120],[.177,-.117],[.180,-.110],[.180,-.094],[.174,-.087],[.166,-.071],[.163,-.045],[.163,.046],[.168,.069],[.176,.087],[.180,.101],[.180,.111],[.177,.117],[.171,.120],[.165,.118],[.161,.111],[.160,.092],[.154,.073],[.150,.049],[.150,-.071],[.154,-.099],[.161,-.115],[.165,-.120]],n);
    const lip=piece('levre-usinee',1.125,[.091,.097,.105]);
    ring(lip,far?[[.168,.114],[.176,.116],[.171,.121]]:[[.168,.114],[.174,.115],[.177,.117],[.176,.120],[.173,.121],[.168,.120],[.166,.118]],n);
    const alloy=piece('branches-forgees',1.125,[.052,.057,.063]);
    const phase=(r()-.5)*.11;
    for(let i=0;i<5;i++){
      const a=phase+i*T/5+(r()-.5)*.016;
      for(const s of [-1,1]){
        const jitter=(r()-.5),w=.0096*(1+.13*jitter),shift=(r()-.5)*.018;
        const sections=far?[[.046,s*.16+shift,.007,w*.85,.010],[.164,s*.185+shift,.067,w,.008]]:
          [[.043,s*.17+shift,.001,w*.91,.012],[.060,s*.20+shift,.013,w,.012],[.091,s*.166+shift,.034,w*.76,.008],[.126,s*.181+shift,.057,w*.78,.007],[.167,s*.20+shift,.080,w*1.12,.011]];
        spoke(alloy,sections,a,far);
      }
    }
    const hub=piece('moyeu',1.125,[.054,.058,.063]);
    ring(hub,far?[[.038,-.045],[.055,-.017],[.055,.019],[.019,.026],[.019,-.045]]:
      [[.031,-.055],[.040,-.051],[.047,-.034],[.053,-.017],[.057,-.007],[.057,.011],[.055,.016],[.053,.019],[.049,.026],[.020,.026],[.018,.022],[.018,-.052]],far?8:24);
    const gold=piece('ecrou-dore',1.125,[.25,.148,.037]);
    // Douze sommets : deux par angle de l'écrou, congés et six pans lisibles.
    ring(gold,far?[[.030,.023],[.030,.042],[.025,.046],[.013,.046],[.013,.023]]:
      [[.022,.023],[.027,.023],[.031,.028],[.031,.039],[.028,.044],[.025,.046],[.016,.046],[.013,.043],[.013,.025]],12,0,.18,phase,true);
    const axle=piece('axe',7,[.027,.026,.024]);
    ring(axle,far?[[.014,.020],[.014,.040],[.004,.040],[.004,.020]]:[[.012,.020],[.014,.024],[.014,.040],[.010,.041],[.004,.039],[.004,.020]],far?6:12);
    // Valve décentrée dans le creux, métal et embase noire, sans inscription.
    const va=phase+.59+r()*.13,cx=.154*Math.cos(va),cy=.18+.154*Math.sin(va);
    const rubber=piece('joint-valve',7.25,[.030,.031,.034]);
    ring(rubber,far?[[.006,.074],[.006,.082],[.002,.082],[.002,.074]]:[[.004,.074],[.007,.077],[.006,.082],[.003,.083],[.002,.074]],far?4:12,cx,cy);
    const valve=piece('valve',1.125,[.18,.17,.15]);
    ring(valve,far?[[.0035,.080],[.0045,.107],[.001,.107],[.001,.080]]:[[.002,.080],[.0035,.082],[.0035,.096],[.0045,.098],[.0045,.107],[.002,.108],[.001,.080]],far?4:12,cx,cy,va,false,[-.28*Math.cos(va),-.28*Math.sin(va)]);
    return pieces;
  }
  B.poste[N]={placement:{recul:[0,0],pas:.40,souplesse:0,rayon:.18,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
