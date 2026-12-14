(function(B){'use strict';B.poste=B.poste||{};
  const NOM='racines-pied-e', TAU=2*Math.PI;
  const placement=Object.freeze({recul:Object.freeze([1.2,9]),pas:3.2,souplesse:0,rayon:.81,raccord:0});
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>a+(b-a)*t;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 643;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales de flanc pondérées par angle, séparées des coupes et des deux
  // faces de la litière. Pas de doublon géométrique ni de face dégénérée.
  function mesh(piece,p,faces){
    const sums=new Map(), normals=[];
    for(const [a,b,c,g] of faces){
      const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normals.push(n);
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const k=g+':'+i, w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        sums.set(k,add(sums.get(k)||[0,0,0],mul(n,w)));
      }
    }
    for(const [k,v] of sums)sums.set(k,unit(v));
    faces.forEach(([a,b,c,g],i)=>{const n=normals[i], ids=[a,b,c];piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>{const s=sums.get(g+':'+j);return dot(s,n)>.075?s:n;})]);});
  }
  function direction(path,i){const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];return unit([b[0]-a[0],0,b[2]-a[2]]);}
  // Section irrégulière, flancs enfouis, deux crêtes corticales continues.
  // Les coupes des extrémités sont cachées par le futur tronc et le terrain.
  function root(piece,path,n,r){
    const p=[],f=[], relief=Array.from({length:n},()=>.89+.22*r());
    path.forEach((v,i)=>{
      const d=direction(path,i), side=[-d[2],0,d[0]];
      for(let j=0;j<n;j++){
        const a=n===10?[0,.30,.67,1.04,1.45,1.88,2.30,2.75,Math.PI,4.71][j]:TAU*j/n, s=Math.sin(a), c=Math.cos(a);
        const ridge=n===10&&s>0? [1,1.04,.83,1.10,.91,1.07,.84,1.12,1,1][j]:1;
        const k=relief[j]*(.87+.26*r());
        p.push([v[0]+side[0]*v[3]*c*k,v[1]+v[4]*s*k*ridge*(s<0?.85:1),v[2]+side[2]*v[3]*c*k]);
      }
    });
    for(let i=0;i<path.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;
      f.push([a,c,d,0],[a,d,b,0]);
    }
    const end=(path.length-1)*n;
    for(let j=1;j<n-1;j++)f.push([0,j,j+1,1],[end,end+j+1,end+j,2]);
    mesh(piece,p,f);return p;
  }
  // Petites écailles de liège en relief, inscrites dans un triangle du flanc.
  function chip(piece,p,i,j,r){
    const A=p[i*10+j], C=p[(i+1)*10+j], D=p[(i+1)*10+j+1], u=sub(C,A),v=sub(D,A),n=unit(cross(u,v));
    const q=(s,t,h)=>add(add(A,add(mul(u,s),mul(v,t))),mul(n,h));
    const t=.08+.07*r(),w=.060+.115*r(),s=.07+.10*r();
    const a=q(s,t,.0006),b=q(.43,t+w,.0006),c=q(.76,t*.65,.0006),top=q(.43,t+w*.35,.003+.004*r());
    mesh(piece,[a,b,c,top],[[0,1,2,1],[0,3,1,0],[1,3,2,0],[2,3,0,0]]);
  }
  function leaf(piece,x,z,a,len,w,r,loin){
    const outline=loin?[[-.5,0],[-.05,-.46],[.52,0],[.03,.44]]:[[-.5,0],[-.24,-.32],[.18,-.46],[.52,.04],[.04,.43]];
    const ca=Math.cos(a),sa=Math.sin(a),tilt=(r()-.5)*.021, curl=.005+.015*r(),y=.001+.003*r();
    const pos=(u,v,h)=>[x+ca*u*len-sa*v*w,h,z+sa*u*len+ca*v*w];
    const p=outline.map(([u,v],i)=>pos(u,v,y+Math.max(0,u)*2*curl+Math.abs(v)*(.004+.008*r())+v*tilt));
    const m=p.length; p.push(pos(-.02,0,y+.008),pos(-.02,0,y+.005));
    const f=[];for(let i=0;i<m;i++){let j=(i+1)%m;f.push([m,j,i,0],[m+1,i,j,1]);}mesh(piece,p,f);
  }
  const bois=[[.050,.036,.026],[.041,.029,.021],[.068,.048,.033]];
  const saisons={
    printemps:{n:16,c:[[.100,.060,.028],[.075,.045,.021],[.055,.046,.023]]},
    ete:{n:12,c:[[.145,.090,.035],[.102,.058,.027],[.083,.062,.025]]},
    automne:{n:22,c:[[.210,.116,.026],[.150,.096,.016],[.104,.050,.020]]},
    hiver:{n:20,c:[[.082,.050,.024],[.063,.040,.021],[.105,.073,.035]]}
  };
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?saisons[o.saison]:saisons.automne;
    const pieces=[], map=Object.create(null);
    function piece(k,mat,couleur){return map[k]||(pieces.push(map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),map[k]);}
    const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const phase=TAU*tirage(1,0)(), paths=[];
    const angles=[0,.73,1.58,2.38,Math.PI,4.27,5.30], longueurs=[.796,.57,.67,.53,.796,.62,.71];
    for(let i=0;i<7;i++){
      const r=tirage(2,i), a=phase+angles[i]+(i===0||i===4?0:(r()-.5)*.31), l=longueurs[i]*(i===0||i===4?1:.86+.14*r());
      const w=.082+.055*r(), h=.104+.044*r(), courbe=(r()-.5)*.49, sin=Math.sin(a),cos=Math.cos(a);
      const path=[[.02,.022,w*1.04,h],[.29,-.024,w*.81,h*.72],[.52,-.024,w*.63,h*.50],[.77,-.019,w*.28,h*.31],[1,-.019,.011,.021]].map(([t,y,rx,ry],j)=>{
        const d=.105+(l-.105)*t, k=j===4?0:(Math.sin(Math.PI*t)*courbe+.045*Math.sin(j*2.7+i))*d;
        return [cos*d-sin*k,y, sin*d+cos*k,rx,ry];
      });
      paths.push(path);const p=root(piece('ecorce-'+i%3,26,bois[i%3]),loin?[path[0],path[2],path[4]]:path,loin?4:10,tirage(3,i));
      if(!loin)for(let k=0;k<(i<4?3:2);k++){
        const g=tirage(7,i*3+k),clair=(i+k)%3===0;
        chip(piece(clair?'liege-clair':'fissure-brune',26,clair?[.086,.060,.039]:[.028,.019,.013]),p,k===2?2:1,1+Math.floor(g()*6),g);
      }
    }
    // Trois racines secondaires quittent tangentiellement le flanc porteur.
    if(!loin)for(let i=0;i<3;i++){
      const r=tirage(4,i), j=[1,3,6][i], p=paths[j], a=p[1],b=p[2],d=direction(p,2), signe=i===1?-1:1;
      const az=Math.atan2(d[2],d[0])+signe*(.56+.25*r()), v=[Math.cos(az),0,Math.sin(az)];
      const start=[mix(a[0],b[0],.72),-.027,mix(a[2],b[2],.72)],len=.19+.10*r();
      const q=[0,.37,.73,1].map((t,k)=>[start[0]+v[0]*len*t,start[1]+.016*t,start[2]+v[2]*len*t,[.047,.031,.017,.003][k],[.071,.041,.023,.013][k]]);
      root(piece('ecorce-'+j%3,26,bois[j%3]),q,6,tirage(5,i));
    }
    // Les feuilles s'accumulent contre les flancs, pas sur un disque de sol.
    const count=loin?Math.min(4,Math.ceil(saison.n/7)):saison.n;
    for(let i=0;i<count;i++){
      const r=tirage(6,i), j=(i*3+1)%7, path=paths[j], k=i%3===0?1:2, t=.12+.76*r(), A=path[k],D=path[k+1],d=direction(path,k);
      const signe=r()<.5?-1:1, offset=mix(A[3],D[3],t)*(.76+.56*r())+.014;
      const x=mix(A[0],D[0],t)-d[2]*signe*offset, z=mix(A[2],D[2],t)+d[0]*signe*offset;
      const l=.052+.065*r(), w=l*(.55+.28*r()), az=Math.atan2(d[2],d[0])+(r()-.5)*2.8;
      const c=(i+Math.floor(r()*3))%3;leaf(piece('litiere-'+c,27,saison.c[c]),x,z,az,l,w,r,loin);
    }
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
