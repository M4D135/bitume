(function(B){'use strict';B.poste=B.poste||{};
  // Frein de compétition, axe de roue Z, centre du disque à y=0,14 m.
  const NOM='disque-etrier-d', TAU=2*Math.PI, Y=.14;
  const palette={piste:[1.125,[.29,.275,.25]],ailettes:[7,[.079,.066,.055]],bol:[1.125,[.115,.12,.125]],
    etrier:[17,[.43,.272,.091]],pistons:[1.125,[.36,.245,.097]],plaquettes:[7,[.064,.049,.038]],
    vis:[1.25,[.32,.30,.27]],durite:[7.25,[.045,.047,.049]],tresse:[1.125,[.23,.235,.22]],
    poussiere:[18.125,[.21,.145,.072]],eclats:[1.125,[.37,.35,.30]],usure:[1.125,[.16,.145,.131]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)),mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const xyz=(r,a,z)=>[r*Math.cos(a),Y+r*Math.sin(a),z];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 603;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  function tri(p,a,b,c,na,nb=na,nc=na){const f=cross(sub(b,a),sub(c,a));if(dot(f,add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);else p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  function flat(p,a,b,c,d,centre){let n=unit(cross(sub(b,a),sub(c,a)));if(dot(n,sub(a,centre))<0)n=mul(n,-1);quad(p,a,b,c,d,n);}
  // Profil de révolution fermé. Normales séparées aux plis, lissées autour de l'axe.
  function tour(p,cx,cy,profil,n,phase=0){const t=profil.map(([r,z])=>Array.from({length:n},(_,i)=>[cx+r*Math.cos(phase+i*TAU/n),cy+r*Math.sin(phase+i*TAU/n),z]));
    for(let k=0;k<profil.length;k++){const l=(k+1)%profil.length,dr=profil[l][0]-profil[k][0],dz=profil[l][1]-profil[k][1];
      for(let i=0;i<n;i++){const j=(i+1)%n,normal=i=>{const a=phase+i*TAU/n;return unit([dz*Math.cos(a),dz*Math.sin(a),-dr]);};const ni=normal(i),nj=normal(j);quad(p,t[k][i],t[k][j],t[l][j],t[l][i],ni,nj,nj,ni);}}
  }
  // Cylindre plein avec faces planes, paroi lissée.
  function cyl(p,x,y,z0,z1,r,n,phase=0,biseau=0){const profil=biseau>0?[[r,z0],[r,z1-.003],[r*.79,z1]]:biseau<0?[[r*.79,z0],[r,z0+.003],[r,z1]]:[[r,z0],[r,z1]];
    const rings=profil.map(([r,z])=>Array.from({length:n},(_,i)=>[x+r*Math.cos(phase+i*TAU/n),y+r*Math.sin(phase+i*TAU/n),z]));
    const a=rings[0],b=rings[rings.length-1];for(let i=0;i<n;i++){const j=(i+1)%n;for(let k=0;k<rings.length-1;k++){const dr=profil[k+1][0]-profil[k][0],dz=profil[k+1][1]-profil[k][1],nn=i=>unit([dz*Math.cos(phase+i*TAU/n),dz*Math.sin(phase+i*TAU/n),-dr]);quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],nn(i),nn(j),nn(j),nn(i));}if(i>0&&i<n-1){tri(p,a[0],a[i],a[j],[0,0,-1]);tri(p,b[0],b[i],b[j],[0,0,1]);}}}
  // Traces de balayage des plaquettes, véritables rubans courbes et très minces.
  function trace(p,rr,a,da,s,largeur){const profil=[[rr,.01301],[rr+largeur,.01301],[rr+largeur,.01312],[rr,.01312]],n=4;
    const t=Array.from({length:n+1},(_,i)=>profil.map(([r,z])=>xyz(r,a+da*i/n,s*z)));
    for(let i=0;i<n;i++)for(let k=0;k<4;k++){const l=(k+1)%4,angle=a+da*(i+.5)/n;const normal=k===0?[0,0,-s]:k===2?[0,0,s]:[Math.cos(angle)*(k===1?1:-1),Math.sin(angle)*(k===1?1:-1),0];quad(p,t[i][k],t[i+1][k],t[i+1][l],t[i][l],normal);}
    for(const i of [0,n]){const angle=a+da*i/n,d=i===0?-1:1;quad(p,t[i][0],t[i][1],t[i][2],t[i][3],[-Math.sin(angle)*d,Math.cos(angle)*d,0]);}}

  function prisme(p,xy,z0,z1,biseau=0){const cx=xy.reduce((s,v)=>s+v[0],0)/xy.length,cy=xy.reduce((s,v)=>s+v[1],0)/xy.length,n=xy.length;
    const anneau=(z,s)=>xy.map(([x,y])=>[cx+(x-cx)*s,cy+(y-cy)*s,z]);const rings=biseau?[anneau(z0,.91),anneau(z0+biseau,1),anneau(z1-biseau,1),anneau(z1,.91)]:[anneau(z0,1),anneau(z1,1)];
    const centre=[cx,cy,(z0+z1)/2];for(let i=0;i<n;i++){const j=(i+1)%n;for(let k=0;k<rings.length-1;k++)flat(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],centre);if(i>0&&i<n-1){tri(p,rings[0][0],rings[0][i],rings[0][j],[0,0,-1]);const r=rings[rings.length-1];tri(p,r[0],r[i],r[j],[0,0,1]);}}
  }
  function boite(p,x0,x1,y0,y1,z0,z1){prisme(p,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z0,z1);}
  // Chaque secteur constitue une maille continue : perçage traversant ou sillon
  // oblique à fond réel. Aucun disque noir plaqué sur la surface.
  function joue(p,z0,z1,loin,phase){const n=loin?12:20,m=loin?1:3,N=n*m,ri=.073,ro=.14;
    const ring=(r,z)=>Array.from({length:N},(_,i)=>xyz(r,i*TAU/N,z));const il=ring(ri,z0),ol=ring(ro,z0),ih=ring(ri,z1),oh=ring(ro,z1);
    function contour(I,O,k){const v=[I[k*m]];for(let s=0;s<=m;s++)v.push(O[(k*m+s)%N]);for(let s=m;s>0;s--)v.push(I[(k*m+s)%N]);return v;}
    const surface=(I,O,k,nz)=>{for(let s=0;s<m;s++){const i=(k*m+s)%N,j=(i+1)%N;quad(p,I[i],O[i],O[j],I[j],[0,0,nz]);}};
    const cerne=(v,c,rx,ry,z,rot)=>{const dx=v[0][0]-c[0],dy=v[0][1]-c[1],co=Math.cos(rot),si=Math.sin(rot),a=Math.atan2((-dx*si+dy*co)/ry,(dx*co+dy*si)/rx);return v.map((_,i)=>{const t=a+i*TAU/v.length,u=rx*Math.cos(t),w=ry*Math.sin(t);return[c[0]+u*co-w*si,c[1]+u*si+w*co,z];});};
    function bord(v,h,nz){for(let i=0;i<v.length;i++){const j=(i+1)%v.length;quad(p,v[i],v[j],h[j],h[i],[0,0,nz]);}}
    function paroi(a,b,c,rx,ry,rot){const normal=q=>{const dx=q[0]-c[0],dy=q[1]-c[1],co=Math.cos(rot),si=Math.sin(rot),u=(dx*co+dy*si)/(rx*rx),v=(-dx*si+dy*co)/(ry*ry);return unit([-u*co+v*si,-u*si-v*co,0]);};for(let i=0;i<a.length;i++){const j=(i+1)%a.length;if(rx===ry)quad(p,a[i],a[j],b[j],b[i],normal(a[i]),normal(a[j]),normal(b[j]),normal(b[i]));else{const e=sub(a[j],a[i]),n=unit([-e[1],e[0],0]);quad(p,a[i],a[j],b[j],b[i],n);}}}
    for(let k=0;k<n;k++){const type=loin?(k%4===0?1:k===2?2:0):(k%2===0?1:k%4===1?2:0),angle=(k+.5)*TAU/n;
      if(!type){surface(il,ol,k,-1);surface(ih,oh,k,1);continue;}
      const a=contour(il,ol,k),b=contour(ih,oh,k),c=xyz(type===1?.108+.009*Math.sin(k*1.77+phase):.109,angle,0);
      const rx=type===1?(loin?.0052:.0048):.0175,ry=type===1?rx:.0021,rot=angle+.38;
      if(type===1){const h=cerne(a,c,rx,ry,z0,rot),g=cerne(b,c,rx,ry,z1,rot);bord(a,h,-1);bord(b,g,1);paroi(h,g,c,rx,ry,rot);}
      else{const avant=z1>0,ext=avant?b:a,z=avant?z1:z0,s=avant?1:-1;surface(avant?il:ih,avant?ol:oh,k,-s);const h=cerne(ext,c,rx,ry,z,rot),g=h.map(q=>[q[0],q[1],z-s*.0014]);bord(ext,h,s);paroi(h,g,c,rx,ry,rot);for(let i=1;i<g.length-1;i++)tri(p,g[0],g[i],g[i+1],[0,0,s]);}
    }
    for(let i=0;i<N;i++){const j=(i+1)%N,rad=(i,s)=>[s*Math.cos(i*TAU/N),s*Math.sin(i*TAU/N),0];for(const [a,b,s] of [[il,ih,-1],[ol,oh,1]])quad(p,a[i],a[j],b[j],b[i],rad(i,s),rad(j,s),rad(j,s),rad(i,s));}
  }
  // Flexible et fils hélicoïdaux, tangentes continues sans billboard.
  function tube(p,pts,r,n){const rings=[],norm=[];let precedent;for(let k=0;k<pts.length;k++){const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)])),u=unit(precedent?sub(precedent,mul(w,dot(precedent,w))):cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0])),v=cross(w,u);precedent=u;const ns=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(i*TAU/n)),mul(v,Math.sin(i*TAU/n))));norm.push(ns);rings.push(ns.map(q=>add(pts[k],mul(q,r))));}
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],norm[k][i],norm[k][j],norm[k+1][j],norm[k+1][i]);}
    for(const k of [0,pts.length-1]){const r=rings[k],w=unit(sub(pts[k],pts[k===0?1:k-1]));for(let i=1;i<n-1;i++)tri(p,r[0],r[i],r[i+1],w);}}
  const courbe=t=>{const a=[.151,.199,.025],b=[.159,.247,.043],c=[.209,.237,.066],d=[.204,.185,.074];return add(add(mul(a,(1-t)**3),mul(b,3*t*(1-t)**2)),add(mul(c,3*t*t*(1-t)),mul(d,t**3)));};
  B.poste[NOM]={placement:{recul:[0,0],pas:1,souplesse:0,rayon:.24,raccord:0},creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),phase=r()*TAU,pieces=[],cache={};
    const p=k=>{if(!cache[k]){const [mat,couleur]=palette[k];cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];};
    joue(p('piste'),-.013,-.007,loin,phase);joue(p('piste'),.007,.013,loin,phase);
    // Bol à chapeau, alésage débouchant et épaulement de montage.
    tour(p('bol'),0,Y,loin?[[.023,-.014],[.074,-.014],[.074,.013],[.048,.032],[.023,.032]]:[[.023,-.014],[.074,-.014],[.075,-.009],[.074,.012],[.060,.016],[.048,.031],[.025,.032],[.023,.030]],loin?12:36);
    const nv=loin?4:18;for(let i=0;i<nv;i++){const a=i*TAU/nv,xy=[[.077,a],[.136,a+.16],[.136,a+.19],[.077,a+.055]].map(([r,t])=>xyz(r,t,0).slice(0,2));prisme(p('ailettes'),xy,-.007,.007);}
    if(!loin)for(let i=0;i<5;i++){const a=(i+.1)*TAU/5,x=.038*Math.cos(a),y=Y+.038*Math.sin(a);cyl(p('vis'),x,y,.031,.036,.006,6,a);}
    // Fonderie en deux moitiés, dégagement au-dessus de la piste ; quatre pistons.
    const xy=(loin?[[.103,-.052],[.133,-.067],[.166,-.042],[.166,.042],[.133,.067],[.103,.052]]:[[.103,-.052],[.113,-.061],[.132,-.068],[.151,-.060],[.164,-.044],[.169,-.022],[.169,.022],[.164,.044],[.151,.060],[.132,.068],[.113,.061],[.103,.052]]).map(([x,y])=>[x,y+Y]);
    for(const s of [-1,1]){prisme(p('etrier'),xy,s<0?-.036:.019,s<0?-.019:.036,loin?0:.003);if(!loin)boite(p('plaquettes'),.099,.139,Y-.046,Y+.046,s<0?-.019:.0135,s<0?-.0135:.019);for(const y of [Y-.031,Y+.031])cyl(p('pistons'),.134,y,s<0?-.044:.035,s<0?-.035:.044,.017,loin?4:10,0,loin?0:s);}
    for(const y of [Y-.045,Y+.045])boite(p('etrier'),.142,.161,y-.008,y+.008,-.020,.020);
    if(!loin){for(const s of [-1,1])for(const y of [Y-.052,Y+.052])cyl(p('vis'),.148,y,s<0?-.039:.035,s<0?-.035:.039,.0042,6);}
    const nh=loin?4:12,pts=Array.from({length:nh+1},(_,i)=>courbe(i/nh));tube(p('durite'),pts,.0037,loin?3:8);
    if(!loin){for(const s of [-1,1])for(let f=0;f<2;f++){const pts=[];for(let i=0;i<=22;i++){const t=i/22,c=courbe(t),w=unit(sub(courbe(Math.min(1,t+.001)),courbe(Math.max(0,t-.001)))),u=unit(cross(w,[0,0,1])),v=cross(w,u),a=s*t*TAU*4+f*Math.PI;pts.push(add(c,add(mul(u,.00375*Math.cos(a)),mul(v,.00375*Math.sin(a)))));}tube(p('tresse'),pts,.00040,3);}
      // Usure discrète : rayures circulaires hors perçages, éclats sur les bords.
      for(const s of [-1,1])for(let k=0;k<3;k++){const a=r()*TAU,rr=k===0?.077+.002*r():k===1?.133+.001*r():.136+.001*r();trace(p('usure'),rr,a,.65+.4*r(),s,.00055+.0002*r());}
      for(const [a,b] of [[0,.09],[.91,1]])tube(p('vis'),[courbe(a),courbe(b)],.0052,6);
      for(let k=0;k<8;k++){const x=.155+.006*r(),y=Y+(r()-.5)*.064,z=.03602,dx=.0009+.0016*r(),dy=.0004+.0009*r();prisme(p(k%3?'poussiere':'eclats'),[[x,y],[x+dx,y+.0003],[x+dx*.5,y+dy]],z-.00015,z);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
