(function(B){'use strict';B.poste=B.poste||{};
  const N='bateau-glace', T=Math.PI*2;
  const palette={carene:[17,[.19,.049,.027]],bord:[17,[.068,.17,.19]],rouille:[18.125,[.105,.037,.018]],oxyde:[18.125,[.35,.116,.039]],pont:[26,[.125,.103,.071]],cabine:[17,[.55,.56,.47]],vitre:[16,[.024,.065,.09]],acier:[7,[.16,.19,.19]],corde:[29.125,[.23,.20,.15]],givre:[7,[.75,.85,.86]],glace:[16,[.085,.30,.43]],cristal:[16,[.26,.55,.69]],neige:[7,[.88,.91,.94]],gomme:[7.25,[.033,.036,.034]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 148;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Volumes fermés ; orientation globale, normales moyennées puis repli au pli vif.
  function mesh(p,v,f,lisse=1){let vol=0;const ns=v.map(()=>[0,0,0]);const o=v[0];for(const [a,b,c] of f)vol+=dot(sub(v[a],o),cross(sub(v[b],o),sub(v[c],o)));if(vol<0)f=f.map(([a,b,c])=>[a,c,b]);const fn=f.map(([a,b,c])=>unit(cross(sub(v[b],v[a]),sub(v[c],v[a]))));
    f.forEach((face,i)=>face.forEach((j,k)=>{const a=sub(v[face[(k+1)%3]],v[j]),b=sub(v[face[(k+2)%3]],v[j]);ns[j]=add(ns[j],mul(fn[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}));
    f.forEach((face,i)=>{const n=fn[i];p.tri.push([...face.map(j=>v[j]),...face.map(j=>{const s=ns[j],u=Math.hypot(...s)>1e-12?unit(s):n;return dot(n,u)>.18&&lisse?unit(mix(n,u,lisse)):n;})]);});}
  function loft(p,r,lisse=1){const n=r[0].length,v=r.flat(),f=[];for(let j=0;j<r.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}const end=v.length-n;for(const [k,rev] of [[0,true],[end,false]]){const c=v.length;v.push(mul(v.slice(k,k+n).reduce(add,[0,0,0]),1/n));for(let i=0;i<n;i++){const a=k+i,b=k+(i+1)%n;f.push(rev?[c,b,a]:[c,a,b]);}}mesh(p,v,f,lisse);}
  function box(p,x,y,z,dx,dy,dz){const v=[x-dx/2,x+dx/2].flatMap(a=>[[a,y-dy/2,z-dz/2],[a,y+dy/2,z-dz/2],[a,y+dy/2,z+dz/2],[a,y-dy/2,z+dz/2]]);mesh(p,v,[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]],0);}
  function tube(p,path,r,n=6,fin=r){const rings=path.map((a,i)=>{const w=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u),s=r+(fin-r)*i/(path.length-1);return Array.from({length:n},(_,j)=>add(a,add(mul(u,s*Math.cos(j*T/n)),mul(v,s*Math.sin(j*T/n)))));});loft(p,rings,1);}
  function rond(p,c,rx,ry,rz,n=8){const rings=[-.78,0,.78].map((h,i)=>Array.from({length:n},(_,j)=>{const a=j*T/n,s=i===1?1:.60;return [c[0]+rx*s*Math.cos(a),c[1]+ry*h,c[2]+rz*s*Math.sin(a)];}));loft(p,rings,.55);}
  // Carène à bouchains arrondis, poupe large, étrave relevée ; 14 m hors tout.
  const stations=[[-7,.93,.29,1.42],[-6.3,1.55,.11,1.47],[-4.8,1.91,.07,1.49],[-2.8,2.06,.06,1.49],[-.4,2.08,.06,1.51],[2,1.99,.08,1.56],[4,1.55,.17,1.69],[5.5,.94,.33,1.88],[6.5,.38,.55,2.03],[7,.055,.72,2.10]];
  function profil(x){let i=0;while(i<stations.length-2&&x>stations[i+1][0])i++;const a=stations[i],b=stations[i+1];return mix(a,b,(x-a[0])/(b[0]-a[0]));}
  const ligne=q=>q[2]+(q[3]-q[2])*.34;
  function flanc(x,t,s){const q=profil(x),b=ligne(q);return [x,b+(q[3]-b)*t,s*q[1]*(.87+.13*t)];}
  function pont(x){return profil(x)[3];}
  function courbe(a,b,creux,n){return Array.from({length:n+1},(_,i)=>{const t=i/n,v=mix(a,b,t);v[1]-=4*creux*t*(1-t);return v;});}
  B.poste[N]={placement:{recul:[8,24],pas:35,souplesse:0,rayon:7.9,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1, R=rng(seed(o.graine)), pieces=[], cache={};
    function p(k){if(!cache[k]){const [mat,couleur]=palette[k];cache[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:N};pieces.push(cache[k]);}return cache[k];}
    const cyl=(k,a,b,r,n=loin?4:8,fin=r)=>tube(p(k),[a,b],r,n,fin);
    const b=(k,...a)=>box(p(k),...a);
    const xs=stations.map(q=>q[0]);if(!loin)for(let i=xs.length-1;i>0;i--)xs.splice(i,0,(xs[i]+xs[i-1])/2);
    loft(p('carene'),xs.map(x=>{const q=profil(x),w=q[1],y=q[2],h=ligne(q)-y;return [[x,y+h,-.87*w],[x,y+h*.52,-.72*w],[x,y,-.35*w],[x,y,.35*w],[x,y+h*.52,.72*w],[x,y+h,.87*w]];}));
    loft(p('bord'),xs.map(x=>{const q=profil(x),w=q[1],y=ligne(q);return [[x,y,-.87*w],[x,q[3],-w],[x,q[3],w],[x,y,.87*w]];}),.72);
    // Pont en bois, ruban de pavois et liston latéral.
    loft(p('pont'),xs.map(x=>{const q=profil(x),w=q[1]*.94,y=q[3];return [[x,y-.025,-w],[x,y+.025,-w],[x,y+.025,w],[x,y-.025,w]];}),.2);
    for(const s of [-1,1]){
      const rail=(loin?xs.filter((_,i)=>i%2===0||i===xs.length-1):xs).map(x=>{const q=profil(x);return [x,q[3]+.29,s*q[1]*.97];});
      tube(p('acier'),rail,loin?.035:.042,loin?3:6);
      for(let x=-6.1;x<6.2;x+=loin?3.7:.82){const q=profil(x);cyl('acier',[x,q[3],s*q[1]*.96],[x,q[3]+.29,s*q[1]*.97],.025,loin?3:5);}
      if(!loin)tube(p('givre'),rail.map(a=>add(a,[0,.037,0])),.021,5);
      // Plaques d'oxyde irrégulières épousant la pente de la tôle.
      for(let i=0;i<(loin?2:25);i++){
        const x=-6.5+12.5*R(),t=.10+.74*R(),dx=.055+.24*R(),dt=.04+.16*R(),n=loin?4:5;
        const ring=Array.from({length:n},(_,j)=>{const a=j*T/n,r=.65+.35*R();return flanc(x+dx*r*Math.cos(a),t+dt*r*Math.sin(a),s);});
        loft(p(i%3?'rouille':'oxyde'),[ring.map(a=>add(a,[0,0,s*.006])),ring.map(a=>add(a,[0,0,s*.020]))],.15);
        if(!loin&&i%4===0){const a=flanc(x,t,s),e=flanc(x+.015,t-.055,s);cyl('oxyde',add(a,[0,0,s*.021]),add(e,[0,0,s*.021]),.013,4);}
      }
      if(!loin)for(let i=0;i<7;i++){const x=-5.8+i*1.35,q=profil(x),z=s*q[1]*.98; // pare-battages en caoutchouc, flanc visible
        if(i%2===0){const c=[x,q[3]-.12,z+s*.10],ring=Array.from({length:10},(_,j)=>[c[0]+.22*Math.cos(j*T/10),c[1]+.22*Math.sin(j*T/10),c[2]]); // collier ouvert : bouchons disjoints
          tube(p('gomme'),ring,.075,5);cyl('corde',[x,q[3]+.22,z],c,.022,5);}
      }
    }
    // Lisses de poupe et anneau d'étrave, barre de protection du treuil.
    for(const x of [-7,6.5]){const q=profil(x),z=q[1]*.97,y=q[3]+.29;cyl('acier',[x,y,-z],[x,y,z],.035,loin?3:6);if(!loin)cyl('givre',[x,y+.035,-z],[x,y+.035,z],.018,5);}
    if(!loin)for(const s of [-1,1]){const ligneRouille=xs.slice(1,-1).map(x=>add(flanc(x,.14,s),[0,0,s*.012]));tube(p('rouille'),ligneRouille,.017,4);for(let x=-5.9;x<5.7;x+=1.15){const a=flanc(x,.88,s);cyl('acier',add(a,[0,0,s*.006]),add(a,[0,0,s*.027]),.022,4);}}
    // Timonerie avancée, pare-brise en trois panneaux, vitrage profond.
    b('cabine',1.45,2.09,0,3.8,1.08,2.82);
    loft(p('cabine'),[[-.15,1.65],[3.25,1.47],[3.55,1.25]].map(([x,w])=>[[x,2.60,-w],[x,3.65,-w*.94],[x,3.65,w*.94],[x,2.60,w]]),.12);
    b('acier',1.58,3.71,0,4.0,.13,3.38);
    b('givre',1.60,3.80,0,3.93,.11,3.28);
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){const x=.39+i*1.03,z=s*(1.65-(x+.15)*.18/3.4);b('acier',x,3.14,z,.79,.64,.075);b('vitre',x,3.14,z+s*.049,.65,.49,.038);if(!loin)b('givre',x,3.405,z+s*.060,.72,.045,.04);}
      b('acier',1.93,2.04,s*1.432,.66,.85,.04);b('cabine',1.93,2.04,s*1.464,.58,.77,.03);
      if(!loin){cyl('acier',[2.12,2.01,s*1.49],[2.12,2.10,s*1.49],.022,5);for(let i=0;i<2;i++){const x=.12+i*.67;cyl('rouille',[x,2.12,s*1.41],[x,2.12,s*1.45 ],.135,7);cyl('vitre',[x,2.12,s*1.45],[x,2.12,s*1.47 ],.10,7);}if(s===1){for(let i=0;i<6;i++)b('acier',-.52,1.90+i*.29,1.22,.10,.032,.42);for(const z of [1.01,1.43])cyl('acier',[-.52,1.70,z],[-.52,3.54,z],.023,5);}}
    }
    for(const z of [-.79,0,.79]){b('acier',3.565,3.15,z,.075,.68,.72);b('vitre',3.615,3.15,z,.04,.51,.59);}
    b('acier',-.18,3.99,.58,.52,.47,.52);cyl('acier',[-.18,4.20,.58],[-.18,4.75,.58],.18,loin?4:10);cyl('givre',[-.18,4.73,.58],[-.18,4.80,.58],.21,loin?4:10);
    // Mât, flèche de chalut, étais et câbles raidis par le gel.
    cyl('acier',[-1.28,1.49,0],[-1.28,5.75,0],.115,loin?5:10,.055);
    cyl('acier',[-1.28,3.94,0],[-5.20,3.12,0],.09,loin?4:8,.055);
    cyl('acier',[-1.28,5.20,-.77],[-1.28,5.20,.77],.043,loin?4:6);
    cyl('givre',[-1.28,5.75,0],[-1.28,5.87,0],.075,loin?4:7);
    const cord=(a,e,h)=>{const c=courbe(a,e,h,loin?2:8);tube(p('corde'),c,loin?.025:.026,loin?3:6);if(!loin)tube(p('givre'),c.map(v=>add(v,[0,.025,0])),.014,5);};
    cord([-1.28,5.61,0],[-5.20,3.12,0],.16);cord([-5.20,3.12,0],[-5.20,1.71,0],.035);
    for(const s of [-1,1]){cord([-1.28,5.42,0],[-3.15,1.83,s*1.70],.13);if(!loin){cord([-1.28,5.42,0],[3.1,3.89,s*.88],.06);cord([-6.2,1.79,s*.95],[-6.65,.18,s*2.35],.10);}}
    if(!loin){cyl('givre',[-1.28,1.65,.095],[-1.28,5.51,.045],.024,5,.014);for(let i=0;i<6;i++){const x=.28+R()*2.7,z=(i%2?1:-1)*1.416;b('oxyde',x,1.69+.08*R(),z,.045+.07*R(),.15+.12*R(),.016);}}
    // Treuil et tambour axial, bollards et caisses du pont arrière.
    b('acier',-3.53,1.73,0,1.30,.42,1.46);cyl('acier',[-3.53,2.04,-.73],[-3.53,2.04,.73],.27,loin?5:12);
    for(const s of [-1,1])cyl('acier',[-3.53,2.04,s*.60],[-3.53,2.04,s*.76],.39,loin?5:12);
    if(!loin)for(let i=0;i<12;i++)cyl('corde',[-3.53,2.04,-.50+i*.083],[-3.53,2.04,-.44+i*.083],.285,10);
    for(const s of [-1,1]){b('pont',-4.95,1.76,s*.91,1.05,.48,.72);b('givre',-4.95,2.015,s*.91,1.02,.08,.68);if(!loin){for(let j=0;j<2;j++)cyl('acier',[-6.15+j*.25,1.48,s*.68],[-6.15+j*.25,1.72,s*.68],.09,7);}}
    if(!loin){for(let i=0;i<12;i++){const x=-5.9+i*.42;for(const s of [-1,1])b('pont',x,pont(x)+.038,s*.88,.018,.014,1.28);}for(let i=0;i<16;i++){const x=-6.15+11.5*R(),q=profil(x);if(x>-.45&&x<3.6)continue;const z=(R()-.5)*q[1]*1.3;rond(p('givre'),[x,q[3]+.06,z],.18+.23*R(),.07,.15+.17*R(),7);}}
    // Banquise : floes anguleux à deux teintes, bourrelets et neige soufflée.
    function floe(x,z,rx,rz,h,k,n){const angle=(R()-.5)*.8,rad=Array.from({length:n},()=>.66+.34*R());const ring=(y,scale)=>rad.map((r,j)=>{const a=angle+j*T/n;return [x+rx*r*scale*Math.cos(a),y+(y?h*.48*R():0),z+rz*r*scale*Math.sin(a)];});loft(p(k),[ring(0,.96),ring(h,1)],.12);}
    for(const s of [-1,1])for(let i=0;i<(loin?4:10);i++){
      const m=loin?4:10,demi=loin?5.20:5.95,x=-demi+i*2*demi/(m-1),q=profil(x),z=s*(Math.max(.66,q[1]*.73)+(loin?.27:.60)+.25*R()),h=.10+.24*R();
      floe(x,z,loin?1.85:.83+.18*R(),.92+.19*R(),h,i%3?'glace':'cristal',loin?4:6);
      if(!loin){floe(x+.08,z+s*.64,.49+.22*R(),.42+.19*R(),.07+.15*R(),'cristal',5);if(i%4!==2)floe(x-.16+.18*R(),z+s*(.03+.23*R()),.44+.27*R(),.26+.26*R(),h+.034,'neige',6);}
    }
    if(!loin)for(let i=0;i<18;i++){const x=-6.3+12.6*R(),q=profil(x),s=i%2?1:-1,z=s*(q[1]*.91+.22+.55*R());floe(x,z,.12+.17*R(),.12+.17*R(),.14+.48*R(),i%3?'cristal':'glace',5);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
