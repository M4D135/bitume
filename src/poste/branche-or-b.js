(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-or-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const seed=g=>{if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 354;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;};
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les peaux supérieure et inférieure du limbe ont une arête commune mais
  // des normales propres : une feuille mince ne doit pas être éclairée comme un ballon.
  function mesh(p,pts,faces,groups){
    const sums=new Map(), normals=[];
    faces.forEach((f,i)=>{const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],n=unit(cross(sub(b,a),sub(c,a)));normals.push(n);
      f.forEach((j,k)=>{const u=sub(pts[f[(k+1)%3]],pts[j]),v=sub(pts[f[(k+2)%3]],pts[j]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),key=j+':'+(groups?groups[i]:0);
        sums.set(key,add(sums.get(key)||[0,0,0],mul(n,w)));});});
    faces.forEach((f,i)=>{const n=normals[i];p.tri.push([...f.map(j=>pts[j]),...f.map(j=>{
      const a=sums.get(j+':'+(groups?groups[i]:0)),s=Math.hypot(...a);if(s<1e-12)return n;
      const v=mul(a,1/s);return dot(v,n)>.08?v:n;})]);});
  }
  // Tube courbe fermé, repères transportés et section irrégulière ; pas de
  // sphères sur les jonctions. Les bourrelets aux fourches font partie du bois.
  function tube(p,centres,rayons,n,r){
    const pts=[],faces=[],g=[],phase=r()*TAU;
    let u;const fac=Array.from({length:n},()=>.88+.24*r());
    for(let k=0;k<centres.length;k++){
      const w=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      u=u?unit(sub(u,mul(w,dot(u,w)))):unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));
      const v=cross(w,u);
      for(let j=0;j<n;j++){const a=phase+j*TAU/n+.12*Math.sin(k*1.7+j*.8),rr=rayons[k]*fac[j];
        pts.push(add(centres[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}
      if(k)for(let j=0;j<n;j++){const a=(k-1)*n+j,b=(k-1)*n+(j+1)%n,c=k*n+(j+1)%n,d=k*n+j;faces.push([a,b,c],[a,c,d]);g.push(0,0);}
    }
    const end=(centres.length-1)*n;
    for(let j=1;j<n-1;j++){faces.push([0,j+1,j],[end,end+j,end+j+1]);g.push(1,2);}
    mesh(p,pts,faces,g);
  }
  // Pétiole conique, une extrémité fine dans la nervure centrale.
  function petiole(p,a,b,ray,r){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u),pts=[b],phi=r()*TAU;
    for(let j=0;j<3;j++){const t=phi+j*TAU/3;pts.push(add(a,add(mul(u,ray*Math.cos(t)),mul(v,ray*Math.sin(t)))));}
    mesh(p,pts,[[1,3,2],[1,2,0],[2,3,0],[3,1,0]],[1,0,0,0]);
  }
  // Cinq pointes palmées, sinus profondément entaillés, petites dents sur
  // les bords. Chaque limbe est dissymétrique, bombé et recourbé en bout.
  const contour=[ [0,0],[-.36,.09],[-.53,.20],[-.72,.30],[-.34,.36],[-.57,.53],[-.81,.68],[-.48,.65],[-.24,.55],[-.25,.79],[0,1],
    [.22,.80],[.24,.56],[.46,.65],[.78,.70],[.58,.51],[.35,.36],[.70,.31],[.51,.19],[.32,.08] ];
  const simple=[[0,0],[-.69,.30],[-.34,.36],[-.78,.66],[-.24,.55],[0,1],[.24,.55],[.76,.68],[.34,.36],[.68,.30]];
  function feuille(p,base,droop,largeur,longueur,r,loin){
    const w=unit(droop),u0=unit(cross(w,Math.abs(w[1])<.96?[0,1,0]:[1,0,0])),v0=cross(u0,w);
    const roll=(r()-.5)*2.0,u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(u,w);
    const asym=(r()-.5)*.24,curv=.11+.22*r(),vrille=(r()-.5)*.31;
    function pos(x,y){return add(base,add(mul(u,x*largeur),add(mul(w,y*longueur),mul(v,longueur*(-curv*y*y+.16*Math.abs(x)*y+vrille*x*y)))));}
    const shape=loin?simple:contour,pts=shape.map(([x,y],j)=>pos(x*(1+asym*Math.sign(x))*(.9+.2*r()),j===0?0:y*(.94+.12*r())));
    const centre=pos(asym*.13,.43),th=.0011+.001*r(),haut=pts.length,bas=haut+1;
    pts.push(add(centre,mul(v,th)),add(centre,mul(v,-th)));
    const faces=[],g=[];
    // Le contour est horaire dans (u,w), donc la face supérieure est inversée.
    for(let j=0;j<shape.length;j++){const k=(j+1)%shape.length;faces.push([haut,k,j],[bas,j,k]);g.push(1,2);}
    mesh(p,pts,faces,g);
  }
  const palettes={automne:[[.15,.096,.016],[.62,.36,.06],[.36,.184,.023],[.022,.031,.007],[.23,.088,.012]],
    printemps:[[.09,.19,.025],[.21,.34,.058],[.15,.25,.033],[.04,.085,.014],[.31,.24,.051]],
    ete:[[.031,.066,.014],[.12,.21,.031],[.066,.13,.021],[.022,.031,.007],[.13,.14,.026]],
    hiver:[[.08,.039,.014],[.23,.12,.038],[.14,.067,.022],[.07,.052,.025],[.18,.081,.017]]};
  // Origines des fourches, déport latéral et chute : des trouées franches
  // séparent les groupes, pas de couronne régulière ni de répétition radiale.
  const axes=[ [1,.24,-.26,7],[2,.35,.33,5],[2,-.29,-.28,8],[3,.19,.39,4],
    [4,-.38,-.27,8],[5,.23,.22,7],[5,-.13,.19,4],[6,-.32,-.33,8],[7,-.16,.14,5] ];
  B.poste[NOM]={placement:{recul:[2.5,8],pas:7.5,souplesse:.52,rayon:1.55,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,s=seed(o.graine),r=rng(s);
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne',hiver=saison==='hiver';
    const pieces=[],par=Object.create(null);
    function piece(n,mat,couleur){if(!par[n]){par[n]={nom:'poste-'+NOM+'-'+n,mat,couleur:couleur.slice(),groupe:NOM,tri:[]};pieces.push(par[n]);}return par[n];}
    const bois=piece('charpente',26,[.050,.036,.026]),rameaux=piece('rameaux',26,[.036,.025,.016]);
    const p0=[[1.27,.18,.04],[.94,.37,.025],[.58,.52,-.04],[.23,.59,.03],[-.16,.65,.08],[-.53,.63,-.03],[-.88,.53,.04],[-1.20,.43,.12]];
    const centres=p0.map((p,i)=>add(p,i?[.036*(r()-.5),.09*(r()-.5),.11*(r()-.5)]:[0,0,0]));
    const rs=[.046,.043,.036,.030,.023,.017,.010,.0032];
    if(loin)tube(bois,[centres[0],centres[2],centres[4],centres[6],centres[7]],[rs[0],rs[2],rs[4],rs[6],rs[7]],4,r);
    else {
      const courbe=[],rayons=[];
      for(let i=0;i<centres.length-1;i++){
        const a=centres[Math.max(0,i-1)],b=centres[i],c=centres[i+1],d=centres[Math.min(7,i+2)];
        courbe.push(b,add(mix(b,c,.5),mul(sub(add(b,c),add(a,d)),.0625)));rayons.push(rs[i],(rs[i]+rs[i+1])*.5*(i===1?1.12:1));
      }
      courbe.push(centres[7]);rayons.push(rs[7]);tube(bois,courbe,rayons,6,r);
    }
    const pet=loin?null:piece('petioles',26,[.105,.056,.019]);
    axes.forEach(([idx,dx,dz,nb],i)=>{
      const q=rng(s^Math.imul(i+1,0x9e3779b1));
      const a=loin&&idx<7&&idx%2?mix(centres[idx-1],centres[idx+1],.5):centres[idx];
      const b=add(a,[dx*.38,.015+.055*q(),dz*.38]);
      const c=add(a,[dx*(.76+.18*q()),-.035-.055*q(),dz*(.79+.14*q())]);
      const d=add(c,[dx*.25-.025,-.065-.05*q(),dz*.20+.035*(q()-.5)]);
      const radius=.006+.010*(1-idx/9);
      const courbe=t=>add(mix(mix(a,b,t),mix(b,c,t),t),mul(sub(mix(mix(b,c,t),mix(c,d,t),t),mix(mix(a,b,t),mix(b,c,t),t)),t));
      const path=loin?(i===2||i===7?[a,courbe(.5),d]:[a,d]):[a,courbe(.25),courbe(.5),courbe(.75),d];
      tube(rameaux,path,loin?(path.length===3?[radius,.005,.0014]:[radius,.0014]):[radius,radius*.73,.006,.0038,.0014],loin?3:4,q);
      for(let j=0;j<nb;j++){
        const f=rng(s^Math.imul(i+13,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
        const t=.24+.72*(j+.12+.70*f())/nb,segment=t*(path.length-1),k0=Math.min(path.length-2,Math.floor(segment));
        const start=mix(path[k0],path[k0+1],segment-k0);
        const az=f()*TAU,side=.72+.28*f(),dx1=Math.cos(az)*side,dz1=Math.sin(az)*side;
        const base=add(start,[dx1*(.04+.065*f()),-.025-.045*f(),dz1*(.045+.085*f())]);
        const dir=[dx1*(.38+.59*f())-.12,-.29-.50*f(),dz1*(.42+.60*f())];
        const l=.108+.066*f(),w=l*(.57+.15*f()),tint=f();
        if(hiver&&(i*7+j)%9!==0)continue;
        if(loin&&(j%3!==i%3||(i===3&&j===0)))continue;
        const k=tint<.22?0:tint<.53?1:tint<.78?2:tint<.85?3:4;
        if(pet)petiole(pet,start,base,.0017+.0008*f(),f);
        feuille(piece('limbe-'+k,27,palettes[saison][k]),loin?start:base,dir,w,l,f,loin);
      }
    });
    if(!loin){
      const q=rng(s^0x7d58190d),a=centres[5];
      if(saison==='ete'||saison==='automne'){
        const fruit=piece('samares',27,saison==='ete'?[.16,.25,.043]:[.30,.16,.031]);
        const rac=add(a,[-.01,-.023,.018]);petiole(pet,a,rac,.0019,q);
        for(const sig of [-1,1]){
          const pointe=add(rac,[sig*(.027+.009*q()),-.045,.021*sig]);
          const m=mix(rac,pointe,.56),u=unit(cross(sub(pointe,rac),[0,0,1]));
          const pts=[rac,add(m,mul(u,.009)),pointe,add(m,mul(u,-.006)),add(m,[0,0,.002]),add(m,[0,0,-.002])];
          const fs=[];for(let j=0;j<4;j++)fs.push([4,j,(j+1)%4],[5,(j+1)%4,j]);
          if(dot(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])),[0,0,1])<0)fs.forEach(t=>{[t[1],t[2]]=[t[2],t[1]];});
          mesh(fruit,pts,fs,[1,2,1,2,1,2,1,2]);
        }
      }else{
        const bourgeons=piece(saison==='printemps'?'fleurs-naissantes':'bourgeons',27,saison==='printemps'?[.31,.27,.078]:[.102,.044,.020]);
        for(let i=3;i<7;i++){const a=centres[i],b=add(a,[-.014,-.017-.011*q(),.006+.012*q()]);petiole(bourgeons,a,b,.005+.002*q(),q);}
      }
      // Moignon de brindille cassée, excentré sur un renflement de la charpente.
      tube(bois,[centres[2],add(centres[2],[.008,.044,-.029])],[.009,.004],3,q);
    }
    // Ajuster uniformément à l'encombrement de 2,6 m, sans déformer les normales.
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],pts=new Set();
    for(const p of pieces)for(const t of p.tri)for(let j=0;j<3;j++){const v=t[j];if(pts.has(v))continue;pts.add(v);for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
    const scale=2.6/(max[0]-min[0]),centre=[(max[0]+min[0])/2,min[1],(max[2]+min[2])/2];
    for(const v of pts)for(let k=0;k<3;k++)v[k]=(v[k]-centre[k])*scale;
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
