(function(B){'use strict';B.poste=B.poste||{};
  // Hélicoptère utilitaire léger, x avant, y haut, z droite. Peinture entretenue mais vécue.
  const N='helicoptere-fin-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={rouge:[16,[.39,.025,.018]],creme:[16,[.72,.62,.50]],bulle:[16,[.040,.065,.078]],joint:[7.25,[.018,.021,.022]],treillis:[17,[.30,.025,.019]],moteur:[7,[.047,.048,.045]],acier:[1.125,[.34,.29,.25]],patins:[17,[.064,.067,.067]],rotor:[17,[.053,.055,.057]],bout:[17,[.66,.59,.47]],anticouple:[17,[.13,.14,.14]],poussiere:[18.125,[.24,.17,.105]],eclats:[1.125,[.28,.25,.21]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque primitive est fermée ; les normales sont pondérées par angle, sauf plis francs.
  function mesh(p,V,F){const c=V[0],adj=V.map(()=>[]);let vol=0;
    for(const [a,b,d] of F)vol+=dot(sub(V[a],c),cross(sub(V[b],c),sub(V[d],c)));
    const fs=F.map(f=>{let [a,b,d]=f;if(vol<0)[b,d]=[d,b];const n=unit(cross(sub(V[b],V[a]),sub(V[d],V[a]))),ids=[a,b,d];
      for(let j=0;j<3;j++){const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);adj[i].push([n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);}return [ids,n];});
    for(const [ids,n] of fs)p.tri.push([...ids.map(i=>V[i]),...ids.map(i=>unit(adj[i].reduce((s,[v,a])=>dot(v,n)>.55?add(s,mul(v,a)):s,[0,0,0])))]);}
  // Tube circulaire ou elliptique, bords arrondis par interpolation des normales.
  function tube(p,a,b,r,s,n,ratio=1){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u),V=[],F=[];a=add(a,mul(w,.0004));b=add(b,mul(w,-.0004));
    for(let k=0;k<2;k++)for(let i=0;i<n;i++){const t=TAU*i/n,rr=k?s:r;V.push(add(k?b:a,add(mul(u,rr*Math.cos(t)),mul(v,rr*ratio*Math.sin(t)))));}
    for(let i=0;i<n;i++){let j=(i+1)%n;F.push([i,j,n+j],[i,n+j,n+i]);}for(let i=1;i<n-1;i++)F.push([0,i+1,i],[n,n+i,n+i+1]);mesh(p,V,F);}
  function box(p,c,d){const V=[];for(let i=0;i<8;i++)V.push(c.map((v,j)=>v+((i>>j)&1?.5:-.5)*d[j]));mesh(p,V,[[0,2,3],[0,3,1],[4,5,7],[4,7,6],[0,1,5],[0,5,4],[2,6,7],[2,7,3],[0,4,6],[0,6,2],[1,3,7],[1,7,5]]);}
  // Coque fermée en quartiers : section elliptique, les plans de séparation sont internes.
  // Profil x : nez rond, verrière pleine, rétrécissement vers le moteur.
  const profil=[[-.05,1.48,0,0,0],[.10,1.48,.45,.53,.30],[.38,1.47,.74,.83,.44],[.78,1.45,.90,1.00,.58],[1.25,1.43,.98,1.03,.66],[1.70,1.42,.94,.98,.63],[2.08,1.40,.79,.83,.53],[2.38,1.38,.54,.56,.38],[2.55,1.37,.27,.27,.19],[2.60,1.37,0,0,0]];
  function coque(p,prof,t0,t1,n){const V=[],F=[],r=[];for(const [x,y,z,haut,bas] of prof){if(z===0){r.push([V.length]);V.push([x,y,0]);continue;}const row=[];for(let i=0;i<=n;i++){const t=t0+(t1-t0)*i/n,ss=Math.sin(t);row.push(V.length);V.push([x,y+(ss>=0?haut:bas)*ss,z*Math.cos(t)]);}r.push(row);}
    for(let k=0;k<r.length-1;k++){const a=r[k],b=r[k+1];for(let j=0;j<n;j++){if(a.length===1)F.push([a[0],b[j],b[j+1]]);else if(b.length===1)F.push([a[j],b[0],a[j+1]]);else F.push([a[j],b[j],b[j+1]],[a[j],b[j+1],a[j+1]]);}if(a.length===1)F.push([a[0],b[n],b[0]]);else if(b.length===1)F.push([a[0],a[n],b[0]]);else F.push([a[0],a[n],b[n]],[a[0],b[n],b[0]]);}
    mesh(p,V,F);}
  // Profil d'une pale, épaisseur réelle et léger vrillage. Aucun disque de flou.
  function pale(p,a,b,chord,thick,twist){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w)),v=cross(w,u);const V=[],F=[];for(let k=0;k<2;k++){const theta=k?twist:0,uu=add(mul(u,Math.cos(theta)),mul(v,Math.sin(theta))),vv=cross(w,uu),cc=k?b:a;const c=k?chord*.84:chord;for(const [j,l] of [[-.5,0],[-.32,.5],[.28,.35],[.5,0],[.25,-.28],[-.32,-.4]])V.push(add(cc,add(mul(uu,j*c),mul(vv,l*thick))));}for(let i=0;i<6;i++){let j=(i+1)%6;F.push([i,j,6+j],[i,6+j,6+i]);}for(let i=1;i<5;i++)F.push([0,i+1,i],[6,6+i,6+i+1]);mesh(p,V,F);}
  B.poste[N]={placement:{recul:[14,30],pas:65,souplesse:0,rayon:6.5,raccord:0},creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],m={};const P=k=>m[k]||(pieces.push(m[k]={nom:'poste-'+N+'-'+k,tri:[],mat:palette[k][0],couleur:palette[k][1].slice(),groupe:N}),m[k]);const s=loin?3:8;
    const T=(k,a,b,rr,rr2=rr,n=s)=>tube(P(k),a,b,rr,rr2,n);
    const prof=loin?profil.filter((_,i)=>[0,2,4,6,9].includes(i)):profil.flatMap((a,i)=>{if(i===profil.length-1)return [a];const b=profil[i+1],p=profil[Math.max(0,i-1)],q=profil[Math.min(profil.length-1,i+2)];return [a,a.map((v,j)=>j===0?(v+b[j])*.5:Math.max(0,(9*(v+b[j])-p[j]-q[j])/16))];});
    coque(P('bulle'),prof,0,Math.PI,loin?6:18);
    coque(P('rouge'),prof,Math.PI,Math.PI*1.24,loin?2:6);
    coque(P('creme'),prof,Math.PI*1.24,Math.PI*1.76,loin?3:10);
    coque(P('rouge'),prof,Math.PI*1.76,TAU,loin?2:6);
    // Jonc de verrière, cadre arrière et arceau de séparation des vitrages.
    for(const z of [-1,1]){for(let i=1;i<prof.length;i++){const a=prof[i-1],b=prof[i];T('joint',[a[0],a[1],z*a[2]],[b[0],b[1],z*b[2]],.019,.019,loin?3:4);}}
    const arc=(k,x,y,rz,ry,radius,n)=>{let a=[x,y,rz];for(let i=1;i<=n;i++){const t=Math.PI*i/n,b=[x,y+ry*Math.sin(t),rz*Math.cos(t)];T(k,a,b,radius,radius,loin?3:5);a=b;}};
    arc('creme',.38,1.47,.747,.837,.032,loin?3:18);arc('joint',1.25,1.43,.985,1.038,.019,loin?3:18);
    // Berceau moteur, bloc, transmission, échappement, réservoirs latéraux.
    T('moteur',[-1.60,1.53,0],[.22,1.53,0],.32,.36,loin?6:16);
    T('creme',[-1.55,2.01,0],[.22,2.05,0],.25,.33,loin?5:12);
    if(!loin){T('creme',[-1.69,2.01,0],[-1.55,2.01,0],.13,.25,12);T('creme',[.22,2.05,0],[.38,1.98,0],.33,.25,12);for(let i=0;i<5;i++)box(P('joint'),[-1.30+i*.16,2.13,.28],[.052,.065,.016]);} 
    for(const z of [-1,1]){T('rouge',[-1.58,1.31,z*.51],[.32,1.32,z*.58],.19,.21,loin?5:12);if(!loin){T('rouge',[-1.72,1.31,z*.51],[-1.58,1.31,z*.51],.10,.19,10);T('rouge',[.32,1.32,z*.58],[.43,1.32,z*.58],.21,.13,10);}T('acier',[-1.42,1.77,z*.38],[-1.83,1.67,z*.64],.074,.065,loin?3:10);
      if(!loin)for(let i=0;i<5;i++)T('moteur',[-1.30+i*.23,1.40,z*.39],[-1.30+i*.23,1.74,z*.46],.075,.075,8);}
    T('acier',[-.78,1.85,0],[-.78,2.99,0],.115,.085,loin?5:16);
    T('moteur',[-.78,2.58,0],[-.78,2.81,0],.20,.14,loin?5:12);
    // Poutre triangulaire ouverte. Montants, diagonales alternées, longerons continus.
    const xs=loin?[-1.40,-3.50,-5.30,-6.18]:[-1.40,-2.14,-2.91,-3.66,-4.41,-5.15,-5.72,-6.18];
    const nodes=xs.map(x=>{const t=(-x-1.4)/4.78,w=.50*(1-t)+.115*t,h=.65*(1-t)+.18*t,y=1.41+.36*t;return [[x,y+h,0],[x,y,-w],[x,y,w]];});
    for(let i=0;i<nodes.length-1;i++){const a=nodes[i],b=nodes[i+1];for(let j=0;j<3;j++){T('treillis',a[j],b[j],.047,.037);T('treillis',a[j],a[(j+1)%3],.032,.032);T('treillis',a[j],b[(j+(i%2?1:2))%3],.028,.025);}}
    const end=nodes[nodes.length-1];for(let j=0;j<3;j++)T('treillis',end[j],end[(j+1)%3],.033);
    T('acier',[-1.56,1.92,0],[-6.18,1.95,0],.026,.018,loin?3:6);
    // Empennage mince, queue à 9 m exactement, rotor anticouple indépendant.
    pale(P('creme'),[-6.14,1.63,0],[-6.20,2.48,0],.49,.085,.03);
    pale(P('creme'),[-4.87,1.78,-.77],[-4.87,1.78,.77],.43,.09,0);
    T('acier',[-6.02,1.95,-.20],[-6.02,1.95,.28],.09,.075,loin?4:12);
    for(const sign of [-1,1])pale(P('anticouple'),[-6.02,1.95+sign*.09,.30],[-6.02,1.95+sign*.69,.30],.155,.035,sign*.08);
    // Patins tubulaires : segment posé au sol et spatule courbe relevée.
    for(const z of [-1,1]){const k=z*.98,rail=[[-1.70,.052,k],[-1.48,.052,k],[1.62,.052,k],[1.98,.11,k],[2.16,.27,k]];for(let i=0;i<rail.length-1;i++)T('patins',rail[i],rail[i+1],.052,.052,loin?4:12);
      for(const x of [-.92,1.12]){T('acier',[x,.10,k],[x,.69,z*.53],.058,.047,loin?4:10);T('patins',[x,.69,z*.53],[x,x<0?1.18:.91,z*.42],.060,.047);if(x<0)T('patins',[x,1.14,z*.42],[.55,.93,z*.42],.060,.047,loin?3:8);}
      if(!loin){T('patins',[-.35,.27,k], [.30,.27,k],.022,.022,6);T('acier',[-.35,.27,k],[-.41,1.04,z*.48],.018,.018,6);T('acier',[.30,.27,k],[.38,.82,z*.47],.018,.018,6);}}
    // Rotor bipale, orienté principalement transversalement, tips crème légèrement usés.
    const h=[-.78,3.04,0],az=.13+.08*(r()-.5),d=[Math.sin(az),0,Math.cos(az)];T('acier',[-.78,2.97,0],[-.78,3.12,0],.19,.15,loin?5:16);
    for(const sign of [-1,1]){const pos=(t,y=0)=>add(h,add(mul(d,t*sign),[0,y,0]));T('acier',pos(.08),pos(.48),.060,.047,loin?3:10);pale(P('rotor'),pos(.44),pos(4.10,-.075),.255,.048,sign*.07);pale(P('bout'),pos(4.10,-.075),pos(4.50,-.09),.214,.038,sign*.07);}
    if(!loin){for(const z of [-1,1])box(P('joint'),[1.21,1.29,z*.958],[.105,.019,.018]);} 
    if(!loin){ // Poussière et éclats discontinus, ancrés à la bande latérale, pas de texte.
      for(const z of [-1,1])for(let i=0;i<13;i++){const q=4+r()*10,j=Math.floor(q),t=q-j,a=prof[j],b=prof[j+1],x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,rz=a[2]+(b[2]-a[2])*t,bas=a[4]+(b[4]-a[4])*t,ang=.22+r()*.43;const c=[x,y-bas*Math.sin(ang),z*(rz*Math.cos(ang)+.003)];const l=.010+r()*.022;box(P(i%5?'poussiere':'eclats'),c,[l,.004+r()*.005,.007]);}
      for(const z of [-1,1])for(let i=0;i<5;i++)T('eclats',[-1.44+i*.24,1.92,z*.17],[-1.42+i*.24,1.92,z*.17],.015,.015,5);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
