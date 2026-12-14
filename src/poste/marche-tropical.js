(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a));
  const palette={bois:[26,[.19,.095,.037]],tole:[1.125,[.38,.42,.41]],rouille:[18.125,[.24,.075,.026]],bache:[29.125,[.035,.16,.22]],osier:[26,[.36,.22,.093]],banane:[18.125,[.78,.53,.065]],vert:[18.125,[.11,.25,.033]],orange:[18.125,[.75,.22,.035]],rouge:[18.125,[.46,.045,.025]],gomme:[7.25,[.026,.028,.027]],carrosserie:[17,[.052,.32,.28]],selle:[28,[.043,.035,.027]],chrome:[1.25,[.48,.49,.48]],ivoire:[7.375,[.70,.66,.48]]};
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 142;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque quad est orienté par sa normale de référence. Les surfaces courbes
  // partagent les normales de leurs sommets, les arêtes de menuiserie restent nettes.
  function tri(p,a,b,c,na,nb,nc){const f=cross(sub(b,a),sub(c,a));if(dot(f,add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);else p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb=na,nc=na,nd=na){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  function box(p,c,s,angle=0){const u=[Math.cos(angle),0,Math.sin(angle)],v=[0,1,0],w=[-Math.sin(angle),0,Math.cos(angle)],ax=[u,v,w],pts=[];for(let i=0;i<8;i++){let q=c.slice();for(let j=0;j<3;j++)q=add(q,mul(ax[j],s[j]/2*(i&(1<<j)?1:-1)));pts.push(q);}for(let k=0;k<3;k++)for(const e of [-1,1]){const n=mul(ax[k],e),a=1<<((k+1)%3),b=1<<((k+2)%3),m=e>0?1<<k:0;quad(p,pts[m],pts[m|a],pts[m|a|b],pts[m|b],n);}}
  function frame(a,b){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0]));return [u,cross(w,u),w];}
  function rod(p,a,b,r1,r2,n){const [u,v,w]=frame(a,b),slope=(r1-r2)/Math.hypot(...sub(b,a));const rings=[[],[]],ns=[];for(let i=0;i<n;i++){const t=TAU*i/n,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));rings[0].push(add(a,mul(d,r1)));rings[1].push(add(b,mul(d,r2)));ns.push(unit(add(d,mul(w,slope))));}for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[0][i],rings[0][j],rings[1][j],rings[1][i],ns[i],ns[j],ns[j],ns[i]);tri(p,a,rings[0][j],rings[0][i],mul(w,-1),mul(w,-1),mul(w,-1));tri(p,b,rings[1][i],rings[1][j],w,w,w);}}
  function fruit(p,c,r,n,m,az=0){const co=Math.cos(az),si=Math.sin(az),rot=([x,y,z])=>[x*co-z*si,y,x*si+z*co],rings=[],norms=[];for(let j=1;j<m;j++){const h=Math.PI*j/m,rr=[],nn=[];for(let i=0;i<n;i++){const t=TAU*i/n,d=[Math.sin(h)*Math.cos(t),Math.cos(h),Math.sin(h)*Math.sin(t)];rr.push(add(c,rot(d.map((v,k)=>v*r[k]))));nn.push(unit(rot(d.map((v,k)=>v/r[k]))));}rings.push(rr);norms.push(nn);}const top=add(c,[0,r[1],0]),bottom=sub(c,[0,r[1],0]);for(let i=0;i<n;i++){const j=(i+1)%n;tri(p,top,rings[0][i],rings[0][j],[0,1,0],norms[0][i],norms[0][j]);for(let k=0;k<rings.length-1;k++)quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],norms[k][i],norms[k][j],norms[k+1][j],norms[k+1][i]);const k=rings.length-1;tri(p,bottom,rings[k][j],rings[k][i],[0,-1,0],norms[k][j],norms[k][i]);}}
  // Tube courbé à section variable, extrémités fermées : bananes en doigts distincts.
  function banana(p,c,az,n,m,scale){const u=[Math.cos(az),0,Math.sin(az)],v=[-u[2],0,u[0]],rings=[],norms=[];for(let j=0;j<=m;j++){const t=j/m,phi=-1.05+2.10*t,dir=add(mul(u,Math.sin(phi)),[0,-Math.cos(phi),0]),center=add(c,mul(dir,.115*scale)),r=(.009+.019*Math.sin(Math.PI*t))*scale,rr=[],nn=[];for(let i=0;i<n;i++){const a=TAU*i/n,d=add(mul(dir,Math.cos(a)),mul(v,Math.sin(a)));rr.push(add(center,mul(d,r)));nn.push(d);}rings.push(rr);norms.push(nn);}for(let j=0;j<m;j++)for(let i=0;i<n;i++){const k=(i+1)%n;quad(p,rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],norms[j][i],norms[j][k],norms[j+1][k],norms[j+1][i]);}for(const j of [0,m]){const phi=j?1.05:-1.05,d=mul(add(mul(u,Math.cos(phi)),[0,Math.sin(phi),0]),j?1:-1),center=add(c,mul(add(mul(u,Math.sin(phi)),[0,-Math.cos(phi),0]),.115*scale));for(let i=0;i<n;i++)tri(p,center,rings[j][i],rings[j][(i+1)%n],d,d,d);}}
  // Anneau réellement creux : pneus, lèvres de paniers et anses.
  function torus(p,c,major,minor,n,m,axis='z'){const rs=[],ns=[];const map=axis==='y'?([x,y,z])=>[x,z,y]:a=>a;for(let i=0;i<n;i++){const t=TAU*i/n,rr=[],nn=[];for(let j=0;j<m;j++){const a=TAU*j/m,d=[Math.cos(t)*Math.cos(a),Math.sin(t)*Math.cos(a),Math.sin(a)];rr.push(add(c,map([(major+minor*Math.cos(a))*Math.cos(t),(major+minor*Math.cos(a))*Math.sin(t),minor*Math.sin(a)])));nn.push(map(d));}rs.push(rr);ns.push(nn);}for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=(i+1)%n,l=(j+1)%m;quad(p,rs[i][j],rs[k][j],rs[k][l],rs[i][l],ns[i][j],ns[k][j],ns[k][l],ns[i][l]);}}
  // Panier tronconique ouvert, double paroi avec rebord et fond, surface fermée.
  function panier(p,c,r,h,n){const prof=[[.72*r,0],[r,h],[.92*r,h],[.65*r,.025]],rs=prof.map(([radius,y])=>Array.from({length:n},(_,i)=>add(c,[radius*Math.cos(TAU*i/n),y,radius*Math.sin(TAU*i/n)])));for(let k=0;k<3;k++)for(let i=0;i<n;i++){const j=(i+1)%n,t=TAU*i/n,u=TAU*j/n,dr=prof[k+1][0]-prof[k][0],dy=prof[k+1][1]-prof[k][1],nn=a=>unit([dy*Math.cos(a),-dr,dy*Math.sin(a)]);quad(p,rs[k][i],rs[k][j],rs[k+1][j],rs[k+1][i],nn(t),nn(u),nn(u),nn(t));}for(let i=0;i<n;i++){const j=(i+1)%n;tri(p,c,rs[0][i],rs[0][j],[0,-1,0],[0,-1,0],[0,-1,0]);const a=add(c,[0,.025,0]);tri(p,a,rs[3][i],rs[3][j],[0,1,0],[0,1,0],[0,1,0]);}}
  // Tôle ou toile épaisse : panneau fermé, ondes réelles, pente et retombée.
  function sheet(p,x0,x1,z0,z1,nx,nz,height,thick,fold=0){const g=[];for(let k=0;k<2;k++){const a=[];for(let i=0;i<=nx;i++){const row=[];for(let j=0;j<=nz;j++){const x=fold&&i<nx?x0+(fold-x0)*i/(nx-1):x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz;row.push([x,height(x,z)-k*thick,z]);}a.push(row);}g.push(a);}function normal(i,j,k){const a=sub(g[k][Math.min(nx,i+1)][j],g[k][Math.max(0,i-1)][j]),b=sub(g[k][i][Math.min(nz,j+1)],g[k][i][Math.max(0,j-1)]);return mul(unit(cross(b,a)),k?-1:1);}for(let k=0;k<2;k++)for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)quad(p,g[k][i][j],g[k][i+1][j],g[k][i+1][j+1],g[k][i][j+1],normal(i,j,k),normal(i+1,j,k),normal(i+1,j+1,k),normal(i,j+1,k));for(const i of [0,nx])for(let j=0;j<nz;j++)quad(p,g[0][i][j],g[0][i][j+1],g[1][i][j+1],g[1][i][j],[i?1:-1,0,0]);for(const j of [0,nz])for(let i=0;i<nx;i++)quad(p,g[0][i][j],g[0][i+1][j],g[1][i+1][j],g[1][i][j],[0,0,j?1:-1]);}
  B.poste['marche-tropical']={placement:{recul:[2.5,8],pas:28,souplesse:0,rayon:3.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===1,r=rng(seed(o.graine)),pieces=[],parts={};
    const part=k=>{if(!parts[k]){const [mat,couleur]=palette[k];parts[k]={nom:'poste-marche-tropical-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'marche-tropical'};pieces.push(parts[k]);}return parts[k];};
    const b=(k,c,s,a)=>box(part(k),c,s,a),tube=(k,a,c,r1,r2,n)=>rod(part(k),a,c,r1,r2,n),ball=(k,c,s,n,m,a)=>fruit(part(k),c,s,n,m,a);
    // Façade côté x positif. Ossature de bois, comptoir à lattes et table basse.
    for(const x of [-.90,.70])for(const z of [-1.6,1.05])b('bois',[x,1.31,z],[.105,2.62,.105],.025*(r()-.5));
    for(const z of [-1.6,1.05])b('bois',[-.10,2.50,z],[1.84,.12,.10]);
    for(const x of [-.90,.70])b('bois',[x,2.50,-.275],[.10,.12,2.83]);
    for(const z of [-1.30,.72])for(const x of [-.44,.55])b('bois',[x,.47,z],[.075,.94,.075]);
    b('bois',[.08,.96,-.28],[1.20,.09,2.56]);
    if(!L){for(let i=0;i<9;i++)b('bois',[.57,.54,-1.45+i*.29],[.045,.76,.275]);for(let i=0;i<5;i++)b('bois',[-.47,.36,-1.30+i*.51],[.75,.055,.49]);for(const z of [-1.55,1])tube('bois',[-.89,2.05,z],[-.42,2.51,z],.032,.032,5);}
    else b('bois',[.57,.54,-.28],[.045,.76,2.44]);
    const roof=(x,z)=>2.68-.14*x+(L?0:.027*Math.cos((z+1.79)*TAU/.20));
    sheet(part('tole'),-1.10,.85,-1.79,1.24,1,L?1:60,roof,.018);
    if(!L){for(let i=0;i<9;i++){const z=-1.68+i*.32,x=-.60+.95*r();b('rouille',[x,roof(x,z)+.006,z],[.10+.16*r(),.016,.055+.025*r()]);}for(const z of [-1.68,1.13])b('tole',[-.12,2.69,z],[1.99,.022,.035]);}
    const awning=(x,z)=>2.59-.31*(x-.76)-(L?0:.10)*Math.sin(Math.PI*(x-.76)/1.15)+(L?0:.025*Math.sin(z*12));
    sheet(part('bache'),.76,L?1.91:1.96,-1.77,1.23,L?1:6,L?1:12,(x,z)=>x<=1.91?awning(x,z):awning(1.91,z)-1.9*(x-1.91),.014,L?0:1.91);
    if(!L)tube('tole',[1.90,awning(1.90,-1.70)-.025,-1.70],[1.90,awning(1.90,1.16)-.025,1.16],.015,.015,6);
    for(const z of [-1.70,1.16]){tube('tole',[.70,2.54,z],[1.90,awning(1.90,z)-.018,z],.020,.020,L?3:6);if(!L)tube('tole',[.69,1.92,z],[1.68,2.25,z],.013,.013,5);}
    // Paniers garnis au comptoir, fruits au sol et régimes suspendus.
    const baskets=[[-.25,1.005,-1.02,'orange'],[.27,1.005,-.51,'rouge'],[-.24,1.005,.12,'vert'],[.29,1.005,.70,'orange'],[.97,0,-1.47,'vert']];
    baskets.forEach(([x,y,z,k],idx)=>{const radius=idx===4?.30:.25,h=idx===4?.35:.18;panier(part('osier'),[x,y,z],radius,h,L?5:12);
      if(!L){for(let j=0;j<2;j++)torus(part('osier'),[x,y+.045+j*(h-.055)/3,z],radius*(.72+.28*(.045+j*(h-.055)/3)/h),.008,12,4,'y');}
      const num=L?2:8;for(let i=0;i<num;i++){const a=i*2.399963+r()*.35,dist=(radius-.074)*Math.sqrt(i/num),rr=.059+.018*r();ball(k,[x+Math.cos(a)*dist,y+h+.035+(i<3?.025:0),z+Math.sin(a)*dist],[rr*(k==='vert'?1.1:1),rr*(k==='vert'?1.24:.92),rr],L?4:8,L?2:4,a);}
    });
    if(!L)for(const [x,z,k] of [[.28,.08,'rouge'],[-.27,-.45,'vert']]){b('bois',[x,1.03,z],[.36,.05,.33]);for(const e of [-1,1]){b('bois',[x+e*.17,1.10,z],[.025,.12,.33]);b('bois',[x,1.10,z+e*.155],[.34,.12,.025]);}for(let j=0;j<2;j++)ball(k,[x-.075+j*.15,1.14,z],[.069,.075,.070],6,3,r()*TAU);}
    for(let i=0;i<2;i++){const x=1.38,z=-.83+i*1.54,y=1.99; tube('bois',[x,awning(x,z)-.014,z],[x,y-.22,z],.013,.020,L?3:6);const n=L?3:9;for(let j=0;j<n;j++){const a=j*2.399963,cy=y-.065*Math.floor(j/3),sc=.9+.18*r();banana(part('banane'),[x+.10*Math.cos(a),cy,z+.10*Math.sin(a)],a,L?3:6,L?2:5,sc);}}
    // Scooter fictif garé le long de l'étal : x avant, roues dans le plan xy.
    const z=1.84,front=.86,rear=-.65,rad=.24;for(const x of [rear,front]){torus(part('gomme'),[x,rad,z],.176,.064,L?8:20,L?3:6);tube('chrome',[x,rad,z-.066],[x,rad,z+.066],.115,.115,L?5:14);if(!L){for(let i=0;i<5;i++){const a=i*TAU/5;tube('chrome',[x,rad,z-.073],[x+.105*Math.cos(a),rad+.105*Math.sin(a),z-.073],.010,.010,4);}}}
    ball('carrosserie',[-.48,.58,z],[.43,.30,.23],L?5:12,L?3:6);ball('carrosserie',[.48,.69,z],[.24,.43,.18],L?5:12,L?3:6);
    b('gomme',[-.02,.37,z],[.71,.075,.38]);ball('selle',[-.34,.87,z],[.36,.09,.19],L?5:12,L?3:5);
    for(const s of [-1,1])tube('chrome',[front,.24,z+s*.074],[.59,.98,z+s*.085],.026,.022,L?3:8);
    tube('chrome',[.59,.98,z],[.51,1.15,z],.035,.025,L?3:8);tube('gomme',[.50,1.15,z-.25],[.50,1.15,z+.25],.026,.026,L?3:8);
    ball('ivoire',[.67,1.08,z],[.065,.083,.105],L?4:10,L?2:4);ball('rouge',[-.86,.68,z],[.045,.055,.10],L?4:8,L?2:4);
    if(!L){ball('carrosserie',[front,.44,z],[.28,.071,.11],12,4);for(const s of [-1,1]){tube('chrome',[.50,1.15,z+s*.20],[.46,1.34,z+s*.30],.009,.009,5);ball('chrome',[.46,1.34,z+s*.30],[.025,.055,.085],8,4);}tube('chrome',[-.58,.29,z+.22],[.10,.29,z+.22],.047,.031,10);tube('tole',[-.10,.38,z-.10],[-.25,.018,z-.28],.018,.018,6);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
