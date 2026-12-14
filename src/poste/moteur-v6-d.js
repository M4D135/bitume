(function(B){'use strict';B.poste=B.poste||{};
  const NOM='moteur-v6-d', T=2*Math.PI;
  const palette={
    alu:[1.125,[.32,.30,.27]], fonderie:[1.125,[.22,.21,.19]],
    couvre:[17,[.075,.079,.077]], poli:[1.25,[.53,.48,.41]],
    acier:[1.125,[.17,.16,.15]], chaud:[1.125,[.23,.135,.080]],
    sombre:[7,[.025,.024,.021]], gomme:[7.25,[.038,.036,.032]],
    isolant:[7.375,[.105,.033,.025]], laiton:[1.125,[.31,.21,.085]],
    poussiere:[18.125,[.19,.152,.113]], eclat:[1.125,[.40,.37,.31]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Sommets partages sur les surfaces, plis conserves lorsque necessaire.
  function mesh(p,pts,faces){const ns=pts.map(()=>[0,0,0]);const fn=[];
    for(const f of faces){const [a,b,c]=f.map(i=>pts[i]);const n=unit(cross(sub(b,a),sub(c,a)));fn.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-10?unit(n):[0,1,0]);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],fn[i])>.08?smooth[j]:fn[i])]));
  }
  function rings(p,rs,closed=false){const n=rs[0].length,pts=rs.flat(),f=[];
    for(let k=0;k<rs.length-(closed?0:1);k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%rs.length)*n+(j+1)%n,d=((k+1)%rs.length)*n+j;f.push([a,b,c],[a,c,d]);}
    if(!closed){for(let j=1;j<n-1;j++){f.push([0,j+1,j]);const a=(rs.length-1)*n;f.push([a,a+j,a+j+1]);}}
    mesh(p,pts,f);
  }
  function frame(w,ref){const u=unit(cross(ref|| (Math.abs(w[1])<.9?[0,1,0]:[1,0,0]),w));return [u,cross(w,u)];}
  function lathe(p,a,b,profile,n,closed=false){const w=unit(sub(b,a)),[u,v]=frame(w);
    rings(p,profile.map(([t,r])=>Array.from({length:n},(_,i)=>{const a0=T*i/n;return add(mix(a,b,t),add(mul(u,r*Math.cos(a0)),mul(v,r*Math.sin(a0))));})),closed);}
  function cyl(p,a,b,r,n,r2=r){lathe(p,a,b,[[0,r],[1,r2]],n);}
  // Rectangle arrondi dans le plan yz, incline autour de l'axe longitudinal.
  function bloc(p,x0,x1,y,z,hy,hz,r,ang,detail){const co=Math.cos(ang),si=Math.sin(ang),nr=detail?2:1;
    const bevel=Math.min(.008,(x1-x0)*.20,hy*.25,hz*.25);
    const rows=detail?[[x0,.89],[x0+bevel,1],[x1-bevel,1],[x1,.89]]:[[x0,1],[x1,1]];
    rings(p,rows.map(([x,scale])=>{const row=[];for(let k=0;k<4;k++)for(let j=0;j<=nr;j++){
      const a=k*Math.PI/2+j*Math.PI/(2*nr),cy=(k===0||k===3?1:-1)*(hy-r),cz=(k<2?1:-1)*(hz-r);
      const yy=scale*(cy+r*Math.cos(a)),zz=scale*(cz+r*Math.sin(a));row.push([x,y+yy*co-zz*si,z+yy*si+zz*co]);}return row;}));
  }
  // Tube a section circulaire, trajet lisse par Catmull-Rom et reperes transportes.
  function tube(p,path,r,n,steps=1,rEnd=r){const pts=[];
    for(let k=0;k<path.length-1;k++)for(let j=0;j<steps;j++){const t=j/steps,a=path[Math.max(0,k-1)],b=path[k],c=path[k+1],d=path[Math.min(path.length-1,k+2)];
      pts.push(steps===1?b:b.map((v,i)=>.5*(2*v+(-a[i]+c[i])*t+(2*a[i]-5*v+4*c[i]-d[i])*t*t+(-a[i]+3*v-3*c[i]+d[i])*t*t*t)));}pts.push(path[path.length-1]);
    let prev=null;const rs=pts.map((c,k)=>{const w=unit(sub(pts[Math.min(pts.length-1,k+1)],pts[Math.max(0,k-1)]));let u=prev?sub(prev,mul(w,dot(prev,w))):frame(w)[0];if(Math.hypot(...u)<.01)u=frame(w)[0];u=unit(u);prev=u;const v=cross(w,u),rad=r+(rEnd-r)*k/(pts.length-1);return Array.from({length:n},(_,j)=>add(c,add(mul(u,rad*Math.cos(T*j/n)),mul(v,rad*Math.sin(T*j/n)))));});rings(p,rs);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1,souplesse:0,rayon:.50,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===1, R=alea(seed(o.graine)),out=[],map={};
    const p=k=>{if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};out.push(map[k]);}return map[k];};
    const n=L?6:16, d=!L;
    // Carter sec, plan de joint et cloche d'embrayage. Les extremites fixent 750 mm.
    bloc(p('fonderie'),-.30,.30,.055,0,.055,.112,.018,0,d);
    bloc(p('alu'),-.305,.305,.145,0,.105,.142,.025,0,d);
    bloc(p('acier'),-.312,.312,.093,0,.012,.147,.008,0,false);
    lathe(p('fonderie'),[-.375,.15,0],[-.275,.15,0],L?[[0,.087],[1,.126]]:[[0,.081],[.10,.087],[.23,.09],[.86,.13],[1,.13]],n);
    lathe(p('acier'),[.275,.15,0],[.375,.15,0],L?[[0,.105],[1,.066]]:[[0,.108],[.38,.096],[.52,.071],[.84,.071],[1,.066]],n);
    if(d){for(let i=0;i<7;i++){const x=-.245+i*.08;bloc(p('fonderie'),x-.006,x+.006,.057,0,.046,.128,.012,0,false);}for(const x of [-.35,.35]){for(let j=0;j<8;j++){const a=T*j/8;const y=.15+.081*Math.cos(a),z=.081*Math.sin(a);cyl(p('poli'),[x-.005,y,z],[x+.005,y,z],.005,6);}}}
    // Deux rangees de trois cylindres, ouvertes a 60 degres, admission au V.
    for(const side of [-1,1]){
      const a=side*Math.PI/6, co=Math.cos(a),si=Math.sin(a);
      const bank=(x,y,z=0)=>[x,.18+y*co-z*si,side*.074+y*si+z*co];
      const block=(k,x0,x1,h,z,hy,hz,r,hi=d)=>{const c=bank(0,h,z);bloc(p(k),x0,x1,c[1],c[2],hy,hz,r,a,hi);};
      block('alu',-.263,.263,.083,0,.083,.101,.017,false);
      block('fonderie',-.274,.274,.174,0,.037,.113,.016,false);
      block('sombre',-.277,.277,.206,0,.007,.112,.005,false);
      block('couvre',-.273,.273,.237,0,.027,.107,.015);
      if(d){for(let j=0;j<4;j++)block('acier',-.238,.238,.264,(j-2)*.034,.004,.004,.0015,false);
        for(const x of [-.247,-.085,.085,.247])for(const z of [-.09,.09]){cyl(p('poli'),bank(x,.261,z),bank(x,.272,z),.006,6);}
        for(const x of [-.18,0,.18])block('alu',x-.025,x+.025,.115,side*.093,.038,.015,.006,false);
      }
      for(let i=0;i<3;i++){
        const x=-.173+i*.173,z=-side*.084;
        // Bouches evasees creuses, paroi interieure et gorge reelle.
        const b=bank(x,.249,z),e=add(b,[0,.104,-side*.014]);
        lathe(p('poli'),b,e,L?[[0,.022],[1,.035],[1,.029],[.12,.016]]:[[0,.023],[.12,.026],[.48,.022],[.76,.029],[.96,.041],[1,.039],[1,.033],[.60,.019],[0,.017]],L?8:14,true);
        if(d){cyl(p('sombre'),add(b,[0,-.002,0]),add(b,[0,.004,0]),.016,10);cyl(p('fonderie'),bank(x,.231,z),bank(x,.251,z),.027,10);}
        // Trois tubes primaires convergent dans le collecteur du turbo.
        const port=bank(x,.171,side*.113),bend=[x,.245,side*(.292+i*.008)],join=[-.235+(i-1)*.025,.202+i*.018,side*.321];
        tube(p('chaud'),[port,bend,[x-.043,.166+i*.023,side*(.317+i*.010)],join],.020,L?4:8,L?1:2);
        if(d)cyl(p('acier'),port,mix(port,bend,.17),.025,10);
      }
      // Compresseur + turbine coaxiaux et volute asymetrique moulee.
      const z=side*.275,y=.19;
      if(L){lathe(p('alu'),[-.322,y,z],[-.19,y,z],[[0,.073],[.36,.083],[.62,.044],[1,.065]],8);}
      else{
        lathe(p('chaud'),[-.325,y,z],[-.252,y,z],[[0,.052],[.12,.066],[.62,.079],[.88,.070],[1,.046]],18);
        lathe(p('alu'),[-.255,y,z],[-.172,y,z],[[0,.040],[.12,.064],[.40,.079],[.73,.076],[.90,.050],[1,.046],[1,.034],[.52,.032],[0,.031]],20,true);
        const vol=[];for(let j=0;j<=8;j++){const t=j/8,aa=-1.1+t*T*.86;vol.push([-.222,y+(.043+.018*t)*Math.cos(aa),z+side*(.043+.018*t)*Math.sin(aa)]);}tube(p('alu'),vol,.018,8,1,.028);
        // Roue visible en retrait, six ailettes courbes et noyau.
        cyl(p('acier'),[-.224,y,z],[-.196,y,z],.010,10);
        for(let j=0;j<5;j++){const aa=T*j/5,aa2=aa+.28;const c=[-.207,y+.020*Math.cos(aa),z+.020*Math.sin(aa)],e=[-.205,y+.030*Math.cos(aa2),z+.030*Math.sin(aa2)];tube(p('acier'),[c,e],.0035,4);}
        for(let j=0;j<4;j++){const aa=T*j/4;cyl(p('poli'),[-.258,y+.049*Math.cos(aa),z+.049*Math.sin(aa)],[-.248,y+.049*Math.cos(aa),z+.049*Math.sin(aa)],.0045,6);}
      }
      tube(p('gomme'),[[-.22,y+.07,z],[-.145,.29,side*.329],[.05,.31,side*.325],[.215,.29,side*.263]],.025,L?5:10,L?1:2);
      if(d){for(const x of [-.145,.05]){const yy=x<0?.29:.31,zz=side*(x<0?.329:.325);cyl(p('poli'),[x-.007,yy,zz],[x+.007,yy,zz],.027,12);}}
      // Rampe de carburant, injecteurs et faisceau agrafe au bord du couvre-culasse.
      const rail0=bank(-.245,.264,side*.082),rail1=bank(.25,.264,side*.082);cyl(p('laiton'),rail0,rail1,.009,L?5:10);
      const jeu=(R()-.5)*.010;const wire=[bank(-.25,.25,side*.103),bank(-.14,.282+jeu,side*.110),bank(.10,.28-jeu,side*.110),bank(.255,.24,side*.105)];
      tube(p('gomme'),wire,.008,L?4:8,L?1:2);
      if(d){for(let i=0;i<3;i++){const x=-.17+i*.17,jitter=(R()-.5)*.012;const q=bank(x,.278,side*.11),v=bank(x+jitter,.277,side*.03);
        tube(p('isolant'),[q,bank(x+jitter,.30,side*.072),v],.0045,6,2);cyl(p('sombre'),v,bank(x+jitter,.262,side*.03),.009,8);}
        for(const x of [-.20,.02,.20]){const c=bank(x,.28,side*.11);cyl(p('poli'),add(c,[-.004,0,0]),add(c,[.004,0,0]),.010,8);}
        // Marques de cles, poussiere au ras des nervures: petits volumes bas.
        for(let j=0;j<4;j++){const x=-.24+.48*R(),zz=side*(.090+.008*R()),c=bank(x,.252,zz);bloc(p(j%3?'poussiere':'eclat'),x-.003,x+.003,c[1],c[2],.0012,.003,.0006,a,false);}
      }
    }
    // Courroie et poulies accessoires en avant, conduits d'huile dans le V.
    if(d){for(const [y,z,r] of [[.155,0,.048],[.239,.026,.032]]){lathe(p('acier'),[.316,y,z],[.344,y,z],[[0,r],[.20,r],[.30,r*.87],[.70,r*.87],[.80,r],[1,r]],10);cyl(p('poli'),[.344,y,z],[.352,y,z],r*.23,8);}tube(p('gomme'),[[.333,.105,-.07],[.333,.25,.026],[.333,.195,.04],[.333,.113,.019],[.333,.08,-.07]],.007,8,2);
      tube(p('acier'),[[-.28,.14,0],[-.25,.30,.015],[.05,.31,.012],[.275,.23,.015]],.009,8,2);}
    for(const piece of out)for(const t of piece.tri)for(let i=0;i<3;i++)if(t[i][1]<0&&t[i][1]>-1e-12)t[i][1]=0;
    return out;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
