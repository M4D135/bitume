(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-or-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 447;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const a=Math.abs(w[1])<.96?[0,1,0]:[1,0,0],u=unit(sub(a,mul(w,dot(a,w))));return [u,cross(w,u)];}
  // Normales par nappe : le limbe mince a deux faces indépendantes ; le chant
  // courbe est interpolé autour du contour sans annuler les normales du limbe.
  function mesh(piece,p,faces){
    const sums=new Map(), normals=[];
    for(const f of faces){const [a,b,c,g=0]=f,n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normals.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(p[f[(j+1)%3]],p[i]),v=sub(p[f[(j+2)%3]],p[i]);
        const k=i+':'+g,angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));sums.set(k,add(sums.get(k)||[0,0,0],mul(n,angle)));}}
    for(let i=0;i<faces.length;i++){const f=faces[i],n=normals[i],ns=f.slice(0,3).map(j=>{const s=sums.get(j+':'+(f[3]||0));
      const l=Math.hypot(...s),v=l>1e-12?mul(s,1/l):n;return dot(v,n)>.035?v:unit(add(v,mul(n,1.08)));});
      piece.tri.push([p[f[0]],p[f[1]],p[f[2]],...ns]);}
  }
  // Anneaux irréguliers : les sillons longitudinaux et les renflements de
  // nœuds sont dans les positions, non dans une texture ou un normal map.
  function tube(piece,path,radii,sides,r,main=false){
    const p=[],f=[],phase=r()*TAU,fac=Array.from({length:sides},()=>.76+.48*r());
    for(let k=0;k<path.length;k++){
      const w=main&&(k===0||k===path.length-1)?[1,0,0]:unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      const [u,v]=main&&(k===0||k===path.length-1)?[[0,1,0],[0,0,1]]:frame(w);
      // Base et pointe dans les plans métriques x=-1,30 et x=+1,30.
      for(let j=0;j<sides;j++){const a=j*TAU/sides+(main&&(k===0||k===path.length-1)?0:.12*Math.sin(k+phase));
        const rr=radii[k]*(main&&k===0?1:fac[j]*(.87+.26*r()));
        p.push(add(path[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}}
    const end=(path.length-1)*sides;
    for(let k=0;k<path.length-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides;
      f.push([a,b,b+sides],[a,b+sides,a+sides]);}
    p.push(path[0].slice(),path[path.length-1].slice());
    for(let j=0;j<sides;j++){const q=(j+1)%sides;f.push([end+sides,q,j,1],[end+sides+1,end+j,end+q,2]);}
    mesh(piece,p,f);
  }
  function petiole(piece,a,b,radius){const w=unit(sub(b,a)),[u,v]=frame(w),p=[b];
    for(let j=0;j<3;j++){const t=j*TAU/3;p.push(add(a,add(mul(u,radius*Math.cos(t)),mul(v,radius*Math.sin(t)))));}
    mesh(piece,p,[[1,3,2],[0,1,2],[0,2,3],[0,3,1]]);}
  // Cinq lobes dissymétriques, quatre sinus ouverts, nervure palmée en volume.
  // Le centre convexe et les lobes gauchis donnent une lame non plane.
  const contour=[[0,0],[-.25,.075],[-.52,.20],[-.35,.32],[-.63,.43],[-.81,.60],
    [-.56,.62],[-.30,.64],[.035,1],[.28,.63],[.51,.64],[.77,.57],[.60,.41],
    [.35,.31],[.51,.18],[.24,.075]];
  const contourLoin=[[0,0],[-.74,.44],[-.28,.53],[.035,1],[.28,.53],[.71,.42]];
  function feuille(piece,base,d,u,L,large,r,loin){
    const n=cross(u,d),outline=loin?contourLoin:contour,m=outline.length,p=[],f=[];
    const curl=.12+.22*r(),twist=(r()-.5)*.48,asym=.78+.42*r();
    for(const [x0,t0] of outline){const x=x0*(x0<0?asym:1/asym)*(.89+.22*r()),t=t0*(.95+.10*r());
      const h=-curl*t*t-.14*Math.abs(x)+twist*x*t+(r()-.5)*.12*t;
      p.push(add(base,add(mul(d,L*t),add(mul(u,L*x*large),mul(n,L*h)))));}
    const ep=L*.009,coeur=t=>add(base,add(mul(d,L*t),mul(n,L*(.105-curl*t*t))));
    if(loin){p.push(add(coeur(.36),mul(n,ep)),sub(coeur(.36),mul(n,ep)));
      for(let j=0;j<m;j++){const q=(j+1)%m;f.push([m,q,j,1],[m+1,j,q,2]);}}
    else{
      // Bord fin et légèrement roulé, quatre zones épaissies aux épaules.
      // Les autres bords convergent comme un limbe réel, pas une plaque extrudée.
      const haut=Array.from({length:m},(_,i)=>i),bas=haut.slice();
      for(const j of [1,5,11,15]){const a=p[j];p[j]=add(a,mul(n,ep*.42));bas[j]=p.length;p.push(sub(a,mul(n,ep*.42)));}
      const lh=p.length,uh=lh+1,lb=lh+2,ub=lh+3;
      p.push(add(coeur(.23),mul(n,ep)),add(coeur(.54),mul(n,ep*.75)),
        sub(coeur(.23),mul(n,ep)),sub(coeur(.54),mul(n,ep*.75)));
      for(let j=0;j<m;j++){const q=(j+1)%m,upper=j>=3&&j<13;
        f.push([upper?uh:lh,haut[q],haut[j],1],[upper?ub:lb,bas[j],bas[q],2]);
        if(haut[q]!==bas[q])f.push([haut[j],haut[q],bas[q],3]);
        if(haut[j]!==bas[j])f.push([haut[j],bas[q],bas[j],3]);}
      f.push([lh,uh,haut[3],1],[lh,haut[13],uh,1],[lb,bas[3],ub,2],[lb,ub,bas[13],2]);
    }
    mesh(piece,p,f);
  }
  const couleurs={
    automne:[[.150,.096,.016],[.31,.172,.028],[.48,.275,.035],[.62,.36,.06],[.040,.049,.008],[.235,.086,.018]],
    printemps:[[.18,.27,.043],[.25,.35,.070],[.34,.42,.092],[.43,.47,.12],[.095,.16,.026],[.28,.32,.045]],
    ete:[[.040,.085,.014],[.07,.15,.022],[.11,.20,.030],[.16,.25,.043],[.022,.031,.007],[.087,.13,.019]],
    hiver:[[.105,.056,.021],[.13,.072,.026],[.16,.083,.030],[.19,.10,.035],[.083,.062,.025],[.12,.055,.020]]};
  // Grappe = point d'insertion (segment et fraction), direction, nombre de feuilles.
  const grappes=[[1,.32,-.13,-.09,.48,5],[1,.88,.15,.02,-.52,7],[2,.45,.06,-.14,.66,4],
    [2,.91,.26,.07,-.30,8],[3,.44,-.06,-.07,-.68,3],[3,.90,.21,-.13,.55,7],
    [4,.50,.23,-.06,.43,6],[4,.96,.20,.01,-.43,6],[5,.48,.08,-.08,.27,7]];
  B.poste[NOM]={placement:{recul:[1.5,4.0],pas:7.5,souplesse:.52,rayon:1.55,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=Object.hasOwn(couleurs,o.saison)?o.saison:'automne',hiver=saison==='hiver';
      const pieces=[],by=Object.create(null),tir=(a,i)=>rng(g^Math.imul(a,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      function piece(n,mat,couleur){return by[n]||(by[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM},pieces.push(by[n]),by[n]);}
      const bois=piece('bois',26,[.050,.036,.026]),ram=piece('rameaux',26,[.073,.047,.027]);
      const r=tir(1,0),path=[[-1.3,.075,0],[-.91,.28,.045],[-.53,.42,-.07],[-.14,.59,.060],[.30,.56,-.012],[.79,.63,-.055],[1.3,.48,.025]];
      for(let i=1;i<path.length-1;i++){path[i][1]+=(r()-.5)*.045;path[i][2]+=(r()-.5)*.074;}
      const ray=[.075,.057,.051,.030,.029,.014,.004];
      const pbois=path.slice(),rbois=ray.slice();
      if(!loin){pbois.splice(3,0,add(mix(path[2],path[3],.24),[0,-.013,.018]));rbois.splice(3,0,.056);
        pbois.splice(6,0,add(mix(path[4],path[5],.29),[0,.011,-.016]));rbois.splice(6,0,.036);}
      tube(bois,pbois,rbois,loin?4:8,tir(2,0),true);
      const baseVent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const tiges=piece('petioles',26,[.108,.060,.020]);
      for(let k=0;k<grappes.length;k++){
        const [i,t,dx,dy,dz,count]=grappes[k],q=tir(3,k),a=mix(path[i],path[i+1],t);
        const b=add(a,[dx*(.8+.35*q()),dy+(q()-.5)*.075,dz*(.84+.25*q())]);b[0]=Math.min(1.13,b[0]);
        const mid=add(mix(a,b,.52),[(q()-.5)*.07,.035+.026*q(),(q()-.5)*.045]);
        const pts=[a,mid,b];tube(ram,pts,[.013+.006*q(),.006+.002*q(),.0016],loin?3:5,tir(4,k));
        for(let j=0;j<count;j++){
          const l=tir(5,k*12+j),teinte=l(),s=.13+.87*Math.pow((j+.25+.48*l())/count,.78+.35*q());
          if(hiver){if(j!==count-1||k%3===0)continue;}else if(loin&&j!==count-1&&(k===4||j!==Math.floor(count*.33)))continue;
          const anchor=s<.52?mix(a,mid,s/.52):mix(mid,b,(s-.52)/.48);
          const az=Math.atan2(dz,dx)+(j%2?1:-1)*(.68+.84*l())+(l()-.5)*.55;
          const horizontal=[Math.cos(az),0,Math.sin(az)];
          const pet=add(anchor,add(mul(horizontal,.027+.045*l()),[0,-.013-.018*l(),0]));
          petiole(tiges,anchor,pet,.0014+.0006*l());
          const d=unit([horizontal[0]*(.45+.53*l()),-.52-.69*l(),horizontal[2]*(.45+.46*l())+baseVent*.16]);
          const u0=unit(cross(d,[0,1,0])),n0=cross(u0,d),roll=(l()-.5)*2.1;
          const u=add(mul(u0,Math.cos(roll)),mul(n0,Math.sin(roll)));
          const idx=teinte<.18?0:teinte<.40?1:teinte<.66?2:teinte<.87?3:teinte<.94?4:5;
          feuille(piece('feuille-'+idx,27,couleurs[saison][idx]),pet,d,u,(hiver?.085:.095+.089*l())*(saison==='printemps'?.82:1),.70+.14*l(),l,loin);
        }
      }
      // Le printemps porte de très petites inflorescences, l'été des doubles
      // samares pendantes. Le LOD les omet. Les feuilles d'hiver sont résiduelles.
      if(!loin&&(saison==='printemps'||saison==='ete')){
        const p=piece(saison==='ete'?'samares':'fleurs',27,saison==='ete'?[.22,.25,.055]:[.30,.32,.063]);
        for(let k=0;k<4;k++){const a=path[k+2],z=k%2?-.023:.023;
          for(const sign of [-1,1])petiole(p,add(a,[0,-.012,z]),add(a,[.024*sign,-.056,z+.015*sign]),saison==='ete'?.008:.006);}}
      // Retire les éventuels conteneurs vides et ramène la cote minimale à 0.
      // La longueur est portée par les extrémités du bois, inchangées en saison.
      let ymin=Infinity;const vus=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){vus.add(t[i]);ymin=Math.min(ymin,t[i][1]);}
      if(ymin!==0)for(const p of vus)p[1]-=ymin;
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
