(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='petit-cadran-c', R=.0275, TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const pos=(x,r,t)=>[x,R+r*Math.cos(t),r*Math.sin(t)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Profil (x, rayon), du fond vers le pilote (-x). Les profils fermés
  // permettent les vraies gorges de sertissage sans surfaces superposées.
  function tour(p,profil,n,ferme=false){
    const m=profil.length, pts=[], ns=[];
    const normale=(a,b)=>unit([b[1]-a[1],a[0]-b[0]]);
    for(let j=0;j<m;j++){
      const [x,r]=profil[j];
      const u=normale(profil[(j+m-1)%m],profil[j]);
      const v=normale(profil[j],profil[(j+1)%m]);
      const q=r===0?[j===0?1:-1,0]:unit([u[0]+v[0],u[1]+v[1]]);
      pts[j]=[];ns[j]=[];
      for(let i=0;i<n;i++){
        const t=i*TAU/n;
        pts[j].push(r===0?[x,R,0]:pos(x,r,t));
        ns[j].push([q[0],q[1]*Math.cos(t),q[1]*Math.sin(t)]);
      }
    }
    const tri=(a,b,c)=>p.tri.push([pts[a[0]][a[1]],pts[b[0]][b[1]],pts[c[0]][c[1]],ns[a[0]][a[1]],ns[b[0]][b[1]],ns[c[0]][c[1]]]);
    for(let j=0;j<m-(ferme?0:1);j++){
      const k=(j+1)%m;
      for(let i=0;i<n;i++){
        const h=(i+1)%n;
        if(profil[j][1]!==0)tri([j,i],[k,h],[j,h]);
        if(profil[k][1]!==0)tri([j,i],[k,i],[k,h]);
      }
    }
  }
  // Solides convexes indépendants : orientation par point intérieur,
  // arêtes nettes aux plis et chanfreins réels autour des surfaces peintes.
  function solide(p,v,f){
    const c=v.reduce((s,a)=>s.map((x,i)=>x+a[i]/v.length),[0,0,0]);
    for(const ids of f){
      let [a,b,d]=ids.map(i=>v[i]);let n=unit(cross(sub(b,a),sub(d,a)));
      if(dot(n,sub(a,c))<0){[b,d]=[d,b];n=n.map(x=>-x);}
      p.tri.push([a,b,d,n,n,n]);
    }
  }
  const local=(x,r,w,t)=>[x,R+r*Math.cos(t)-w*Math.sin(t),r*Math.sin(t)+w*Math.cos(t)];
  function grave(p,t,poly,dos,face,bevel){
    const n=poly.length, c=poly.reduce((s,a)=>[s[0]+a[0]/n,s[1]+a[1]/n],[0,0]);
    const couches=bevel?[[dos,1],[face+bevel,1],[face,.89]]:[[dos,1],[face,1]];
    const v=[],f=[];
    for(const [x,s] of couches)for(const a of poly)v.push(local(x,c[0]+(a[0]-c[0])*s,c[1]+(a[1]-c[1])*s,t));
    for(let j=0;j<couches.length-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    for(let i=1;i<n-1;i++){f.push([0,i,i+1]);const a=(couches.length-1)*n;f.push([a,a+i,a+i+1]);}
    solide(p,v,f);
  }
  function graduation(p,t,a,b,w,loin){
    if(!loin){grave(p,t,[[a,-w],[b,-w*.86],[b,w*.86],[a,w]],.00025,-.00042,.00013);return;}
    const v=[];
    for(const r of [a,b])v.push(local(.00025,r,-w,t),local(.00025,r,w,t),local(-.00042,r,0,t));
    solide(p,v,[[0,1,2],[3,4,5],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:R,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      // Boîtier embouti, cadran en retrait, petite lunette nickelée.
      tour(piece('boitier',7.375,[.022,.021,.019]),loin?[[.018,0],[.018,.0258],[.0018,.0261],[.0018,0]]:[[.018,0],[.018,.0238],[.0175,.0253],[.0163,.0258],[.003,.0261],[.0018,.0258],[.0018,0]],loin?12:40);
      tour(piece('lunette',1.25,[.42,.37,.31]),loin?[[.0022,.0251],[.0018,R],[-.0034,R],[-.0041,.0255]]:[[.0022,.0251],[.0023,.0261],[.0018,.0270],[.0006,R],[-.0018,R],[-.0032,.02725],[-.0041,.02685],[-.00435,.02615],[-.0039,.02560],[-.0027,.0251]],loin?16:48,true);
      tour(piece('fond',7,[.014,.012,.010]),loin?[[.0017,0],[.0017,.0256],[.00013,.0256],[.00013,0]]:[[.0017,0],[.0017,.0256],[.0008,.0256],[.00025,.0253],[.00013,.0245],[.00013,0]],loin?16:48);
      if(!loin)tour(piece('joint',7.25,[.012,.011,.010]),[[.0004,.02485],[.0004,.02545],[-.0028,.02545],[-.0021,.02495]],48,true);
      const majeures=piece('traits-longs',18.125,[.36,.27,.18]), mineures=piece('traits-courts',18.125,[.235,.19,.135]);
      for(let i=0;i<20;i++){
        const grand=i===0||i===5||i===10||i===15||i===19;
        graduation(grand?majeures:mineures,(-135+270*i/19)*Math.PI/180,grand?.0185:.0203,.0233,grand?.00038:.00025,loin);
      }
      let g=seed(o.graine);g=Math.imul(g^(g>>>16),0x7feb352d);g=Math.imul(g^(g>>>15),0x846ca68b);g=(g^(g>>>16))>>>0;
      const angle=(-38+76*g/4294967296)*Math.PI/180;
      grave(piece('aiguille',17,[.64,.075,.006]),angle,[[-.0043,-.00065],[-.0017,-.00095],[.0202,0],[-.0017,.00095],[-.0043,.00065]],-.0013,-.00235,loin?0:.00022);
      tour(piece('moyeu',1.125,[.069,.055,.041]),loin?[[-.0012,0],[-.0012,.00255],[-.00305,.00205],[-.00305,0]]:[[-.0012,0],[-.0012,.00255],[-.00225,.00255],[-.0029,.00230],[-.00312,.00175],[-.00312,0]],loin?8:24);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
