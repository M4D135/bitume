(function(B){'use strict';B.poste=B.poste||{};
  const NOM='moteur-v6-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={carter:[1.125,[.32,.30,.27]],culasses:[1.125,[.24,.23,.21]],couvercles:[7.375,[.048,.052,.054]],nervures:[1.125,[.38,.35,.31]],joints:[7.25,[.027,.028,.03]],vis:[1.25,[.49,.47,.42]],admission:[1.25,[.62,.59,.53]],fond:[7,[.012,.013,.014]],collecteurs:[1.125,[.25,.16,.095]],turbos:[1.125,[.27,.26,.23]],raccords:[1.25,[.47,.43,.36]],durites:[7.25,[.032,.037,.044]],faisceau:[7.375,[.018,.021,.024]],connecteurs:[17,[.18,.075,.025]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Les anneaux sont orientes dans le sens direct de leur axe. Les profils
  // creux se referment sur eux-memes : vrais rebords, aucune face double.
  function mesh(p,points,faces){
    const n=points.map(()=>[0,0,0]);const fn=[];
    for(const f of faces){const d=unit(cross(sub(points[f[1]],points[f[0]]),sub(points[f[2]],points[f[0]])));fn.push(d);
      for(let j=0;j<3;j++){const i=f[j],u=sub(points[f[(j+1)%3]],points[i]),v=sub(points[f[(j+2)%3]],points[i]);n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=n.map(unit);faces.forEach((f,i)=>p.tri.push([...f.map(j=>points[j]),...f.map(j=>dot(smooth[j],fn[i])>.06?smooth[j]:fn[i])]));
  }
  function rings(p,r,closed=false){const n=r[0].length,pts=r.flat(),f=[];const m=r.length;
    for(let k=0;k<(closed?m:m-1);k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%m)*n+(j+1)%n,d=((k+1)%m)*n+j;f.push([a,b,c],[a,c,d]);}
    if(!closed)for(let j=1;j<n-1;j++){f.push([0,j+1,j],[(m-1)*n,(m-1)*n+j,(m-1)*n+j+1]);}mesh(p,pts,f);
  }
  function frame(w,ref){const u=unit(cross(ref,w));return [u,cross(w,u)];}
  function lathe(p,c,w,profile,n,closed=false){const [u,v]=frame(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0]);rings(p,profile.map(([h,r])=>Array.from({length:n},(_,i)=>{const a=TAU*i/n;return add(add(c,mul(w,h)),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));})),closed);}
  function tube(p,path,r,n){let last;
    const rr=path.map((c,k)=>{const w=unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));let u;
      if(last){const q=sub(last,mul(w,dot(w,last)));if(Math.hypot(...q)>.05)u=unit(q);}
      if(!u)u=frame(w,Math.abs(w[0])<.85?[1,0,0]:[0,1,0])[0];last=u;const v=cross(w,u),q=Array.isArray(r)?r[k]:r;
      return Array.from({length:n},(_,j)=>{const a=TAU*j/n;return add(c,add(mul(u,q*Math.cos(a)),mul(v,q*Math.sin(a))));});});rings(p,rr);}
  function box(p,c,s,b,angle,detail){const [x,y,z]=s.map(v=>v/2),co=Math.cos(angle),si=Math.sin(angle);b=Math.min(b,x*.45,y*.45,z*.45);const section=detail?[[-y+b,-z],[y-b,-z],[y,-z+b],[y,z-b],[y-b,z],[-y+b,z],[-y,z-b],[-y,-z+b]]:[[-y,-z],[y,-z],[y,z],[-y,z]];
    const levels=detail?[[-x,1],[-x+b,0],[x-b,0],[x,1]]:[[-x,0],[x,0]];
    rings(p,levels.map(([h,e])=>section.map(([a,d])=>{a*=1-e*b/y;d*=1-e*b/z;return add(c,[h,a*co-d*si,a*si+d*co]);})));
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.48,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,D=!loin, n=D?12:6, pieces=[],by={};
    const P=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];};
    const bx=(k,c,s,b=.009,a=0,d=D)=>box(P(k),c,s,b,a,d);
    const cyl=(k,c,w,l,r,m=n)=>lathe(P(k),c,w,D?(k==='vis'?[[0,r],[l*.72,r],[l,r*.78]]:[[0,r*.87],[l*.13,r],[l*.87,r],[l,r*.87]]):[[0,r],[l,r]],m);
    const pipe=(k,path,r,m=n)=>tube(P(k),path,r,m);
    const X=[1,0,0],Y=[0,1,0];let g=seed(o.graine);const rnd=()=>{g=(g+0x6d2b79f5)>>>0;let t=Math.imul(g^(g>>>15),1|g);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
    // Carter sec, plan de joint, cloche et prise de mouvement.
    bx('carter',[0,.046,0],[.57,.092,.23],.014);bx('joints',[0,.098,0],[.56,.012,.245],.003,0,false);
    bx('carter',[0,.163,0],[.55,.14,.27],.018);cyl('carter',[D?-.363:-.375,.15,0],X,D?.093:.105,.10,D?24:8);
    if(D)lathe(P('raccords'),[.27,.15,0],X,[[0,.054],[.023,.070],[.031,.070],[.038,.057],[.050,.057],[.057,.070],[.067,.070],[.075,.050],[.091,.025],[.105,.022]],16);
    else cyl('raccords',[.27,.15,0],X,.105,.071,6);
    if(D){cyl('carter',[-.366,.15,0],X,.016,.060,20);lathe(P('raccords'),[-.375,.15,0],X,[[0,.079],[.012,.084],[.012,.061],[0,.061]],20,true);for(let i=0;i<8;i++){const a=i*TAU/8;cyl('vis',[-.374,.15+.069*Math.cos(a),.069*Math.sin(a)],X,.009,.006,6);}for(let i=0;i<8;i++)bx('nervures',[-.23+i*.066,.057,0],[.012,.068,.25],.003,0,false);}
    for(const s of [-1,1]){
      const a=s*.52,w=[0,Math.cos(a),Math.sin(a)],out=[0,-Math.sin(a),Math.cos(a)];
      const bank=(x,y,z)=>add([x,.17,s*.045],add(mul(w,y),mul(out,s*z)));
      bx('culasses',bank(0,.098,0),[.55,.14,.17],.016,a);bx('joints',bank(0,.176,0),[.53,.014,.174],.003,a,false);
      bx('couvercles',bank(0,.214,.014),[.51,.069,.155],.014,a);
      bx('nervures',bank(0,.252,.014),[.45,.012,.025],.003,a,D);
      if(D){for(const z of [-.047,-.027,.049,.069])bx('nervures',bank(0,.251,z),[.46,.008,.008],.002,a,false);}
      for(const x of [-.165,0,.165]){
        // Trompettes individuelles : gorge profonde et retour de levre poli.
        const c=bank(x,.174,-.11),v=unit([0,1,s*.10]);
        lathe(P('admission'),c,v,D?[[0,.023],[.013,.028],[.065,.026],[.105,.039],[.111,.044],[.117,.043],[.119,.038],[.113,.034],[.100,.034],[.054,.020],[0,.018]]:[[0,.023],[.064,.027],[.115,.042],[.115,.033],[0,.018]],D?20:8,true);
        if(D)lathe(P('fond'),c,v,[[.008,.018],[.066,.018],[.066,.015],[.008,.015]],8,true);
        const port=bank(x,.093,.092),end=[x-.01,.147,s*.251];
        pipe('collecteurs',D?[port,add(port,[0,.005,s*.022]),[x-.004,.198,s*.228],[x-.009,.178,s*.246],end]:[port,[x-.005,.19,s*.226],end],.019,D?10:4);
        if(D){for(const z of [-.052,.073])cyl('vis',bank(x,.252,z),w,.012,.009,6);bx('connecteurs',bank(x,.234,.086),[.024,.027,.023],.003,a,false);}
      }
      pipe('collecteurs',D?[[.18,.147,s*.251],[-.18,.147,s*.251],[-.224,.134,s*.251],[-.25,.114,s*.255]]:[[.18,.147,s*.251],[-.25,.114,s*.255]],.025,D?12:5);
      // Deux turbos : volute croissante, carter annulaire et vraie entree axiale.
      const tc=[-.238,.165,s*.255],axis=[-1,0,0];
      lathe(P('turbos'),tc,axis,D?[[-.045,.055],[-.027,.073],[.004,.080],[.035,.069],[.048,.049],[.048,.037],[.012,.037],[-.019,.043],[-.045,.042]]:[[-.04,.063],[.04,.07],[.04,.035],[-.04,.035]],D?20:8,true);
      const vol=[],rad=[];for(let i=0;i<=(D?10:4);i++){const t=i/(D?10:4),q=-1.05+t*5.2,R=.053+.024*t;vol.push(add(tc,[.013,R*Math.cos(q),s*R*Math.sin(q)]));rad.push(.013+.014*t);}
      // Le tube est en plan yz : axe de reference fixe, sans torsion de repere.
      pipe('turbos',vol,rad,D?12:5);
      const ep=vol[vol.length-1];pipe('turbos',[ep,add(ep,[.026,.018,s*.012]),add(ep,[.054,.031,s*.013])],.025,D?12:5);
      if(D){cyl('fond',add(tc,[-.012,0,0]),axis,.006,.036,10);cyl('raccords',add(tc,[-.019,0,0]),axis,.015,.012,8);
        for(let i=0;i<8;i++){const q=i*TAU/8;pipe('nervures',[add(tc,[-.025,.012*Math.cos(q),.012*Math.sin(q)]),add(tc,[-.028,.034*Math.cos(q+.35),.034*Math.sin(q+.35)])],.003,4);}}
      pipe('durites',D?[[.23,.20,s*.13],[.28,.25,s*.20],[.23,.29,s*.25],[.10,.29,s*.28],[-.12,.25,s*.28],[-.20,.22,s*.26]]:[[.23,.20,s*.13],[.23,.29,s*.25],[-.20,.22,s*.26]],.021,D?10:4);
      if(D){for(const x of [.21,-.11])cyl('raccords',[x,.284,s*.268],[-1,0,0],.014,.024,10);}
      const wire=[[-.235,.304,s*.117],[-.12,.321,s*(.14+.008*rnd())],[.02,.318,s*(.145+.008*rnd())],[.15,.319,s*.143],[.24,.28,s*.12]];
      pipe('faisceau',D?wire:[wire[0],wire[2],wire[4]],.008,D?6:4);
      if(D)for(const x of [-.165,0,.165])pipe('faisceau',[[x,.317,s*.143],bank(x,.265,.073),bank(x,.235,.093)],.0045,6);
    }
    if(D){for(const x of [-.23,.23])for(const s of [-1,1])cyl('vis',[x,.105,s*.108],Y,.013,.011,6);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
