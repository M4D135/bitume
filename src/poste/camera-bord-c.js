(function(B){'use strict';B.poste=B.poste||{};
  // Caméra de reportage extérieure : axe optique +x, sol y=0, mètres.
  const NOM='camera-bord-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 522;}
  const palette={
    tubes:[7.125,[.035,.037,.039]], bagues:[7.375,[.049,.052,.055]], pieds:[7.25,[.037,.040,.044]],
    metal:[1.125,[.27,.28,.29]], corps:[7.375,[.054,.058,.062]], housse:[29.125,[.064,.081,.097]],
    coutures:[29.125,[.105,.121,.133]], capot:[7,[.022,.025,.028]], objectif:[7.375,[.032,.035,.038]],
    verre:[1.25,[.035,.085,.090]], cable:[7.25,[.024,.027,.029]], voyant:[17,[.36,.026,.015]]
  };
  // Surfaces orientées par construction ; lissage angulaire, pli net si nécessaire.
  function mesh(p,V,F){
    const n=V.map(()=>[0,0,0]), fn=[];
    for(const f of F){const [a,b,c]=f.map(i=>V[i]);const normal=unit(cross(sub(b,a),sub(c,a)));fn.push(normal);
      for(let j=0;j<3;j++){const u=sub(V[f[(j+1)%3]],V[f[j]]),v=sub(V[f[(j+2)%3]],V[f[j]]);
        n[f[j]]=add(n[f[j]],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=n.map(unit);
    F.forEach((f,i)=>{const a=f.map(j=>ns[j]);p.tri.push([...f.map(j=>V[j]),...a.map(v=>dot(v,fn[i])>.15?v:fn[i])]);});
  }
  function frame(w){const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  // Loft avec deux fonds triangulés sans sommet artificiel au centre.
  function loft(p,rings,closed=false){const N=rings[0].length,V=rings.flat(),F=[];
    for(let k=0;k<(closed?rings.length:rings.length-1);k++)for(let i=0;i<N;i++){
      const a=k*N+i,b=k*N+(i+1)%N,c=((k+1)%rings.length)*N+(i+1)%N,d=((k+1)%rings.length)*N+i;
      F.push([a,b,c],[a,c,d]);}
    if(!closed){const e=(rings.length-1)*N;for(let i=1;i<N-1;i++)F.push([0,i+1,i],[e,e+i,e+i+1]);}
    mesh(p,V,F);
  }
  // Section circulaire de profil : les bagues ont de vraies épaules chanfreinées.
  function tube(p,a,b,profile,N){const w=unit(sub(b,a)),[u,v]=frame(w);
    loft(p,profile.map(([t,r])=>Array.from({length:N},(_,i)=>{const q=TAU*i/N;
      return add(mix(a,b,t),add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q))));})));}
  function roundRect(h,w,r,k){const a=[];for(let j=0;j<4;j++){const q=j*Math.PI/2;
      const y=(j===0||j===3?1:-1)*(h-r),z=(j<2?1:-1)*(w-r);
      for(let i=0;i<k;i++){const t=q+i*Math.PI/(2*(k-1||1));a.push([y+r*Math.cos(t),z+r*Math.sin(t)]);}}
    return a;}
  // Profil rectangulaire arrondi dans le plan yz ; k=1 donne quatre coins francs.
  function box(p,cy,cz,profiles,k,closed=false){loft(p,profiles.map(([x,h,w,r,dy=0,dz=0])=>
    roundRect(h,w,r,k).map(([y,z])=>[x,cy+dy+y,cz+dz+z])),closed);}
  function sweep(p,points,r,N){const rings=points.map((a,i)=>{const w=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
      // Référence verticale stable : le câble reste presque dans un plan oblique.
      let u=cross([0,0,1],w);if(Math.hypot(...u)<.01)u=cross([1,0,0],w);u=unit(u);const v=cross(w,u);
      return Array.from({length:N},(_,j)=>add(a,add(mul(u,r*Math.cos(TAU*j/N)),mul(v,r*Math.sin(TAU*j/N)))));});loft(p,rings);}
  function arrondir(points){const out=[];for(let i=0;i<points.length-1;i++){
    const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
    out.push(b);const q=b.map((v,j)=>(-a[j]+9*v+9*c[j]-d[j])/16);q[1]=Math.max(.016,q[1]);out.push(q);
    }out.push(points[points.length-1]);return out;}
  B.poste[NOM]={placement:{recul:[2.5,6],pas:35,souplesse:0,rayon:.79,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[],map={};
    const P=k=>map[k]||(pieces.push(map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:NOM}),map[k]);
    const N=loin?5:12,K=loin?1:3,plain=r=>[[0,r],[1,r]],bevel=r=>[[0,.82*r],[.12,r],[.88,r],[1,.82*r]];
    const phase=.16+(g%101)*.002, spread=.49;
    let pied;
    for(let i=0;i<3;i++){
      const a=phase+i*TAU/3,cs=Math.cos(a),sn=Math.sin(a),top=[.065*cs,1.30,.065*sn],foot=[spread*cs,.035,spread*sn];
      if(i===1)pied=foot;
      const joint=mix(top,foot,.58);
      tube(P('tubes'),top,joint,loin?plain(.027):[[0,.021],[.055,.031],[.94,.031],[1,.027]],N);
      tube(P('metal'),joint,foot,plain(.019),N);
      if(!loin){const v=[-sn*.044,0,cs*.044];tube(P('tubes'),add(top,v),add(mix(top,foot,.52),v),plain(.013),8);
        tube(P('bagues'),mix(top,foot,.49),mix(top,foot,.62),bevel(.037),10);
        tube(P('metal'),[0,.62,0],mix(top,foot,.52),bevel(.010),6);}
      tube(P('pieds'),[foot[0],0,foot[2]],[foot[0],.065,foot[2]],loin?plain(.044):[[0,.047],[.12,.052],[.32,.052],[1,.033]],loin?5:10);
    }
    tube(P('bagues'),[0,1.22,0],[0,1.355,0],loin?plain(.078):bevel(.078),N);
    if(!loin){tube(P('metal'),[0,1.295,0],[0,1.35,0],bevel(.084),12);
      tube(P('bagues'),[0,1.32,-.076],[0,1.32,.078],[[0,.041],[.13,.052],[.87,.052],[1,.041]],10);
      tube(P('metal'),[0,1.32,.078],[0,1.32,.096],plain(.024),8);
      tube(P('bagues'),[0,.59,0],[0,.66,0],bevel(.041),10);}
    box(P('metal'),1.355,0,[[-.18,.018,.072,0],[.15,.018,.072,0]],1);
    // Corps et logement de batterie arrière.
    box(P('corps'),1.485,0,loin?[[-.30,.115,.115,0],[.17,.115,.115,0]]:
      [[-.31,.103,.101,.017],[-.29,.119,.122,.025],[.13,.119,.122,.025],[.17,.098,.101,.017]],K);
    if(!loin)box(P('bagues'),1.47,0,[[-.375,.083,.086,.016],[-.355,.101,.099,.022],[-.305,.101,.099,.022]],K);
    // Housse de pluie cousue : section bombée, quatre plis longitudinaux irréguliers.
    const pl=(g%31-15)*.00035;
    if(loin)box(P('housse'),1.625,0,[[-.34,.059,.119,0],[ -.30,.075,.137,0],[.15,.075,.137,0],[.18,.057,.118,0]],1);
    else box(P('housse'),1.565,0,[[-.35,.098,.119,.025],[-.33,.129,.143,.032],[-.25,.111,.135,.037],
      [-.17,.135,.141,.032],[-.085,.113,.132,.029],[.005,.134,.141,.036],[.085,.116,.135,.030],[.16,.124,.139,.032],[.19,.102,.116,.022]],K);
    if(!loin){for(const s of [-1,1]){
        sweep(P('coutures'),[[-.34,1.547,s*.12],[-.26,1.538,s*.151],[-.12,1.535+pl,s*.151],[.04,1.54,s*.151],[.17,1.55,s*.141]],.004,5);
        // Rabats latéraux souples mais avec tranche visible.
        box(P('housse'),1.48,s*.143,[[-.32,.047,.009,.005],[-.21,.071,.016,.007],[-.06,.075,.019,.008],[.10,.053,.011,.006]],2);
      }
      box(P('corps'),1.487,-.139,[[-.25,.055,.018,.008],[-.06,.055,.018,.008]],2);
      for(let i=0;i<5;i++)box(P('bagues'),1.453+i*.014,-.161,[[-.225,.003,.003,0],[-.105,.003,.003,0]],1);
      box(P('voyant'),1.57,.144,[[-.24,.012,.007,0],[-.215,.012,.007,0]],1);
    }
    // Objectif cylindrique, bague crantée puis capot carré ouvert et épais.
    const y=1.49;
    tube(P('objectif'),[.12,y,0],[.39,y,0],loin?plain(.079):[[0,.065],[.12,.088],[.44,.088],[.48,.078],[.72,.078],[.82,.093],[1,.093]],loin?6:16);
    if(!loin){for(let i=0;i<16;i++){const a=i*TAU/16,r=.087;
        tube(P('bagues'),[.164,y+r*Math.cos(a),r*Math.sin(a)],[.222,y+r*Math.cos(a),r*Math.sin(a)],plain(.0034),4);}}
    const hood=loin?[[.33,.101,.115,0],[.51,.112,.135,0],[.51,.096,.119,0],[.33,.084,.098,0]]:
      [[.32,.101,.115,.019],[.335,.109,.123,.022],[.493,.120,.143,.027],[.515,.116,.139,.025],
       [.515,.101,.124,.021],[.493,.104,.126,.022],[.335,.090,.104,.016],[.32,.084,.098,.014]];
    box(P('capot'),y,0,hood,K,true);
    tube(P('verre'),[.392,y,0],[.405,y,0],loin?plain(.074):[[0,.071],[.22,.080],[.72,.080],[1,.072]],loin?6:16);
    if(!loin){tube(P('objectif'),[-.20,1.59,-.13],[-.31,1.59,-.23],bevel(.027),10);
      tube(P('pieds'),[-.31,1.59,-.23],[-.35,1.59,-.26],bevel(.040),10);}
    const handleA=[-.03,1.315,.058],handleB=[-.43,1.19,.22];
    tube(P('metal'),handleA,handleB,plain(.010),loin?5:8);
    if(!loin)tube(P('bagues'),mix(handleA,handleB,.68),add(handleB,[-.035,-.011,.013]),bevel(.018),10);
    // Câble descendant avec mou, fixé sur un pied puis posé en boucle sur le sol.
    const c=[[-.34,1.43,.09],[-.40,1.32,.12],[-.33,1.06,.15],mix([0,1.22,0],pied,.55),
      [pied[0]-.035,.12,pied[2]+.025],[pied[0]-.05,.018,pied[2]+.04],[-.31,.016,.43],[-.14,.016,.53],[.02,.016,.46],[.05,.016,.34],[-.09,.016,.28]];
    sweep(P('cable'),loin?c.filter((_,i)=>[0,2,4,5,8,10].includes(i)):arrondir(c),loin?.007:.006,loin?4:7);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
