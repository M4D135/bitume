(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2, H = 8.9;
  // Teintes linéaires : galvanisation vieillie, oxyde et acier piqué.
  const palette = {
    acier: [7, [.183,.192,.179]], rouille: [18.125,[.155,.057,.024]],
    oxyde: [18.125,[.087,.031,.017]], pales: [17,[.295,.311,.278]],
    palesRousses: [17,[.225,.166,.113]], mecanique: [7,[.058,.064,.057]],
    zinc: [1.125,[.233,.257,.244]], beton: [23,[.216,.201,.172]],
    eau: [17,[.046,.106,.102]], tartre: [18.125,[.326,.297,.219]]
  };
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  function seed(g) {
    if(typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if(typeof g==='string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 145;
  }
  function rng(s) { return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; }; }
  // Orientation par centre pour les primitives convexes. Les anneaux ont
  // leur propre parcours orienté. Normales pondérées par angle, plis protégés.
  function mesh(p,pv,faces,convexe=true) {
    const c=mul(pv.reduce(add,[0,0,0]),1/pv.length), ns=pv.map(()=>[0,0,0]);
    const ff=faces.map(f=>{
      let [a,b,d]=f, n=cross(sub(pv[b],pv[a]),sub(pv[d],pv[a]));
      if(convexe && dot(n,sub(pv[a],c))<0) { [b,d]=[d,b]; n=mul(n,-1); }
      n=unit(n); const ids=[a,b,d];
      for(let j=0;j<3;j++){ const i=ids[j],u=sub(pv[ids[(j+1)%3]],pv[i]),v=sub(pv[ids[(j+2)%3]],pv[i]); ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)))); }
      return [ids,n];
    });
    const nn=ns.map(unit);
    for(const [ids,n] of ff) p.tri.push([...ids.map(i=>pv[i]),...ids.map(i=>dot(nn[i],n)>.25?nn[i]:n)]);
  }
  function tube(p,a,b,ra,rb,n=4,aspect=1,phase=Math.PI/4) {
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.92?[1,0,0]:[0,1,0])),v=cross(w,u);
    const pts=[],f=[];
    for(let k=0;k<2;k++) for(let i=0;i<n;i++) { const t=phase+i*TAU/n,r=k?rb:ra; pts.push(add(k?b:a,add(mul(u,r*Math.cos(t)),mul(v,r*aspect*Math.sin(t))))); }
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
    mesh(p,pts,f);
  }
  function box(p,c,s) {
    const pts=[];for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])pts.push(add(c,[x*s[0]/2,y*s[1]/2,z*s[2]/2]));
    mesh(p,pts,[[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]]);
  }
  function prisme(p,pts) {
    const n=pts.length/2,f=[];
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}
    mesh(p,pts,f);
  }
  function anneau(p,x,R,r,n,m,phase) {
    const pts=[],f=[];
    for(let i=0;i<n;i++)for(let j=0;j<m;j++) {const a=phase+i*TAU/n,b=j*TAU/m,q=R+r*Math.cos(b);pts.push([x+r*Math.sin(b),H+q*Math.cos(a),q*Math.sin(a)]);}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;f.push([a,b,c],[a,c,d]);}
    mesh(p,pts,f,false);
  }
  // Profil fermé du bac, du pied extérieur à la lèvre puis vers l'intérieur.
  function cuve(p,c,profil,n) {
    const pts=[],f=[];
    for(const [r,y] of profil)for(let i=0;i<n;i++){const a=i*TAU/n;pts.push([c[0]+r*Math.cos(a),y,c[2]+r*Math.sin(a)]);}
    for(let k=0;k<profil.length;k++)for(let i=0;i<n;i++){const a=k*n+i,b=((k+1)%profil.length)*n+i,c=((k+1)%profil.length)*n+(i+1)%n,d=k*n+(i+1)%n;f.push([a,b,c],[a,c,d]);}
    mesh(p,pts,f,false);
  }
  B.poste['eolienne-ferme'] = {
    placement: { recul:[6,19],pas:75,souplesse:0,rayon:4.7,raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      // Angle en radians autour de l'axe horizontal x, le pylône ne tourne pas.
      const angle=Number.isFinite(o.angle)?o.angle%TAU:0, r=rng(seed(o.graine));
      const pieces=[], index=Object.create(null);
      const P=k=>{if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-eolienne-ferme-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'eolienne-ferme'};pieces.push(index[k]);}return index[k];};
      const patine=()=>P(r()<.37?'rouille':'acier');
      // Pylône à quatre montants convergents, pieds en béton et contreventement.
      const hauteur=8.65, coins=[[-1,-1],[1,-1],[1,1],[-1,1]];
      const sommet=(i,y)=>{const a=1.13-(1.13-.19)*y/hauteur;return [coins[i][0]*a,y,coins[i][1]*a];};
      for(let i=0;i<4;i++){
        const a=sommet(i,0),b=sommet(i,hauteur);
        box(P('beton'),[a[0],.115,a[2]],[.44,.23,.44]);
        tube(P('rouille'),add(a,[0,.22,0]),b,.082,.053,4);
        if(!loin){box(P('mecanique'),[a[0],.25,a[2]],[.25,.04,.25]);for(const dx of [-.085,.085])for(const dz of [-.085,.085])tube(P('oxyde'),[a[0]+dx,.265,a[2]+dz],[a[0]+dx,.318,a[2]+dz],.017,.017,4);}
      }
      const etages=loin?[.28,3.8,8.52]:[.28,1.72,3.17,4.62,6.06,7.36,8.52];
      for(let k=0;k<etages.length;k++)for(let i=0;i<4;i++){
        const j=(i+1)%4,a=sommet(i,etages[k]),b=sommet(j,etages[k]);
        if(!loin || k!==0)tube(patine(),a,b,.045,.045,loin?3:4);
        if(k+1<etages.length){const c=sommet(i,etages[k+1]),d=sommet(j,etages[k+1]);tube(patine(),a,d,.033,.029,3);if(!loin||k===0)tube(patine(),b,c,.028,.025,3);}
      }
      if(!loin){
        for(const z of [-.16,.16])tube(P('acier'),[-1.19,.25,z],[-.25,8.43,z],.024,.024,6);
        for(let i=0;i<20;i++){const y=.42+i*.40,x=-1.19+.94*(y-.25)/8.18;tube(P('acier'),[x,y,-.16],[x,y,.16],.015,.015,5);}
        for(let k=1;k<etages.length;k++)for(let i=0;i<4;i++){const a=sommet(i,etages[k]);box(P('oxyde'),a,[.13,.14,.13]);}
      }
      // Tête, palier, axe, queue en tôle trapézoïdale, bielle de pompe.
      if(loin)tube(P('mecanique'),[0,8.55,0],[0,H,0],.28,.15,4);
      else {box(P('mecanique'),[0,8.68,0],[.57,.26,.45]);tube(P('acier'),[0,8.67,0],[0,H,0],.18,.15,12);}
      tube(P('mecanique'),[-.31,H,0],[.65,H,0],.105,.105,loin?5:12);
      tube(P('rouille'),[-.26,H,0],[-2.45,H+.07,0],.072,.048,loin?3:6);
      const tail=loin?[[-1.35,H+.02],[-2.68,H+.43],[-2.68,H-.38],[-1.38,H-.09]]:[[-1.35,H+.02],[-2.5,H+.46],[-2.68,H+.43],[-2.68,H-.38],[-1.38,H-.09]];
      prisme(P('palesRousses'),[-.018,.018].flatMap(z=>tail.map(([x,y])=>[x,y,z])));
      if(!loin)for(const z of [-.023,.023])tube(P('rouille'),[-1.42,H+.013,z],[-2.63,H-.29,z],.021,.017,6);
      tube(P('mecanique'),[.08,.27,0],[.08,8.71,0],.025,.025,loin?3:8);
      // Couronne de seize aubes embouties : largeur croissante, pas et galbe.
      const rotor=(x,rad,a)=>[x,H+rad*Math.cos(a+angle),rad*Math.sin(a+angle)];
      const n=16, seg=loin?16:40;
      anneau(P('acier'),.49,2.074,.026,seg,loin?3:6,angle);
      if(!loin)anneau(P('rouille'),.49,.89,.021,32,5,angle);
      for(let i=0;i<n;i++){
        const a=i*TAU/n, p=r()<.32?P('palesRousses'):P('pales');
        const w=(loin?.280:.315)+.035*r(), pas=.37+.10*r();
        const point=(d,t,off)=>{const a2=a+angle;return [.49+t*pas+off,H+d*Math.cos(a2)-t*Math.sin(a2),d*Math.sin(a2)+t*Math.cos(a2)];};
        const pts=[], contour=loin?[[.58,0],[2.06,w],[2.06,-w]]:[[.74,-.065],[.77,.093],[2.06,w],[2.06,-w]];
        for(const off of [-.009,.009])for(const [d,t] of contour)pts.push(point(d,t,off));
        prisme(p,pts);
        if(!loin){ // Écailles d'oxyde irrégulières, en relief infime sur le côté au vent.
          const t=(r()-.5)*.24, d=1.60+.27*r();
          const contour=[[d-.11,t-.018],[d+.12,t-.055],[d+.16,t+.047]];
          prisme(P('rouille'),[.0094,.011].flatMap(off=>contour.map(([d,t])=>point(d,t,off))));
        }
        if(!loin){tube(P('rouille'),rotor(.49,.85,a),rotor(.49,2.074,a),.018,.014,5);const v=point(1.94,-w*.94,-.012);tube(P('oxyde'),v,add(v,[-.025,0,0]),.023,.020,4);}
      }
      for(let i=0;i<(loin?4:8);i++){const a=i*TAU/(loin?4:8);tube(P('rouille'),rotor(.49,.15,a),rotor(.49,2.074,a),.035,.025,loin?3:6);}
      tube(P('mecanique'),[.42,H,0],[.74,H,0],.18,.12,loin?5:16);
      if(!loin){tube(P('zinc'),[.74,H,0],[.77,H,0],.095,.095,12);for(let i=0;i<8;i++){const a=i*TAU/8,v=rotor(.747,.12,a);tube(P('oxyde'),v,add(v,[.025,0,0]),.022,.022,4);}}
      // Abreuvoir circulaire ouvert, tôle ondulée, bourrelet et eau en retrait.
      const c=[.32,0,3.03], nCuve=loin?8:32;
      const profil=loin?[[1.27,0],[1.35,1.08],[1.30,1.08],[1.22,0]]:[[1.27,0],[1.30,.10],[1.28,.18],[1.34,.30],[1.30,.38],[1.36,.50],[1.32,.58],[1.38,.70],[1.34,.78],[1.40,.90],[1.36,.98],[1.40,1.07],[1.38,1.11],[1.32,1.11],[1.30,1.07],[1.22,.05],[1.22,0]];
      cuve(P('zinc'),c,profil,nCuve);
      tube(P('eau'),[c[0],.17,c[2]],[c[0],.91,c[2]],1.218,1.285,nCuve,1,0);
      if(!loin){
        cuve(P('rouille'),c,[[1.291,.055],[1.305,.095],[1.304,.11],[1.289,.09]],32);
        cuve(P('tartre'),c,[[1.295,.94],[1.301,.975],[1.296,.99],[1.29,.96]],32);
        // Traces d'oxyde sous des attaches, plaquées sur un flanc de tôle.
        for(let i=0;i<8;i++){
          const j=Math.floor(r()*nCuve), a=(j+.5)*TAU/nCuve, t=.035+.02*r();
          const u=[Math.cos(a),0,Math.sin(a)], v=[-u[2],0,u[0]];
          const pt=(y,rad,z,off)=>add([c[0],y,c[2]],add(mul(u,rad*Math.cos(Math.PI/nCuve)+off),mul(v,z)));
          prisme(P('rouille'),[.001,.004].flatMap(off=>[pt(.38,1.30,-t,off),pt(.50,1.36,-t*.7,off),pt(.49,1.355,t,off)]));
        }
        // Quelques attaches et soudures piquées sur la paroi.
        for(let i=0;i<12;i++){const a=i*TAU/12,v=[c[0]+1.405*Math.cos(a),.97,c[2]+1.405*Math.sin(a)];tube(P('oxyde'),v,add(v,[.022*Math.cos(a),0,.022*Math.sin(a)]),.024,.021,5);}
      }
      const A=[.08,.46,.12],D=[.32,.46,1.42],E=[.32,1.30,1.42],F=[.32,1.30,1.86],G=[.32,1.13,1.86];
      tube(P('rouille'),A,D,.043,.043,loin?3:8);tube(P('acier'),D,E,.043,.043,loin?3:8);tube(P('acier'),E,F,.043,.043,loin?3:8);if(!loin)tube(P('acier'),F,G,.043,.043,8);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
