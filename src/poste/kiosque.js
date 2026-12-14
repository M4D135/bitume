(function(B){'use strict';
  B.poste=B.poste||{};
  // Buvette de paddock forestier : ouverture vers +x, mètres, y=0 au sol.
  const palette={
    'bois-gris':[26,[.175,.135,.102]], 'bois-clair':[26,[.22,.169,.121]],
    'bois-sombre':[26,[.125,.092,.063]], 'ossature':[26,[.074,.047,.029]],
    'comptoir':[26,[.33,.235,.133]], 'toiture':[7,[.053,.058,.052]],
    'toile-ecrue':[29.125,[.62,.50,.34]], 'toile-rouge':[29.125,[.35,.067,.039]],
    'metal':[1.125,[.25,.25,.22]], 'ampoules':[16,[.86,.52,.19]],
    'caisses':[26,[.23,.145,.080]], 'bouteilles':[17,[.052,.101,.039]],
    'capsules':[17,[.33,.12,.064]], 'patine':[18.125,[.079,.057,.039]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 113;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Polyèdre convexe : orientation extérieure, arêtes du bois volontairement franches.
  function convex(p,v,faces){const centre=mul(v.reduce(add,[0,0,0]),1/v.length);
    for(const f of faces){let a=v[f[0]];for(let j=1;j<f.length-1;j++){let b=v[f[j]],c=v[f[j+1]],n=cross(sub(b,a),sub(c,a));
      if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=mul(n,-1);}n=unit(n);tri(p,a,b,c,n,n,n);}}}
  function prism(p,ring,delta){const n=ring.length,v=ring.concat(ring.map(q=>add(q,delta))),f=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>i+n)];
    for(let i=0;i<n;i++){let j=(i+1)%n;f.push([i,j,j+n,i+n]);}convex(p,v,f);}
  function box(p,x,y,z,X,Y,Z,b=0){b=Math.min(b,(X-x)*.24,(Z-z)*.24);const q=b?[[x+b,y,z],[X-b,y,z],[X,y,z+b],[X,y,Z-b],[X-b,y,Z],[x+b,y,Z],[x,y,Z-b],[x,y,z+b]]:[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]];prism(p,q,[0,Y-y,0]);}
  function beam(p,a,b,w,h=w){const d=unit(sub(b,a)),u=mul(unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),w/2),v=mul(unit(cross(d,u)),h/2);prism(p,[add(a,add(u,v)),add(a,sub(u,v)),sub(a,add(u,v)),add(a,sub(v,u))],sub(b,a));}
  // Corps de révolution autour de y ; normales lissées analytiques entre les anneaux.
  function lathe(p,x,z,rings,n){const q=rings.map(([y,r])=>Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return[x+r*Math.cos(a),y,z+r*Math.sin(a)];}));
    const norm=rings.map(([y,r],j)=>{const a=rings[Math.max(0,j-1)],b=rings[Math.min(rings.length-1,j+1)],s=(b[1]-a[1])/(b[0]-a[0]);return Array.from({length:n},(_,i)=>unit([Math.cos(i*2*Math.PI/n),-s,Math.sin(i*2*Math.PI/n)]));});
    for(let k=0;k<q.length-1;k++)for(let i=0;i<n;i++){let j=(i+1)%n;tri(p,q[k][i],q[k+1][i],q[k+1][j],norm[k][i],norm[k+1][i],norm[k+1][j]);tri(p,q[k][i],q[k+1][j],q[k][j],norm[k][i],norm[k+1][j],norm[k][j]);}
    for(let i=1;i<n-1;i++){let a=[0,-1,0],b=[0,1,0],last=q[q.length-1];tri(p,q[0][0],q[0][i],q[0][i+1],a,a,a);tri(p,last[0],last[i+1],last[i],b,b,b);}}
  // Bande de toile mince, cousue, avec courbure continue dans la longueur.
  function toile(p,z0,z1,profil){const q=profil.map(([x,y])=>[[x,y,z0],[x,y,z1],[x,y-.018,z1],[x,y-.018,z0]]);
    const ns=profil.map(([x,y],i)=>{const a=profil[Math.max(0,i-1)],b=profil[Math.min(profil.length-1,i+1)];return unit([a[1]-b[1],b[0]-a[0],0]);});
    for(let k=0;k<q.length-1;k++)for(let i=0;i<4;i++){const j=(i+1)%4,a=q[k][i],b=q[k+1][i],c=q[k+1][j],d=q[k][j];
      const n=i===0?ns[k]:i===2?mul(ns[k],-1):[0,0,i===1?1:-1],m=i===0?ns[k+1]:i===2?mul(ns[k+1],-1):n;
      tri(p,a,d,c,n,n,m);tri(p,a,c,b,n,m,m);}
    const a=q[0],b=q[q.length-1],n=[-1,0,0],m=[1,0,0];tri(p,a[0],a[3],a[2],n,n,n);tri(p,a[0],a[2],a[1],n,n,n);tri(p,b[0],b[1],b[2],m,m,m);tri(p,b[0],b[2],b[3],m,m,m);
  }
  B.poste.kiosque={placement:{recul:[3.5,12],pas:18,souplesse:0,rayon:3.7,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],index=Object.create(null);
    const p=k=>{if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-kiosque-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'kiosque'};pieces.push(index[k]);}return index[k];};
    const b=(k,...args)=>box(p(k),...args), t=(k,...args)=>beam(p(k),...args);
    const bois=()=>['bois-gris','bois-clair','bois-sombre'][Math.floor(r()*3)];
    // Plancher et emmarchement ; aucun faux mur devant le guichet.
    b('ossature',-1.68,0,-2.02,1.58,.105,2.02);
    b('bois-gris',1.50,0,-1.92,1.91,.052,1.92);
    if(!loin)for(let i=0;i<19;i++){const z=-1.98+i*.208;b(bois(),-1.64,.106,z,1.54,.136,z+.201);}
    else b('bois-gris',-1.64,.106,-1.98,1.54,.136,1.98);
    const n=loin?1:18;
    for(let i=0;i<n;i++){const y=.14+i*2.39/n,h=2.39/n-(loin?0:.008),k=loin?'bois-gris':bois();
      b(k,-1.59,y,-1.86,-1.46,y+h,1.86,0);
      for(const s of [-1,1]){const z=s<0?-1.98:1.85;b(loin?'bois-gris':bois(),-1.44,y,z,1.19,y+h,z+.13);}}
    // Panneau bas de la façade, ouverture de service et encadrements.
    const m=loin?1:14;
    for(let i=0;i<m;i++){let z=-1.79+i*3.58/m;b(loin?'bois-sombre':bois(),1.18,.14,z,1.32,1.02,z+3.58/m-(loin?0:.009),loin?0:.007);}
    for(const z of [-1.97,1.81]){for(const x of [-1.62,1.14])b('ossature',x,.13,z,x+.16,2.73,z+.16,loin?0:.012);}
    for(const z of [-1.81,1.67])b('bois-sombre',1.12,1.02,z,1.34,2.53,z+.14,loin?0:.009);
    b('ossature',1.09,2.39,-1.97,1.41,2.73,1.97,loin?0:.012);
    b('comptoir',.85,1.02,-1.84,1.68,1.115,1.84,loin?0:.018);
    b('bois-sombre',1.42,.93,-1.79,1.60,1.01,1.79);
    // Le toit monopente évacue l'eau vers l'arrière ; larmier et couvre-joints.
    for(const z of [-1.98,1.85])prism(p('bois-sombre'),[[-1.59,2.526,z],[1.30,2.526,z],[1.30,3.015,z],[-1.59,2.646,z]],[0,0,.13]);
    b('ossature',-1.60,2.527,-1.85,-1.46,2.65,1.85);
    b('bois-gris',1.18,2.736,-1.85,1.31,3.01,1.85);
    const roof=[[-1.88,2.61,-2.14],[1.55,3.04,-2.14],[1.55,3.13,-2.14],[-1.88,2.70,-2.14]];
    prism(p('toiture'),roof,[0,0,4.28]);
    if(!loin){for(let i=0;i<19;i++){const z=-2.09+i*.23;t('toiture',[-1.87,2.715,z],[1.54,3.144,z],.024,.027);}
      for(const z of [-2.10,2.10])t('bois-sombre',[-1.92,2.65,z],[1.60,3.08,z],.10,.15);}
    b('bois-sombre',1.52,2.94,-2.13,1.64,3.12,2.13);
    b('bois-sombre',-1.96,2.56,-2.13,-1.88,2.71,2.13);
    // Auvent 8 lés alternés, légèrement affaissés entre les tubes.
    const bandes=8,prof=loin?[[1.43,2.76],[2.79,2.29]]:[[1.43,2.76],[1.73,2.635],[2.08,2.48],[2.43,2.36],[2.79,2.29]];
    for(let i=0;i<bandes;i++){const z=-2.11+i*4.22/bandes,Z=z+4.22/bandes-.0006,k=i%2?'toile-ecrue':'toile-rouge';toile(p(k),z,Z,prof);
      if(loin)b(k,2.791,2.115,z,2.81,2.29,Z);
      else prism(p(k),[[2.791,2.29,z],[2.791,2.29,Z],[2.791,2.16,Z],[2.791,2.105,z+(Z-z)*.72],[2.791,2.105,z+(Z-z)*.28],[2.791,2.16,z]],[.018,0,0]);
    }
    for(const z of [-2.03,2.03]){b('ossature',2.62,0,z-.045,2.71,2.19,z+.045,loin?0:.006);t('metal',[1.37,2.60,z],[2.66,2.17,z],.045,.045);
      if(!loin)t('ossature',[2.66,1.97,z],[2.31,2.27,z],.055,.055);}
    t('metal',[2.76,2.245,-2.11],[2.76,2.245,2.11],.038,.038);
    // Étagères profondes et casiers, visibles dans l'ouverture.
    for(const y of [.91,1.42,2.13]){b('bois-sombre',-1.42,y,-1.68,-.93,y+.055,1.68);}
    if(!loin){for(const z of [-1.60,0,1.60])b('ossature',-1.43,.20,z-.026,-1.35,2.17,z+.026);
      for(let i=0;i<12;i++){const z=-1.51+(i%6)*.52+.06*(r()-.5),y=i<6? .965:1.475,x=-1.015+.05*(r()-.5),h=.20+.07*r();lathe(p('bouteilles'),x,z,[[y,.039],[y+h*.66,.042],[y+h*.83,.020],[y+h,.018]],6);lathe(p('capsules'),x,z,[[y+h+.002,.021],[y+h+.023,.021]],6);}}
    if(loin)for(const z of [-1.25,-.4,.4,1.25])b('bouteilles',-1.15,1.475,z,-1.07,1.73,z+.075);
    // Caisses à claire-voie : deux près du comptoir, une pile latérale.
    function caisse(x,y,z,w,d,h){if(loin){b('caisses',x,y,z,x+w,y+h,z+d);return;}
      b('caisses',x,y,z,x+w,y+.045,z+d,.004);
      for(let j=0;j<3;j++){const Y=y+.055+j*(h-.055)/3,H=Y+(h-.055)/3-.012;
        b('caisses',x,Y,z,x+.028,H,z+d);b('caisses',x+w-.028,Y,z,x+w,H,z+d);
        b('bois-clair',x+.033,Y,z,x+w-.033,H,z+.028);b('bois-clair',x+.033,Y,z+d-.028,x+w-.033,H,z+d);}
      for(const X of [x+.008,x+w-.053])for(const Z of [z+.032,z+d-.077])b('bois-sombre',X,y+.047,Z,X+.045,y+h+.006,Z+.045,.003);}
    caisse(1.70,0,-1.76,.48,.66,.37);caisse(1.73,.377,-1.72,.45,.57,.31);
    caisse(1.72,0,1.08,.53,.69,.38);caisse(.92,1.12,1.10,.42,.55,.19);
    if(!loin)for(let i=0;i<6;i++){const x=1.84+(i%2)*.16,z=1.22+Math.floor(i/2)*.18;lathe(p('bouteilles'),x,z,[[.048,.043],[.32,.043],[.37,.021],[.42,.019]],5);}
    // Guirlande sous l'auvent : douilles sombres, verre ambré, câble tendu.
    const nb=loin?4:8,points=Array.from({length:nb},(_,i)=>{const z=-1.81+i*3.62/(nb-1);return[2.66+.025*(r()-.5),2.14-.055*(1-(z/1.82)**2),z];});
    for(let i=0;i<nb;i++){const [x,y,z]=points[i];
      b('metal',x-.025,y-.073,z-.025,x+.025,y,z+.025);
      lathe(p('ampoules'),x,z,loin?[[y-.182,.018],[y-.126,.050],[y-.077,.023]]:[[y-.187,.012],[y-.175,.036],[y-.142,.049],[y-.111,.040],[y-.076,.022]],loin?4:9);
      if(!loin&&i<nb-1)t('ossature',[x,y+.008,z],add(points[i+1],[0,.008,0]),.014,.014);}
    if(!loin){for(const i of [0,nb-1])t('ossature',add(points[i],[0,.008,0]),[2.76,2.245,i===0?-2.03:2.03],.014,.014);
      // Gobelets empilés et petite caisse de service, sans marquage.
      b('metal',1.0,1.116,-1.23,1.34,1.265,-.82,.012);
      b('ossature',1.02,1.265,-1.20,1.32,1.284,-.85,.008);
      for(let i=0;i<4;i++){const z=-.34+i*.13;lathe(p('toile-ecrue'),1.14,z,[[1.116,.034],[1.211,.045],[1.22,.047]],6);}}
    // Grain en relief très discret : éclats et stries irréguliers, sans texture.
    if(!loin){for(let i=0;i<38;i++){const y=.17+r()*.80,z=-1.72+r()*3.36,L=.035+.11*r(),H=.003+.005*r();
      b('patine',1.321,y,z,1.323,y+H,Math.min(z+L,1.785));}
      for(const s of [-1,1])for(let i=0;i<17;i++){const x=-1.40+r()*2.49,y=.18+r()*2.28,L=.035+.17*r(),z=s>0?1.9805:-1.983;
        b('patine',x,y,z,Math.min(x+L,1.18),y+.003+.004*r(),z+.002);}
      for(let i=0;i<14;i++){const z=-1.68+i*.24,y=.21+.014*r();b('metal',1.325,y,z,1.333,y+.009,z+.012);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
