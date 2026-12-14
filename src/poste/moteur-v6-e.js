(function(B){'use strict';B.poste=B.poste||{};
  const NOM='moteur-v6-e', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={carter:[1.125,[.29,.275,.25]],culasses:[1.125,[.43,.41,.37]],
    caches:[7,[.044,.047,.049]],vis:[1.25,[.48,.46,.41]],admission:[1.25,[.61,.59,.53]],
    joints:[7.25,[.043,.038,.034]],turbos:[1.125,[.32,.30,.27]],
    chaud:[1.125,[.19,.115,.071]],echappement:[1.125,[.37,.28,.19]],
    durites:[7.25,[.039,.044,.049]],faisceau:[7.375,[.018,.021,.024]],
    raccords:[1.125,[.48,.34,.15]],interieur:[7,[.021,.019,.016]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Anneaux dans un repère direct u x v = axe. Profil fermé pour les vrais conduits creux.
  function loft(p,rings,closed=false){
    const n=rings[0].length,k=rings.length,ns=rings.map(r=>r.map(()=>[0,0,0])),faces=[];
    const face=(a,b,c)=>{const pts=[a,b,c].map(([i,j])=>rings[i][j]);
      const normal=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
      for(const [i,j] of [a,b,c])ns[i][j]=add(ns[i][j],normal);faces.push([a,b,c,normal]);};
    for(let i=0;i<(closed?k:k-1);i++)for(let j=0;j<n;j++){
      const a=[i,j],b=[i,(j+1)%n],c=[(i+1)%k,(j+1)%n],d=[(i+1)%k,j];face(a,b,c);face(a,c,d);}
    for(const f of faces){const normal=f[3],ids=f.slice(0,3),norms=ids.map(([i,j])=>{
      const v=unit(ns[i][j]);return dot(v,normal)>1e-5?v:normal;});
      p.tri.push([...ids.map(([i,j])=>rings[i][j]),...norms]);}
    if(!closed)for(const end of [0,k-1])for(let j=1;j<n-1;j++){
      const r=rings[end],a=r[0],b=r[end?j:j+1],c=r[end?j+1:j];
      const normal=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,normal,normal,normal]);}
  }
  function sweep(p,path,radii,n){let u;
    const rings=path.map((c,i)=>{const w=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      const hint=Math.abs(w[0])<.8?[1,0,0]:[0,0,1];
      const q=u?sub(u,mul(w,dot(u,w))):cross(hint,w);u=Math.hypot(...q)>1e-7?unit(q):unit(cross(hint,w));
      const v=cross(w,u),r=typeof radii==='number'?radii:radii[i];
      return Array.from({length:n},(_,j)=>add(c,add(mul(u,r*Math.cos(T*j/n)),mul(v,r*Math.sin(T*j/n)))));});
    loft(p,rings);
  }
  function revol(p,c,axis,profile,n,closed){const w=unit(axis),u=unit(cross(Math.abs(w[0])<.8?[1,0,0]:[0,0,1],w)),v=cross(w,u);
    loft(p,profile.map(([h,r])=>Array.from({length:n},(_,i)=>add(add(c,mul(w,h)),add(mul(u,r*Math.cos(i*T/n)),mul(v,r*Math.sin(i*T/n)))))),closed);}
  // Carter et couvre-culasses à plans usinés, petits chanfreins géométriques.
  function box(p,x0,x1,y,z,h,w,a,detail){const u=[0,Math.cos(a),Math.sin(a)],v=[0,-Math.sin(a),Math.cos(a)],b=Math.min(.006,h*.14,w*.14,(x1-x0)*.20);
    const section=(x,H,W,bevel)=>{const q=bevel?[[H-bevel,W],[ -H+bevel,W],[-H,W-bevel],[-H,-W+bevel],[-H+bevel,-W],[H-bevel,-W],[H,-W+bevel],[H,W-bevel]]:[[H,W],[-H,W],[-H,-W],[H,-W]];
      return q.map(([i,j])=>add([x,y,z],add(mul(u,i),mul(v,j))));};
    const H=h/2,W=w/2;
    loft(p,detail?[section(x0,H-b,W-b,b*.35),section(x0+b,H,W,b),section(x1-b,H,W,b),section(x1,H-b,W-b,b*.35)]:[section(x0,H,W,0),section(x1,H,W,0)]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.48,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),d=!loin;
    const pieces=[],by={};const p=name=>{if(!by[name]){const [mat,couleur]=palette[name];by[name]={nom:'poste-'+NOM+'-'+name,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[name]);}return by[name];};
    const bx=(name,x0,x1,y,z,h,w,a=0,detail=d)=>box(p(name),x0,x1,y,z,h,w,a,detail);
    const tube=(name,path,r,n=loin?4:8)=>sweep(p(name),path,r,n);
    const rv=(name,c,axis,profile,n=loin?6:12,closed=false)=>revol(p(name),c,axis,profile,n,closed);
    bx('carter',-.31,.31,.05,0,.10,.235,0,false);
    bx('carter',-.325,.325,.154,0,.145,.29);
    bx('carter',-.375,-.325,.145,0,.23,.27);
    bx('carter',.325,.35,.155,0,.20,.25);
    if(d){for(let i=0;i<5;i++){const x=-.22+i*.11;bx('carter',x-.009,x+.009,.071,0,.118,.254,0,false);}}
    for(const s of [-1,1]){
      const a=s*.49,axis=[0,.89,s*.456];
      bx('culasses',-.289,.289,.273,s*.125,.15,.185,a);
      bx('caches',-.272,.272,.35,s*.167,.063,.15,a);
      if(d){for(let i=0;i<3;i++){const x=-.185+i*.185;bx('culasses',x-.006,x+.006,.265,s*.176,.138,.105,a,false);}
        bx('joints',-.279,.279,.317,s*.15,.012,.17,a,false);
        for(const z of [-.043,0,.043])bx('caches',-.246,.246,.385-z*Math.sin(a),s*.184+z*Math.cos(a),.013,.014,a,false);
        for(let i=0;i<6;i++){
          const x=-.24+i*.096;rv('vis',[x,.344,s*.229],axis,[[0,.007],[.008,.007]],6);
        }}
      for(let i=0;i<3;i++){
        const x=-.185+i*.185,c=[x,.347,s*.074];
        const ax=[0,1,-s*.10];
        rv('admission',c,ax,loin?[[0,.020],[.098,.041],[.098,.033],[0,.015]]:[[0,.023],[.055,.024],[.10,.041],[.105,.041],[.105,.034],[.09,.028],[.015,.017]],loin?6:10,true);
        if(d){rv('interieur',add(c,[0,.018,0]),ax,[[0,.016],[.006,.016]],8);rv('raccords',c,ax,[[-.008,.029],[.004,.029]],8);}
      }
      const tc=[-.205,.235,s*.285],ax=[1,0,0];
      rv('turbos',tc,ax,loin?[[-.045,.059],[.042,.059],[.042,.03],[-.045,.03]]:[[-.038,.052],[-.022,.074],[.012,.077],[.036,.060],[.054,.043],[.054,.034],[.005,.034],[-.038,.028]],loin?6:12,true);
      if(d){rv('interieur',add(tc,[-.021,0,0]),ax,[[0,.031],[.007,.031]],10);
        const snail=[],rad=[];for(let i=0;i<9;i++){const t=i*4.8/8;const R=.055+.012*i/8;snail.push([tc[0]-.067,tc[1]+Math.cos(t)*R,tc[2]+s*Math.sin(t)*R]);rad.push(.016+.010*i/8);}tube('chaud',snail,rad,8);
        rv('vis',[tc[0]+.048,tc[1],tc[2]],ax,[[0,.052],[.005,.052],[.005,.042],[0,.042]],12,true);
        for(let i=0;i<3;i++){const x=-.19+i*.185;tube('echappement',[[x,.255,s*.211],[x,.211,s*.255],[x-.029,.175,s*.269]],.019,7);}
        tube('echappement',[[-.272,.186,s*.281],[-.22,.175,s*.269],[.01,.175,s*.269],[.18,.175,s*.269]],.023,8);
        tube('turbos',[[tc[0]-.008,tc[1]+.049,tc[2]+s*.03],[tc[0]+.03,tc[1]+.078,tc[2]+s*.02],[tc[0]+.077,tc[1]+.089,tc[2]-s*.013]],.022,6);
        tube('echappement',[[-.277,.2,s*.284],[-.319,.177,s*.286],[-.35,.18,s*.265]],.024,9);
      }else tube('chaud',[[-.23,.20,s*.23],[-.28,.165,s*.28],[-.35,.18,s*.27]],.033,4);
      const dz=((g>>> (s>0?8:0))&255)/255*.012;
      tube('durites',[[.279,.23,s*.145],[.302,.18,s*(.22+dz)],[.245,.121,s*.257],[-.135,.121,s*.263]],.016,loin?4:8);
      if(loin)tube('faisceau',[[.23,.399,s*.17],[-.02,.413,s*.147],[-.25,.399,s*.17]],.008,4);
      if(d){tube('durites',[[.21,.36,s*.18],[.267,.32,s*.22],[.259,.26,s*.24],[.14,.20,s*.25]],.011,7);
        tube('faisceau',[[.27,.39,s*.145],[.19,.41,s*.15],[-.02,.413,s*.147],[-.26,.40,s*.15],[-.29,.31,s*.18]],.008,6);
        for(let i=0;i<3;i++){let x=-.18+i*.18;tube('faisceau',[[x,.407,s*.15],[x+.017,.394,s*.18],[x+.008,.37,s*.19]],.0045,5);}
        for(let i=0;i<3;i++){let x=.215-i*.18;rv('vis',[x,.106,s*.151],[0,0,s],[[0,.008],[.006,.008]],6);}
      }
    }
    rv('carter',[.35,.105,0],[1,0,0],[[0,.052],[.01,.058],[.025,.052]],loin?6:12);
    if(d){for(const z of [-.09,.09])for(const y of [.09,.225])rv('vis',[.35,y,z],[1,0,0],[[0,.006],[.006,.006]],6);
      rv('joints',[.352,.105,0],[1,0,0],[[0,.059],[.016,.059]],12);rv('vis',[.368,.105,0],[1,0,0],[[0,.018],[.006,.018]],8);
      tube('faisceau',[[.27,.25,-.11],[.31,.31,-.06],[.30,.31,.06],[.27,.25,.11]],.009,6);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
