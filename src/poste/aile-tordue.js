(function(B){'use strict';B.poste=B.poste||{};
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 144;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientées par construction ; lissage par nappe, pas à travers les chants.
  function mesh(piece,p,f){const sums=new Map(), normals=[];
    for(const [a,b,c,g] of f){const n=cross(sub(p[b],p[a]),sub(p[c],p[a]));normals.push(unit(n));
      for(const i of [a,b,c]){const k=g+':'+i;sums.set(k,add(sums.get(k)||[0,0,0],n));}}
    f.forEach(([a,b,c,g],j)=>{const n=normals[j], ns=[a,b,c].map(i=>{const s=sums.get(g+':'+i);const l=Math.hypot(...s);const q=l?mul(s,1/l):n;return dot(q,n)>.08?q:n;});piece.tri.push([p[a],p[b],p[c],...ns]);});}
  // Coque fermée : peau supérieure, peau inférieure, chants sur tous les bords.
  function shell(piece,top,bottom,faces){const n=top.length,p=top.concat(bottom),f=[],edges=new Map();
    for(const [a,b,c] of faces){f.push([a,b,c,0],[a+n,c+n,b+n,1]);for(const [i,j] of [[a,b],[b,c],[c,a]]){const k=Math.min(i,j)+':'+Math.max(i,j);if(edges.has(k))edges.delete(k);else edges.set(k,[i,j]);}}
    let g=2;for(const [a,b] of edges.values()){f.push([b,a,a+n,g],[b,a+n,b+n,g]);g++;}mesh(piece,p,f);}
  function shard(piece,a,b,c,d){const p=[a,b,c,d],f=[[0,1,2,0],[0,3,1,1],[0,2,3,2],[1,3,2,3]];
    for(const t of f){const other=6-t[0]-t[1]-t[2];if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[other],p[t[0]]))>0)[t[1],t[2]]=[t[2],t[1]];}mesh(piece,p,f);}
  B.poste['aile-tordue']={placement:{recul:[.4,1.3],pas:2.1,souplesse:0,rayon:.78,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[],piece=(nom,mat,couleur)=>{const p={nom:'poste-aile-tordue-'+nom,tri:[],mat,couleur,groupe:'aile-tordue'};pieces.push(p);return p;};
    const carbone=piece('stratifie',7.125,[.028,.031,.034]);
    const peinture=piece('laque-ivoire',17,[.58,.51,.41]);
    const fissure=piece('fractures',7,[.008,.009,.010]);
    const resine=piece('resine-eclatee',18.125,[.37,.35,.30]);
    const fibre=piece('fibres-brutes',7.125,[.095,.103,.106]);
    const fibreClaire=piece('fibres-arrachees',7,[.22,.23,.22]);
    const derive=piece('derive-repliee',7.125,[.035,.037,.039]);
    const cu=.63+.035*(r()-.5),cv=.66+.045*(r()-.5),phase=r()*6.283185307;
    const N=loin?12:40,R=loin?3:8;
    // Demi-aileron gauche, x avant, z négatif : le bout revient vers le châssis.
    function profil(u,v){const du=u-cu,dv=v-cv,d2=(du/.25)**2+(dv/.21)**2;
      const pli=Math.exp(-d2),bord=v*v*v;
      const crete=Math.exp(-(((du+.65*dv-.095)/.047)**2+((dv+.02)/.23)**2));
      const x=-.17+.38*u-.037*v-.035*bord*(u-.3)-.021*pli;
      const z=-.065-.65*v+.095*bord+.055*pli;
      const radial=Math.hypot(du,dv),plisse=.012*Math.sin(6*Math.atan2(dv,du)+phase)*Math.exp(-(((radial-.12)/.12)**2));
      const y=.056+.042*Math.sin(Math.PI*u)+.014*v+.049*bord*(u-.25)-.055*pli+.033*crete+plisse;
      return [x,y,z];}
    const uv=[],haut=[],bas=[],faces=[],rayons=[];
    // Anneaux concentriques dans le domaine du profil, trou dentelé au centre.
    for(let i=0;i<N;i++){const j=i%(N/4)/(N/4),q=Math.floor(i/(N/4));
      const b=q===0?[j,0]:q===1?[1,j]:q===2?[1-j,1]:[0,1-j];
      const d=sub(b,[cu,cv]),a=Math.atan2(d[1],d[0]);
      const rr=.063+.018*r()+.013*Math.sin(5*a+phase);
      rayons.push({b,d,a,rr});}
    for(let k=0;k<R;k++){const t=k/(R-1);for(let i=0;i<N;i++){
      const {b,d,a,rr}=rayons[i],l=Math.hypot(...d),h=rr/l;
      const w=h+(1-h)*t,ond=.007*Math.sin(Math.PI*t)*Math.sin(7*a+phase);
      const u=cu+d[0]*w-Math.sin(a)*ond,v=cv+d[1]*w+Math.cos(a)*ond;
      uv.push([u,v]);const p=profil(u,v);haut.push(p);
      bas.push(add(p,[0,-(.009+.020*Math.sin(Math.PI*u)),0]));}}
    for(let k=0;k<R-1;k++)for(let i=0;i<N;i++){const a=k*N+i,b=k*N+(i+1)%N,c=a+N,d=b+N;faces.push([a,c,d],[a,d,b]);}
    shell(carbone,haut,bas,faces);
    // Peinture satinée sur la partie saine ; arrêt irrégulier au bord du carbone nu.
    const peint=faces.filter(f=>f.every(i=>{const [u,v]=uv[i],du=u-cu,dv=v-cv,a=Math.atan2(dv,du);return Math.hypot(du,dv)>.16+.023*Math.sin(5*a+phase)&&v<.96;}));
    shell(peinture,haut.map(p=>add(p,[0,.00075,0])),haut.map(p=>add(p,[0,.00012,0])),peint);
    // Fissures étoilées, suivant les arêtes de la vraie peau (pas de décalcomanie).
    function ruban(piece,i,steps,w,offset){const top=[],bottom=[],f=[];
      for(let k=0;k<steps;k++){const j=k*N+i,p=haut[j];const voisin=haut[k*N+(i+1)%N];
        const largeur=w*(1-.78*k/steps),q=mix(p,voisin,Math.min(.36,largeur/Math.hypot(...sub(voisin,p))));
        top.push(add(p,[0,offset,0]),add(q,[0,offset,0]));bottom.push(add(p,[0,-.00045,0]),add(q,[0,-.00045,0]));
        if(k){const a=2*(k-1);f.push([a,a+2,a+3],[a,a+3,a+1]);}}
      shell(piece,top,bottom,f);}
    const branches=loin?4:10;
    for(let j=0;j<branches;j++){const i=Math.floor((j+.25)*N/branches)%N;
      const n=loin?2:[7,4,5,3,6,4,7,3,5,6][(j+Math.floor(phase))%10];ruban(fissure,i,n,loin?.003:.0027,.00165);
      if(!loin&&j%2===0)ruban(resine,(i+1)%N,Math.max(3,n-1),.0018,.0018);}
    // Délaminage : éclats de résine et mèches effilées, orientés vers le vide.
    const count=loin?6:52;
    for(let j=0;j<count;j++){const i=Math.floor(j*N/count),a=haut[i],b=haut[(i+1)%N];
      const p=mix(a,b,.12+.76*r()),q=mix(a,b,clamp(.12+.76*r(),.05,.95));
      const centre=profil(cu,cv),d=sub(centre,p),l=Math.hypot(...d);
      const direction=mul(d,1/l),cote=unit(sub(b,a)),long=(loin?.007:.004)+.011*r();
      const bout=add(p,add(mul(direction,long),[0,.004+.009*r(),0]));
      const larg=loin?.0018:.0007+.0015*r();
      shard(j%4===0?resine:j%3===0?fibreClaire:fibre,p,add(p,mul(cote,larg)),add(p,[0,-larg,0]),bout);
      if(!loin&&j%3===0){const c=add(q,add(mul(direction,-.004-.008*r()),[0,.002,0]));
        shard(resine,q,add(q,mul(cote,.0025)),add(q,[0,.004,0]),c);}}
    if(!loin)for(let j=0;j<24;j++){
      const i=Math.floor(r()*N),a=haut[i],b=haut[N+i],p=mix(a,b,.30+.50*r());
      const t=unit(sub(b,a)),q=add(p,mul(t,.004+.009*r())),cote=unit(cross([0,1,0],t));
      shard(j%3===0?resine:fibreClaire,add(p,[0,.0007,0]),add(p,mul(cote,.0008)),add(p,[0,.0024,0]),add(q,[0,.0013,0]));
    }
    // Dérive extérieure avec pli oblique : la tête bascule nettement vers +z.
    const nx=loin?3:10,ny=loin?2:5,ext=[],int=[],fd=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,edge=profil(u,1),h=.125+.025*Math.sin(Math.PI*u)+.009*u;
      const x=edge[0]+.012*(2*u-1)*v+.012*v*(1-u),y=v*h;
      const seuil=clamp((edge[1]+.005)/h,.30,.88),pli=Math.max(0,(v-seuil)/(1-seuil));
      const z=edge[2]-.003+.095*pli**1.5+.012*Math.exp(-(((u-.62+.32*v)/.19)**2))*pli;
      ext.push([x,y,z]);int.push([x,y,z+.004]);}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;fd.push([a,c,d],[a,d,b]);}
    shell(derive,ext,int,fd);
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
