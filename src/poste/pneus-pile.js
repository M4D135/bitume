(function(B){'use strict';B.poste=B.poste||{};
  // Paddock : pneus slicks, pile protégée et chariot à couvertures chauffantes.
  // Dimensions réelles en mètres, couleurs linéaires, aucune texture externe.
  const TAU=2*Math.PI;
  const palette={
    gomme:[7.25,[.025,.024,.022]], gommeUsee:[7.25,[.043,.040,.035]],
    flanc:[7.25,[.031,.030,.028]], bache:[29.125,[.105,.132,.087]],
    ourlet:[29.125,[.065,.083,.051]], chauffe:[29.125,[.025,.048,.071]],
    couture:[29.125,[.054,.077,.098]], sangle:[29.125,[.145,.106,.064]],
    peinture:[17,[.265,.058,.032]], metal:[1.125,[.31,.32,.30]],
    plateau:[7.375,[.088,.089,.083]], cable:[7.25,[.017,.017,.016]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 120;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // L'orientation des faces est explicite (y compris les cavités des pneus).
  // Moyenne angulaire et rupture de normale seulement aux arêtes très vives.
  function mesh(p,pts,faces,flat=false){
    const acc=pts.map(()=>[0,0,0]), normals=[];
    for(const f of faces){
      const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],n=unit(cross(sub(b,a),sub(c,a)));normals.push(n);
      if(!flat)for(let k=0;k<3;k++){
        const i=f[k],u=sub(pts[f[(k+1)%3]],pts[i]),v=sub(pts[f[(k+2)%3]],pts[i]);
        acc[i]=add(acc[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=acc.map(a=>Math.hypot(...a)>1e-12?unit(a):[0,1,0]);
    faces.forEach((f,i)=>{const n=normals[i];p.tri.push([...f.map(k=>pts[k]),...f.map(k=>!flat&&dot(n,smooth[k])>1e-7?smooth[k]:n)]);});
  }
  // Profil annulaire fermé, ou volume plein avec deux disques de fermeture.
  // Les anneaux sont dans l'ordre intérieur bas, extérieur bas, haut, intérieur haut.
  function lathe(p,c,profile,n,phase=0,mod=null,solid=false,turn=null){
    const pts=[],f=[],m=profile.length, tr=turn||((v)=>v);
    for(let k=0;k<m;k++)for(let j=0;j<n;j++){
      const a=phase+j*TAU/n,[r,y]=mod?mod(profile[k],a,k):profile[k];
      pts.push(add(c,tr([r*Math.cos(a),y,r*Math.sin(a)])));
    }
    for(let k=0;k<(solid?m-1:m);k++)for(let j=0;j<n;j++){
      const i=k*n+j,d=k*n+(j+1)%n,b=((k+1)%m)*n+j,e=((k+1)%m)*n+(j+1)%n;
      f.push([i,b,e],[i,e,d]);
    }
    if(solid){
      const a=pts.length,b=a+1;pts.push(add(c,tr([0,profile[0][1],0])),add(c,tr([0,profile[m-1][1],0])));
      for(let j=0;j<n;j++){const k=(j+1)%n;f.push([a,j,k],[b,(m-1)*n+k,(m-1)*n+j]);}
    }
    mesh(p,pts,f);
  }
  function box(p,c,s,angle=0){
    const pts=[],ca=Math.cos(angle),sa=Math.sin(angle);
    for(const [x,y,z] of [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]]){
      const a=x*s[0]/2,b=z*s[2]/2;pts.push(add(c,[ca*a-sa*b,y*s[1]/2,sa*a+ca*b]));
    }
    const f=[];for(const [a,b,c,d] of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])f.push([a,b,c],[a,c,d]);
    mesh(p,pts,f,true);
  }
  function tube(p,path,r,n){
    const pts=[],f=[],m=path.length;
    for(let k=0;k<m;k++){
      const w=unit(sub(path[Math.min(k+1,m-1)],path[Math.max(k-1,0)]));
      const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[1,0,0])),v=cross(w,u);
      for(let j=0;j<n;j++){const a=j*TAU/n;pts.push(add(path[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}
    }
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,d=k*n+(j+1)%n,b=a+n,c=d+n;f.push([a,d,c],[a,c,b]);
    }
    const a=pts.length,b=a+1;pts.push(path[0].slice(),path[m-1].slice());
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([a,k,j],[b,(m-1)*n+j,(m-1)*n+k]);}
    mesh(p,pts,f);
  }
  const placement=Object.freeze({recul:Object.freeze([3.5,8]),pas:5.5,souplesse:0,rayon:1.75,raccord:0});
  B.poste['pneus-pile']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,random=rng(seed(o.graine));
    const pieces=[],par=Object.create(null);
    const piece=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];pieces.push(par[nom]={nom:'poste-pneus-pile-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'pneus-pile'});}return par[nom];};
    function pneu(c,R,H,i){
      const n=loin?(i===3?6:8):20,ph=0,pr=loin?[[.58,0],[1,0],[1,1],[.58,1]]:
        [[.58,.045],[.69,0],[.88,0],[.96,.07],[1,.19],[1,.79],[.96,.93],[.88,1],[.69,1],[.58,.955],[.565,.82],[.565,.18]];
      const shift=random()*TAU;
      lathe(piece(i%2?'gommeUsee':'gomme'),c,pr.map(([r,y])=>[R*r,H*y]),n,ph,loin?null:([r,y],a)=>[r*(1+.0025*Math.sin(5*a+shift)),y]);
      if(!loin&&i===2){
        // Relief des deux cordons de talon sur le flanc supérieur, sans lettrage.
        for(const rr of [.69,.87])lathe(piece('flanc'),c,[[R*rr-.003,H-.001],[R*rr,H-.004],[R*rr+.003,H-.001],[R*rr,H+.003]],20);
        // Petites reprises de gomme mate incrustées dans le flanc, sans inscriptions.
        for(let j=0;j<8;j++){const a=j*TAU/8+.15*(j%3),r=R*(.75+.025*Math.sin(j*2.7));
          box(piece('gommeUsee'),add(c,[r*Math.cos(a),H+.0004,r*Math.sin(a)]),[.010+.005*(j%3),.0025,.004],a+.3);}
      }
    }
    // Trois slicks décalés de quelques millimètres, non montés sur jante.
    for(let i=0;i<3;i++)pneu([-.98+(random()-.5)*.045,i*.214,-.18+(random()-.5)*.045],.315+.006*random(),.214,i);
    const bx=-.16,bz=.48,phase=random()*TAU;
    pneu([bx,0,bz],.319,.215,3);
    const pr=loin?[[.32,.19],[.365,.25],[.35,.67],[.29,.77]]:[[.32,.19],[.367,.245],[.351,.35],[.342,.49],[.355,.65],[.336,.735],[.26,.775],[.12,.782],[.036,.788]];
    const pli=([r,y],a,k)=>{
      const bas=Math.max(0,1-(y-.19)/.56),amp=loin?.007:(.012+.022*bas);
      const pli=.64*Math.sin(7*a+phase+2*y)+.36*Math.sin(11*a-phase-3*y);
      const drape=(.022*Math.cos(2*a+phase)+.025*Math.sin(5*a-phase))*bas+.006*Math.sin(9*a+2*y);
      return [r+amp*pli*(r/.37),y+Math.min(1,r/.32)*drape];
    };
    lathe(piece('bache'),[bx,0,bz],pr,loin?8:32,0,pli,true);
    if(!loin){
      // Ourlet roulé qui suit la draperie irrégulière.
      for(const [r,y] of [[.367,.245]])lathe(piece('ourlet'),[bx,0,bz],[[r-.005,y-.006],[r+.006,y-.004],[r+.007,y+.005],[r-.004,y+.006]],32,0,pli);
    }
    // Chariot à plateau antidérapant, quatre petites roulettes et poignée cintrée.
    const cx=.76,cz=-.15;
    box(piece('plateau'),[cx,.202,cz],[.82,.044,.76]);
    if(!loin){
      for(const z of [-.35,.35])box(piece('peinture'),[cx,.163,cz+z],[.82,.05,.04]);
      for(const x of [-.37,.37])box(piece('peinture'),[cx+x,.163,cz],[.04,.05,.66]);
    }
    if(loin)for(const x of [-.30,.30])box(piece('peinture'),[cx+x,.162,cz],[.05,.047,.62]);
    for(const x of [-.30,.30])for(const z of [-.28,.28]){
      const c=[cx+x,.077,cz+z],turn=([a,b,d])=>[a,-d,b];
      lathe(piece('gomme'),add(c,[0,0,-.024]),loin?[[.077,0],[.077,.048]]:[[.045,0],[.077,.003],[.077,.045],[.045,.048]],loin?6:12,loin?Math.PI/2:0,null,loin,turn);
      if(!loin){lathe(piece('metal'),add(c,[0,0,-.027]),[[.046,0],[.046,.054]],12,0,null,true,turn);box(piece('metal'),[c[0],.14,c[2]],[.05,.055,.063]);}
    }
    const hx=cx+.38;
    tube(piece('peinture'),loin?[[hx,.18,cz-.31],[hx+.015,.87,cz-.31],[hx+.015,.87,cz+.31],[hx,.18,cz+.31]]:[[hx,.18,cz-.31],[hx+.035,.72,cz-.31],[hx+.022,.82,cz-.31],[hx+.015,.86,cz-.27],[hx+.015,.86,cz+.27],[hx+.022,.82,cz+.31],[hx+.035,.72,cz+.31],[hx,.18,cz+.31]],.019,loin?3:8);
    // Deux chauffe-pneus textiles ajustés, cavités ouvertes et coutures bombées.
    for(let i=0;i<2;i++){
      const c=[cx+(random()-.5)*.015,.224+i*.225,cz+(random()-.5)*.015],r=.326,h=.225;
      const prof=loin?[[.18,0],[r,0],[r,h],[.18,h]]:
        [[.18,.012],[.22,0],[.29,0],[r,.035],[r,h-.035],[.29,h],[.22,h],[.18,h-.012],[.175,h-.034],[.175,.034]];
      const phase=random()*TAU,gonfle=([r,y],a)=>[r+.005*Math.sin(10*a+phase)*(r/.326),y];
      lathe(piece('chauffe'),c,prof,loin?8:20,0,loin?null:gonfle);
      if(!loin){
        for(const y of [.033,h-.033])lathe(piece('couture'),c,[[r-.003,y-.004],[r+.004,y-.003],[r+.004,y+.003],[r-.003,y+.004]],20,0,gonfle);
        // Patte textile de fermeture et boucle métallique, sans motif lisible.
        box(piece('sangle'),add(c,[.329,h*.52,0]),[.022,.094,.084]);
        box(piece('metal'),add(c,[.345,h*.52,.016]),[.013,.044,.043]);
      }
    }
    if(!loin){
      const x=cx-.33,z=cz+.18;
      tube(piece('cable'),[[x,.56,z],[x-.06,.48,z+.08],[x-.08,.31,z+.19],[x-.025,.25,z+.22],[x+.09,.26,z+.18],[x+.11,.30,z+.09],[x+.035,.32,z+.02]],.006,6);
      box(piece('plateau'),[x+.035,.32,z+.02],[.037,.028,.026]);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
