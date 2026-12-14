(function(B){'use strict';
  B.poste=B.poste||{};
  // Compresseur Roots transversal, axe de transmission +x, cotes en metres.
  const TAU=2*Math.PI;
  const palette={
    carter:[1.125,[.35,.37,.38]], nervures:[1.125,[.39,.40,.41]],
    flasques:[1.125,[.45,.46,.47]], usinage:[1.25,[.54,.55,.56]],
    poulie:[1.125,[.20,.22,.24]], courroie:[7.25,[.026,.028,.030]],
    creux:[7,[.022,.025,.027]], vis:[1.25,[.32,.34,.36]],
    support:[1.125,[.26,.28,.30]], ouies:[1.125,[.43,.45,.46]],
    joint:[7.25,[.046,.043,.039]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  // Lissage angulaire des raccords de fonderie; les plis francs restent nets.
  // Les indices sont orientes explicitement, y compris les faces internes.
  function mesh(p,pts,faces){
    const ns=faces.map(f=>unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]))));
    const voisins=pts.map(()=>[]);
    faces.forEach((f,i)=>f.forEach((v,j)=>{
      const a=sub(pts[f[(j+1)%3]],pts[v]),b=sub(pts[f[(j+2)%3]],pts[v]);
      voisins[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    faces.forEach((f,i)=>p.tri.push([...f.map(v=>pts[v]),...f.map(v=>{
      const n=[0,0,0];for(const [j,w] of voisins[v])if(dot(ns[i],ns[j])>.66)
        for(let k=0;k<3;k++)n[k]+=w*ns[j][k];return unit(n);
    })]));
  }
  // Anneaux CCW dans le plan (y,z). Un solide est extrude vers +x.
  function sweep(p,rings,ferme){
    const n=rings[0].length,pts=rings.flat(),f=[];
    for(let k=0;k<(ferme?rings.length:rings.length-1);k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=k*n+i,b=k*n+j,c=((k+1)%rings.length)*n+j,d=((k+1)%rings.length)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme){const end=(rings.length-1)*n;for(let i=1;i<n-1;i++)f.push([0,i+1,i],[end,end+i,end+i+1]);}
    mesh(p,pts,f);
  }
  function rond(y,z,h,w,r,n){
    const pts=[];for(let k=0;k<4;k++){
      const a=k*Math.PI/2,cy=y+(h-r)*Math.sign(Math.cos(a+Math.PI/4)),cz=z+(w-r)*Math.sign(Math.sin(a+Math.PI/4));
      for(let j=0;j<n;j++){const t=a+j*Math.PI/(2*(n-1));pts.push([cy+r*Math.cos(t),cz+r*Math.sin(t)]);}
    }return pts;
  }
  function forme(p,prof,y,z,n){sweep(p,prof.map(([x,h,w,r])=>rond(y,z,h,w,r,n).map(([a,b])=>[x,a,b])),false);}
  function boite(p,x0,x1,y0,y1,z0,z1,pente=0){
    const q=[[y0,z0],[y1,z0],[y1,z1],[y0,z1]];
    sweep(p,[q.map(([y,z])=>[x0,y,z]),q.map(([y,z])=>[x1,y+pente,z])],false);
  }
  function tour(p,y,z,prof,n,ferme=false){
    sweep(p,prof.map(([x,r])=>Array.from({length:n},(_,i)=>[x,y+r*Math.cos(i*TAU/n),z+r*Math.sin(i*TAU/n)])),ferme);
  }
  function boucle(y,z,Y,Z,r,R,n){
    const a=Math.atan2(Z-z,Y-y),t=Math.acos((r-R)/Math.hypot(Y-y,Z-z)),q=[];
    for(let i=0;i<n;i++){const u=a+t+(TAU-2*t)*i/(n-1);q.push([y+r*Math.cos(u),z+r*Math.sin(u)]);}
    for(let i=0;i<n;i++){const u=a-t+2*t*i/(n-1);q.push([Y+R*Math.cos(u),Z+R*Math.sin(u)]);}
    return q;
  }
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  B.poste['pompe-air']={
    placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.19,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1, g=seed(o.graine);
      const pieces=[],index=Object.create(null),p=nom=>{
        if(!index[nom]){const [mat,c]=palette[nom],nu=nom==='carter'||nom==='nervures'?1+((g%97)/96-.5)*.045:1;
          index[nom]={nom:'poste-pompe-air-'+nom,tri:[],mat,couleur:c.map(v=>v*nu),groupe:'pompe-air'};pieces.push(index[nom]);}return index[nom];
      };
      const n=loin?2:5,cy=.103;
      // Coque coulee, joues demontables et nervures de refroidissement.
      forme(p('carter'),loin?[[-.133,.067,.070,.015],[.064,.067,.070,.015]]:[[-.133,.061,.064,.013],[-.127,.067,.070,.015],[.058,.067,.070,.015],[.064,.061,.064,.013]],cy,0,n);
      for(const x of [-.150,.064])forme(p('flasques'),loin?[[x,.074,.077,.014],[x+.017,.074,.077,.014]]:[[x,.071,.074,.013],[x+.003,.075,.078,.015],[x+.014,.075,.078,.015],[x+.017,.071,.074,.013]],cy,0,n);
      if(!loin){for(let i=0;i<7;i++){const x=-.117+i*.024;
        forme(p('nervures'),[[x,.068,.071,.015],[x+.002,.075,.078,.017],[x+.005,.075,.078,.017],[x+.007,.068,.071,.015]],cy,0,3);}
        forme(p('joint'),[[.061,.069,.072,.014],[.064,.069,.072,.014]],cy,0,3);
      }
      // Deux semelles de montage, y=0; support du galet tendeur.
      for(const z of [-.052,.052]){if(loin)boite(p('support'),-.107,.053,0,.037,z-.014,z+.014);
        else forme(p('support'),[[-.107,.018,.014,.004],[.053,.018,.014,.004]],.018,z,2);}
      if(loin)boite(p('support'),.067,.111,.018,.065,.060,.107);
      else forme(p('support'),[[.067,.025,.026,.008],[.111,.021,.022,.006]],.043,.087,3);
      const y=.107,z=-.027,Y=.043,Z=.087;
      if(!loin){tour(p('usinage'),y,z,[[.079,.035],[.083,.037],[.099,.028],[.116,.016]],20);
        tour(p('usinage'),cy,.039,[[.079,.026],[.083,.028],[.090,.023]],12);
        tour(p('creux'),cy,.039,[[.090,.015],[.092,.015]],12);
      }
      // Poulie 100 mm, gorge poly-V, axe et galet plus petit.
      tour(p('poulie'),y,z,loin?[[.081,.020],[.113,.020],[.115,.050],[.120,.0415],[.145,.0415]]:[[.114,.035],[.115,.049],[.117,.050],[.120,.050],[.121,.0465],[.136,.0465],[.137,.050],[.141,.050],[.145,.044],[.145,.035]],loin?8:24,!loin);
      tour(p('poulie'),Y,Z,loin?[[.110,.0245],[.144,.0245]]:[[.110,.027],[.118,.030],[.121,.0265],[.136,.0265],[.139,.030],[.144,.027]],loin?8:20);
      if(!loin){tour(p('usinage'),y,z,[[.112,.018],[.145,.019],[.148,.019],[.150,.012]],16);
        tour(p('vis'),Y,Z,[[.144,.010],[.149,.010]],6);
        for(let i=0;i<6;i++){const a=(i+(g%17)/17)*TAU/6,c=Math.cos(a),s=Math.sin(a);
          const q=[[.015,-.004],[.038,-.007],[.038,.007],[.015,.004]].map(([r,t])=>[y+r*c-t*s,z+r*s+t*c]);
          sweep(p('poulie'),[q.map(([a,b])=>[.120,a,b]),q.map(([a,b])=>[.142,a,b])],false);}
      }else tour(p('usinage'),y,z,[[.145,.018],[.150,.018]],4);
      const anneau=(x,r,R)=>boucle(y,z,Y,Z,r,R,loin?5:14).map(([a,b])=>[x,a,b]);
      // Courroie sans bouchon traversant, quatre parois fermees et deux tangentes.
      sweep(p('courroie'),[anneau(.121,.0495,.0295),anneau(.136,.0495,.0295),anneau(.136,.0465,.0265),anneau(.121,.0465,.0265)],true);
      // Sortie laterale de refoulement: collerette creuse, sur axe -z.
      if(!loin){const sortie=[[.070,.023],[.099,.023],[.099,.016],[.071,.016]];
        sweep(p('usinage'),sortie.map(([x,r])=>Array.from({length:12},(_,i)=>[-.065+r*Math.sin(i*TAU/12),cy+r*Math.cos(i*TAU/12),-x])),true);
        sweep(p('creux'),[[.080,.0161],[.082,.0161]].map(([x,r])=>Array.from({length:8},(_,i)=>[-.065+r*Math.sin(i*TAU/8),cy+r*Math.cos(i*TAU/8),-x])),false);}
      // Boite d'admission d'air frais: parois, fond sombre en retrait et lamelles.
      const x0=-.116,x1=-.021,z0=-.045,z1=.045;
      boite(p('creux'),x0+.005,x1-.005,.170,.174,z0+.005,z1-.005);
      boite(p('ouies'),x0,x0+.006,.166,.196,z0,z1);
      boite(p('ouies'),x1-.006,x1,.166,.196,z0,z1);
      boite(p('ouies'),x0+.0055,x1-.0055,.166,.195,z0,z0+.006);
      boite(p('ouies'),x0+.0055,x1-.0055,.166,.195,z1-.006,z1);
      const nb=loin?2:6;
      for(let i=0;i<nb;i++){const x=x0+.011+i*(x1-x0-.020)/nb;boite(p('ouies'),x,x+.008,.182,.186,z0+.0055,z1-.0055,.008);}
      if(!loin){
        // Levre usinee de l'admission; petits recouvrements sans aretes communes.
        for(const z of [z0,z1-.005])boite(p('usinage'),x0-.001,x1+.001,.194,.198,z-.001,z+.006);
        for(const x of [x0,x1-.005])boite(p('usinage'),x-.001,x+.006,.194,.198,z0+.0045,z1-.0045);
        for(const x of [-.143,.081])for(const a of [.65,2.50,3.79,5.63]){
        const Y=cy+.064*Math.cos(a),Z=.066*Math.sin(a);
        tour(p('vis'),Y,Z,x<0?[[x-.005,.0045],[x,.0045]]:[[x,.005],[x+.006,.005]],6);}
        for(const x of [-.108,-.030])for(const z of [-.040,.040])boite(p('vis'),x,x+.005,.197,.200,z-.002,z+.002);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
