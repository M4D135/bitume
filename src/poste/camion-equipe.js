(function(B){
'use strict';
B.poste=B.poste||{};
const N='camion-equipe', TAU=2*Math.PI;
const P={
  ivoire:[17,[.68,.61,.45]], rouge:[16,[.32,.031,.023]], ocre:[17,[.51,.27,.055]],
  chassis:[7,[.047,.042,.037]], gomme:[7.25,[.022,.021,.019]], acier:[1.125,[.25,.25,.23]],
  chrome:[1.25,[.47,.46,.41]], vitres:[17,[.065,.104,.115]], joints:[7.375,[.018,.021,.021]],
  bois:[26,[.21,.13,.074]], interieur:[7,[.092,.084,.067]], feux:[16,[.48,.022,.009]],
  ambre:[16,[.68,.23,.015]], phares:[17,[.79,.72,.49]]
};
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/Math.hypot(...a));
function seed(g){
  if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
  if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  return 116;
}
function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
// Chaque solide a son propre repère et ses plis ; lissage pondéré par angle.
function mesh(p,v,f,convexe=true){
  const c=mul(v.reduce(add,[0,0,0]),1/v.length), adj=v.map(()=>[]);
  const faces=f.map(t=>{
    let n=cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]));
    if(convexe&&dot(n,sub(v[t[0]],c))<0){t=[t[0],t[2],t[1]];n=mul(n,-1);}
    n=unit(n);
    for(let i=0;i<3;i++){const j=t[i],a=sub(v[t[(i+1)%3]],v[j]),b=sub(v[t[(i+2)%3]],v[j]);adj[j].push([n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}
    return [t,n];
  });
  for(const [t,n] of faces){
    const ns=t.map(i=>unit(adj[i].reduce((s,[m,w])=>dot(n,m)>.56?add(s,mul(m,w)):s,[0,0,0])));
    p.tri.push([...t.map(i=>v[i]),...ns]);
  }
}
// Prisme polygonal dans le plan xy, chanfrein facultatif sur les deux lèvres z.
function prism(p,q,z0,z1,b=0){
  const n=q.length,c=q.reduce((s,a)=>[s[0]+a[0]/n,s[1]+a[1]/n],[0,0]);
  const r=q.map(a=>[a[0]+Math.sign(c[0]-a[0])*Math.min(Math.abs(c[0]-a[0])*.25,b),a[1]+Math.sign(c[1]-a[1])*Math.min(Math.abs(c[1]-a[1])*.25,b)]);
  b=Math.min(b,(z1-z0)*.24);
  const rings=b?[[r,z0],[q,z0+b],[q,z1-b],[r,z1]]:[[q,z0],[q,z1]];
  const v=rings.flatMap(([l,z])=>l.map(a=>[a[0],a[1],z])), f=[],m=rings.length;
  for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){let a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
  for(let i=1;i<n-1;i++)f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
  mesh(p,v,f);
}
function box(p,x0,x1,y0,y1,z0,z1,b=0){
  const d=Math.min(b,(x1-x0)*.2,(y1-y0)*.2,(z1-z0)*.2);
  const q=d?[[x0+d,y0],[x1-d,y0],[x1,y0+d],[x1,y1-d],[x1-d,y1],[x0+d,y1],[x0,y1-d],[x0,y0+d]]:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  prism(p,q,z0,z1,d);
}
// Cylindre sur axe arbitraire, utile aux échelons, moyeux, vis et phares.
function cyl(p,a,b,r0,r1,n){
  const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u), pts=[],f=[];
  for(const [c,r] of [[a,r0],[b,r1]])for(let i=0;i<n;i++){const t=TAU*i/n;pts.push(add(c,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
  for(let i=0;i<n;i++){let j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}
  for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
  mesh(p,pts,f);
}
// Pneu annulaire fermé, épaule arrondie, gorge de jante non bouchée.
function tyre(p,x,y,z,w,R,n,loin){
  const prof=loin?[[-.5,.57],[-.38,1],[.38,1],[.5,.57]]:
    [[-.48,.57],[-.5,.70],[-.5,.87],[-.44,.95],[-.29,1],[.29,1],[.44,.95],[.5,.87],[.5,.70],[.48,.57]];
  const v=[],f=[];
  for(const [a,r] of prof)for(let i=0;i<n;i++){const t=TAU*i/n;v.push([x+R*r*Math.cos(t),y+R*r*Math.sin(t),z+w*a]);}
  for(let k=0;k<prof.length;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%prof.length)*n+(i+1)%n,d=((k+1)%prof.length)*n+i;f.push([a,b,c],[a,c,d]);}
  mesh(p,v,f,false);
}
// Passage de roue annulaire extrudé, ouvert sous l'essieu mais solide fermé.
function arch(p,x,y,z0,z1,ri,ro,n){
  const v=[],f=[];
  for(let i=0;i<=n;i++){const a=.24+(Math.PI-.48)*i/n,co=Math.cos(a),si=Math.sin(a);
    for(const [r,z] of [[ri,z0],[ro,z0],[ro,z1],[ri,z1]])v.push([x+r*co,y+r*si,z]);}
  for(let i=0;i<n;i++)for(let j=0;j<4;j++){const a=i*4+j,b=(i+1)*4+j,c=(i+1)*4+(j+1)%4,d=i*4+(j+1)%4;f.push([a,b,c],[a,c,d]);}
  const a=4*n;f.push([0,1,2],[0,2,3],[a,a+2,a+1],[a,a+3,a+2]);
  mesh(p,v,f,false);
}
B.poste[N]={
  placement:{recul:[4,12],pas:18,souplesse:0,rayon:5.7,raccord:0},
  creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)), pieces=[], cache={},patine=.93+.12*r();
    const p=nom=>{if(!cache[nom]){const [mat,couleur]=P[nom];cache[nom]={nom:'poste-'+N+'-'+nom,mat,couleur:nom==='rouge'?couleur.map(x=>x*patine):couleur.slice(),groupe:N,tri:[]};pieces.push(cache[nom]);}return cache[nom];};
    const b=(m,x0,x1,y0,y1,z0,z1,d=0)=>box(p(m),x0,x1,y0,y1,z0,z1,loin||x1-x0<.5||y1-y0<.15||z1-z0<.15?0:d);
    const c=(m,a,b,r0,r1=r0,n=12)=>cyl(p(m),a,b,r0,r1,loin?Math.min(n,6):n);
    const side=(m,x0,x1,y0,y1,s,z0,z1,d=0)=>b(m,x0,x1,y0,y1,Math.min(s*z0,s*z1),Math.max(s*z0,s*z1),d);
    // 11 m avec hayon déployé ; cabine avancée, essieu directeur + tandem.
    const rouge=p('rouge'), ivoire=p('ivoire'), joints=p('joints'), vitres=p('vitres');
    b('chassis',-3.98,5.25,.48,.82,-.72,.72,.06);
    for(const s of [-1,1]){
      if(!loin)side('chassis',-3.93,5.2,.43,.84,s,.56,.73,.02);
      side('rouge',-.53,2.38,.83,1.19,s,.72,1.20,.04);
      side('acier',.10,1.75,.48,.83,s,.70,1.07,.06);
    }
    const xs=[4.02,-1.47,-2.83], R=.56;
    for(const x of xs){
      if(!loin)c('chassis',[x,R,-1.08],[x,R,1.08],.095,.095,12);
      for(const s of [-1,1]){
        const z=s*.99,w=.32,n=loin?8:20;
        tyre(p('gomme'),x,R,z,w,R,n,loin);
        if(!loin&&x<0)tyre(p('gomme'),x,R,s*.64,.30,R,12,true);
        const outer=z+s*w*.51;
        c('acier',[x,R,z],[x,R,outer],R*.57,R*.57,16);
        if(!loin)c('chrome',[x,R,outer-s*.025],[x,R,outer+s*.035],R*.44,R*.35,16);
        if(!loin){
          const f0=Math.min(s*1.14,s*1.225),f1=Math.max(s*1.14,s*1.225);
          arch(p(x>0?'rouge':'chassis'),x,R,f0,f1,.58,.655,10);
          c('chassis',[x,R,outer+s*.035],[x,R,outer+s*.053],.118,.118,16);
          for(let k=0;k<6;k++){const a=TAU*k/6,xx=x+.182*Math.cos(a),yy=R+.182*Math.sin(a);c('chrome',[xx,yy,outer+s*.032],[xx,yy,outer+s*.056],.022,.022,4);}
          // Fines nervures de bande de roulement, moins hautes que l'épaule.
          for(let k=0;k<12;k++){const a=TAU*(k+.5)/12,xx=x+.548*Math.cos(a),yy=R+.548*Math.sin(a);
            for(const t of [0]){const zz=z+t*.065,aa=[xx,yy,zz-.025],bb=[xx,yy,zz+.025];c('gomme',aa,bb,.006,.006,4);}
          }
        }
      }
    }
    // Caisse creuse : panneaux indépendants, sol, cloison avant et pavillon.
    b('rouge',-3.92,2.56,1.13,1.33,-1.24,1.24,.035);
    b('bois',-3.88,2.51,1.33,1.38,-1.13,1.13,.01);
    b('ivoire',2.45,2.59,1.38,3.48,-1.118,1.118,.025);
    b('ivoire',-3.92,2.59,3.48,3.68,-1.24,1.24,.075);
    for(const s of [-1,1]){
      side('rouge',-3.92,2.56,1.34,2.05,s,1.12,1.24,.025);
      side('ivoire',-3.92,2.56,2.05,3.478,s,1.12,1.24,.026);
      side('ocre',-3.91,2.55,2.04,2.13,s,1.239,1.252,.006);
      side('interieur',-3.87,2.44,1.39,3.46,s,1.103,1.119);
      side('acier',-3.94,2.57,1.35,1.43,s,1.24,1.265,.008);
      if(!loin){
        for(let i=1;i<9;i++){
          const x=-3.92+i*.72;
          side('joints',x-.004,x+.004,2.15,3.46,s,1.239,1.247);
          side('acier',x-.008,x+.008,2.15,3.46,s,1.248,1.257,.003);
          for(let j=0;j<2;j++){const y=2.27+j*1.04;c('chrome',[x+.024,y,s*1.25],[x+.024,y,s*1.265],.012,.012,4);}
        }
        // Petits éclats de peinture irréguliers sur le bas de caisse.
        for(let i=0;i<12;i++){const x=-3.76+r()*2.38,y=1.47+r()*.37,d=.012+.027*r();
          prism(p('acier'),[[x,y],[x+d,y+.005],[x+.28*d,y+.012]],Math.min(s*1.241,s*1.244),Math.max(s*1.241,s*1.244));}
        // Coffres à outillage à bascule et baguettes d'habillage.
        for(const [x0,x1] of [[-1.08,.32],[.36,1.90]]){
          side('joints',x0,x1,1.48,1.95,s,1.239,1.252,.008);
          side('rouge',x0+.025,x1-.025,1.5,1.93,s,1.251,1.265,.008);
          side('chrome',x1-.20,x1-.055,1.72,1.765,s,1.265,1.284,.006);
        }
        // Montants, rails et cases de rangement internes, accessibles par le hayon.
        for(const x of [-3.75,-2.9,-2.05,-1.2,-.35,.5,1.35,2.2]){
          side('acier',x-.024,x+.024,1.40,3.43,s,1.04,1.10,.004);
        }
        side('bois',-3.55,2.31,1.96,2.025,s,.68,1.04,.012);
        side('bois',-3.55,2.31,2.64,2.70,s,.68,1.04,.012);
        for(let i=0;i<7;i++){
          const x=-3.42+i*.75, h=.20+.16*r();
          side('chassis',x,x+.37,2.031,2.031+h,s,.72,1.005,.02);
          side('acier',x+.09,x+.29,2.08,2.12,s,.705,.727,.004);
        }
      }
      side('acier',-4.005,-3.9,1.31,3.55,s,1.10,1.27,.015);
    }
    b('acier',-4.005,-3.9,3.42,3.58,-1.10,1.10,.018);
    if(!loin){
      // Roue de secours sanglée, malles et tasseaux de plancher visibles par l'arrière.
      tyre(p('gomme'),-3.04,1.75,-.81,.20,.36,12,true);
      c('acier',[-3.04,1.75,-.72],[-3.04,1.75,-.69],.19,.19,12);
      b('chassis',-3.48,-2.62,1.38,1.65,.53,1.035,.035);
      b('acier',-3.49,-2.61,1.645,1.685,.52,1.045,.012);
      b('chassis',-2.37,-1.62,1.38,1.69,-1.04,-.61,.03);
      for(const s of [-1,1]){
        side('gomme',-3.47,-3.39,.24,.71,s,.74,1.15,.008);
        side('gomme',-2.12,-2.04,.24,.71,s,.74,1.15,.008);
      }
      for(let i=1;i<5;i++){const z=-1.12+i*.37;b('interieur',-3.88,2.44,1.3801,1.382,z-.004,z+.004);}
    }
    // Hayon abaissé horizontalement, plateau de chargement antidérapant.
    b('acier',-5.50,-3.96,1.205,1.32,-1.20,1.20,.02);
    b('bois',-5.45,-4.01,1.32,1.35,-1.13,1.13,.009);
    for(const s of [-1,1]){
      side('chrome',-5.49,-3.98,1.30,1.37,s,1.13,1.20,.012);
      c('acier',[-5.37,1.20,s*1.05],[-4.03,.72,s*.86],.037,.044,10);
      c('chassis',[-4.05,1.22,s*.95],[-4.05,1.22,s*1.22],.07,.07,12);
      side('feux',-4.04,-3.97,.91,1.04,s,.87,1.16,.015);
    }
    if(!loin)for(let i=0;i<12;i++)b('acier',-5.40+i*.115,-5.384+i*.115,1.3501,1.36,-1.10,1.10);
    // Echelle d'accès sur le côté du plateau, inclinée et ancrée au sol.
    const lx=-4.82, lz=1.28;
    for(const dx of [-.22,.22])c('acier',[lx+dx,.025,lz+.49],[lx+dx,1.36,lz-.08], .022,.022,loin?4:12);
    for(let i=0;i<(loin?4:5);i++){const t=(i+1)/(loin?5:6),y=.025+1.335*t,z=lz+.49-.57*t;c('acier',[lx-.22,y,z],[lx+.22,y,z],.019,.019,loin?4:10);}
    // Cabine 1970 : pavillon arrondi, pare-brise incliné, calandre horizontale.
    const cab=[[2.65,1.13],[5.27,1.13],[5.473,1.34],[5.49,2.09],[5.12,3.04],[4.92,3.20],[2.91,3.20],[2.65,2.97]];
    prism(ivoire,cab,-1.17,1.17,loin?0:.065);
    prism(rouge,[[2.67,1.15],[5.27,1.15],[5.486,1.35],[5.486,1.83],[2.67,1.83]],-1.183,1.183,loin?0:.022);
    b('chrome',5.39,5.50,.97,1.16,-1.22,1.22,.035);
    // Pare-brise en deux panneaux sur le plan avant oblique, encadrement noir.
    function windshield(m,y0,y1,z0,z1,offset){
      const x=y=>5.49-(y-2.09)*.37/.95+offset;
      prism(p(m),[[x(y0)-.02,y0],[x(y0),y0],[x(y1),y1],[x(y1)-.02,y1]],z0,z1);
    }
    windshield('joints',2.19,3.00,-1.08,1.08,.018);
    for(const s of [-1,1]){
      windshield('vitres',2.24,2.95,Math.min(s*.035,s*1.035),Math.max(s*.035,s*1.035),.028);
      const z0=Math.min(s*1.17,s*1.19),z1=Math.max(s*1.17,s*1.19);
      const z2=Math.min(s*1.19,s*1.204),z3=Math.max(s*1.19,s*1.204);
      prism(joints,[[3.01,2.08],[5.25,2.08],[4.98,3.02],[3.02,3.02]],z0,z1);
      prism(vitres,[[3.08,2.15],[5.14,2.15],[4.93,2.95],[3.08,2.95]],z2,z3);
      if(loin){side('chassis',4.83,5.00,2.58,2.92,s,1.17,1.49);side('acier',3.01,3.70,.69,.825,s,.75,1.23);}
      if(!loin){
        side('joints',4.64,4.675,2.15,2.95,s,1.204,1.215);
        side('joints',2.94,2.95,1.43,2.07,s,1.184,1.196);
        side('joints',2.95,4.59,1.426,1.438,s,1.184,1.196);
        side('joints',4.59,4.60,1.43,2.07,s,1.184,1.196);
        side('chassis',3.31,3.43,.27,.68,s,.89,1.17,.01);
        side('chrome',3.04,3.22,1.94,1.99,s,1.174,1.216,.006);
        side('ocre',2.73,5.40,1.81,1.845,s,1.183,1.193);
        side('chassis',3.01,3.70,.69,.79,s,.75,1.23,.018);
        side('acier',3.01,3.70,.79,.825,s,.75,1.23,.008);
        c('chrome',[4.88,2.58,s*1.18],[4.95,2.70,s*1.42],.018,.018,10);
        side('chassis',4.83,5.00,2.58,2.92,s,1.39,1.49,.018);
        side('chrome',4.81,4.83,2.61,2.89,s,1.405,1.475,.006);
        c('joints',[5.46,2.26,s*.21],[5.30,2.64,s*.64],.012,.012,8);
      }
    }
    b('joints',5.485,5.497,1.38,1.86,-.76,.76,.006);
    if(!loin)for(let i=0;i<8;i++)b('chrome',5.498,5.50,1.40+i*.054,1.42+i*.054,-.71,.71,.003);
    for(const s of [-1,1]){
      const z=s*.96;if(!loin)c('chrome',[5.475,1.62,z],[5.495,1.62,z],.16,.16,16);
      c('phares',[5.495,1.62,z],[5.50,1.62,z],.135,.12,16);
      side('ambre',5.29,5.47,1.20,1.32,s,.97,1.19,.012);
    }
    if(!loin){
      b('joints',5.49,5.50,1.22,1.34,-.25,.25,.008);
      for(const s of [-1,1]){
        side('ambre',-3.83,-3.70,3.35,3.43,s,1.244,1.268,.008);
        side('ambre',2.29,2.42,3.35,3.43,s,1.244,1.268,.008);
      }
      // Renforts longitudinaux de toit, poignées et goulotte d'échappement.
      for(let i=0;i<7;i++){const z=-.96+i*.32;b('ivoire',-3.82,2.48,3.681,3.704,z-.018,z+.018,.008);}
      c('acier',[2.39,.54,-.74],[2.39,2.83,-1.06],.043,.043,12);
    }
    return pieces;
  }
};
})(globalThis.BITUME=globalThis.BITUME||{});
