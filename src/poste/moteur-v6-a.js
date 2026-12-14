(function(B){'use strict';B.poste=B.poste||{};
  // V6 longitudinal, deux bancs à 60°, sans carrosserie. x avant, y haut, z droite.
  const NOM='moteur-v6-a', T=2*Math.PI;
  const palette={carter:[1.125,[.29,.27,.24]],magnesium:[1.125,[.125,.119,.110]],culasses:[1.125,[.40,.37,.33]],
    couvre:[17,[.052,.057,.060]],admission:[1.25,[.53,.50,.45]],gorges:[7,[.022,.023,.024]],
    echappement:[1.125,[.23,.145,.092]],compresseurs:[1.125,[.35,.34,.31]],turbines:[1.125,[.125,.079,.049]],
    boulonnerie:[1.25,[.37,.35,.30]],durites:[7.25,[.032,.036,.041]],faisceau:[7.375,[.048,.052,.059]],
    raccords:[17,[.24,.037,.023]],courroie:[7.25,[.052,.049,.045]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Normales par sommet pondérées par angle, coupure aux arêtes usinées.
  function mesh(p,pts,faces,crease=.55){
    const adj=pts.map(()=>[]), normals=faces.map(f=>unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]))));
    faces.forEach((f,i)=>f.forEach((id,j)=>{const a=sub(pts[f[(j+1)%3]],pts[id]),b=sub(pts[f[(j+2)%3]],pts[id]);adj[id].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    faces.forEach((f,i)=>{const n=normals[i],ns=f.map(id=>{let s=[0,0,0];for(const [j,w] of adj[id])if(dot(n,normals[j])>=crease)s=add(s,mul(normals[j],w));s=unit(s);return dot(n,s)>.05?s:n;});p.tri.push([...f.map(id=>pts[id]),...ns]);});
  }
  function basis(w,prev){let u=prev?sub(prev,mul(w,dot(prev,w))):cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w);
    if(Math.hypot(...u)<1e-8)u=cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w);u=unit(u);return [u,cross(w,u)];}
  // Anneaux dans le même ordre vu de l'extrémité positive ; fermeture sans doublon de couture.
  function rings(p,rr,closed=false,crease=.55){const n=rr[0].length,k=rr.length,pts=rr.flat(),faces=[];
    for(let i=0;i<(closed?k:k-1);i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%k)*n+(j+1)%n,d=((i+1)%k)*n+j;faces.push([a,b,c],[a,c,d]);}
    if(!closed){for(let j=1;j<n-1;j++){faces.push([0,j+1,j]);const a=(k-1)*n;faces.push([a,a+j,a+j+1]);}}
    mesh(p,pts,faces,crease);
  }
  function tube(p,path,r,n,crease=.48){let prev;const rr=path.map((c,i)=>{const w=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));const [u,v]=basis(w,prev);prev=u;
    const q=Array.isArray(r)?r[i]:r;return Array.from({length:n},(_,j)=>add(c,add(mul(u,q*Math.cos(T*j/n)),mul(v,q*Math.sin(T*j/n)))));});rings(p,rr,false,crease);}
  // Profil axial fermé : la paroi interne des trompettes et entrées de turbo est réelle.
  function lathe(p,c,w,profile,n,closed=false,crease=.46){const [u,v]=basis(w);rings(p,profile.map(([x,r])=>Array.from({length:n},(_,j)=>add(add(c,mul(w,x)),add(mul(u,r*Math.cos(T*j/n)),mul(v,r*Math.sin(T*j/n)))))),closed,crease);}
  function box(p,c,l,h,w,angle,detail,bevel=.007){const u=[0,Math.cos(angle),Math.sin(angle)],v=[0,-Math.sin(angle),Math.cos(angle)],a=l/2,b=h/2,d=w/2;
    const r=Math.min(bevel,b*.45,d*.45,a*.45),outline=[];
    if(detail){for(let k=0;k<4;k++)for(let j=0;j<3;j++){// angles 0, pi/4, pi/2
      const q=k*T/4+j*Math.PI/4;outline.push([(k===0||k===3?1:-1)*(b-r)+r*Math.cos(q),(k<2?1:-1)*(d-r)+r*Math.sin(q)]);}}
    else outline.push([b,d],[-b,d],[-b,-d],[b,-d]);
    const stations=detail?[[-a,.91],[-a+r,1],[a-r,1],[a,.91]]:[[-a,1],[a,1]];
    rings(p,stations.map(([x,s])=>outline.map(([y,z])=>add(add(c,[x,0,0]),add(mul(u,y*s),mul(v,z*s))))),false,.64);
  }
  function bezier(a,b,c,d,steps){return Array.from({length:steps+1},(_,i)=>{const t=i/steps;return mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);});}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.52,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},near=o.niveau!==1;
    let state=seed(o.graine);const rnd=()=>{state=(state+0x6d2b79f5)>>>0;let t=Math.imul(state^(state>>>15),1|state);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
    const pieces=[],by={};const P=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];};
    const bx=(k,c,l,h,w,a=0,d=near,b=.007)=>box(P(k),c,l,h,w,a,d,b);
    const tu=(k,points,r,n=near?10:4)=>tube(P(k),points,r,n);
    const la=(k,c,w,profile,n=near?16:6,closed=false)=>lathe(P(k),c,w,profile,n,closed);
    const X=[1,0,0],Y=[0,1,0];
    // Carter sec, plan de joint, cloche arrière et distribution frontale.
    bx('magnesium',[-.030,.038,0],.54,.076,.226);
    bx('carter',[-.026,.117,0],.600,.123,.25);
    bx('carter',[-.022,.203,0],.595,.116,.290);
    bx('magnesium',[-.022,.079,0],.585,.023,.263,0,false);
    bx('carter',[.297,.166,0],.047,.232,.235);
    la('carter',[-.375,.15,0],X,near?[[0,.087],[.008,.109],[.031,.109],[.050,.092],[.050,.063],[0,.063]]:[[0,.09],[.05,.10],[.05,.062],[0,.062]],near?16:5,true);
    la('gorges',[-.375,.15,0],X,[[.014,.062],[.017,.062]],near?12:5);
    for(const s of [-1,1]){
      const a=s*Math.PI/6,u=[0,Math.cos(a),Math.sin(a)];
      bx('carter',[-.023,.285,s*.084],.560,.161,.176,a);
      bx('culasses',[-.024,.381,s*.143],.560,.095,.173,a);
      bx('gorges',[-.024,.422,s*.166],.565,.014,.181,a,false);
      bx('couvre',[-.024,.464,s*.190],.546,.074,.172,a,near,.012);
      // Côtes longitudinales moulées dans les couvre-culasses, plan usiné visible.
      if(near){for(let j=-2;j<=2;j++)bx('magnesium',add([-.024,.496,s*.208],[0,-s*j*.011,j*.020]),.497,.009,.009,a,false);
        for(let i=0;i<7;i++)bx('carter',[-.253+i*.073,.149,s*.132],.012,.077,.028,0,false);}
      // Trois conduits indépendants par banc, avec lèvres roulées et vrai alésage.
      for(const x of [-.205,-.024,.157]){
        const c=[x,.433,s*.082],axis=unit([0,1,-s*.045]);
        la('culasses',c,axis,[[0,.028],[.028,.028]],near?10:4);
        const pr=near?[[.017,.024],[.063,.022],[.093,.027],[.117,.038],[.124,.039],[.127,.035],[.123,.031],[.113,.031],[.089,.021],[.017,.017]]:
          [[.017,.024],[.124,.039],[.124,.030],[.017,.017]];
        la('admission',c,axis,pr,near?13:5,true);
        if(near)la('gorges',c,axis,[[.018,.016],[.020,.016]],8);
        if(near){for(const dx of [.043])la('boulonnerie',add([x+dx,.498,s*.213],mul(u,-.004)),u,[[0,.007],[.004,.007]],6);}
      }
      // Collecteur d'échappement : 3 branches, courbure continue vers le turbo arrière.
      for(const [i,x] of [-.205,-.024,.157].entries()){
        const start=[x,.354,s*.216],end=[-.304,.287+i*.010,s*(.293+.007*i)];
        tu('echappement',bezier(start,[x+.018,.332+i*.013,s*(.277+.012*i)],[-.22+i*.021,.322+i*.017,s*(.303+.010*i)],end,near?6:2),near?.0145:.017,near?8:4);
        if(near)la('boulonnerie',start,unit([0,-.43,s*.90]),[[0,.024],[.008,.024]],10);
      }
      // Deux turbocompresseurs, turbine chaude côté arrière et volute froide côté avant.
      const cy=.245,cz=s*.291;
      la('turbines',[-.351,cy,cz],X,near?[[0,.039],[.010,.041],[.031,.049],[.045,.063],[.071,.068],[.089,.052],[.089,.025],[.025,.028],[0,.030]]:[[0,.040],[.043,.061],[.089,.051],[.089,.024],[0,.030]],near?14:4,true);
      la('gorges',[-.351,cy,cz],X,[[.045,.027],[.049,.027]],near?8:4);
      la('magnesium',[-.262,cy,cz],X,[[0,.033],[.029,.033]],near?12:6);
      const cc=[-.220,cy,cz],path=[],radii=[];
      const n=near?10:4;for(let i=0;i<=n;i++){const t=i/n,ang=(-.12+t*.86)*T;
        path.push([cc[0],cy+(.040+.018*t)*Math.cos(ang),cz+s*(.040+.018*t)*Math.sin(ang)]);radii.push(.017+.012*t);}
      tu('compresseurs',path,radii,near?10:4);
      la('compresseurs',cc,X,near?[[0,.046],[.020,.047],[.045,.036],[.058,.032],[.062,.034],[.066,.034],[.066,.026],[.052,.024],[.012,.023],[0,.023]]:
        [[0,.047],[.065,.033],[.065,.024],[0,.024]],near?16:5,true);
      la('gorges',cc,X,[[.012,.022],[.016,.022]],near?10:5);
      if(near){la('boulonnerie',cc,X,[[.017,.009],[.025,.009]],8);
        for(let j=0;j<5;j++){const t=j*T/5;const q=[-.176,cy+.014*Math.cos(t),cz+.014*Math.sin(t)];tu('boulonnerie',[q,add(q,[.012,.010*Math.cos(t+.75),.010*Math.sin(t+.75)])],.003,5);}}
      const out=path[path.length-1];
      tu('compresseurs',bezier(out,add(out,[0,.032,s*.007]),[-.20,.337,s*.337],[-.165,.369,s*.326],near?5:2),.022,near?10:5);
      if(near)la('compresseurs',[-.165,.369,s*.326],unit([.035,.032,-s*.011]),[[0,.022],[.007,.025],[.013,.025],[.013,.018],[.002,.018]],10,true);
      // Durites d'eau et d'huile, colliers, rail et câbles d'allumage.
      const z=s*(.157+.005*(rnd()-.5));
      tu('durites',bezier([.280,.259,s*.116],[.302,.316,s*.233],[.176,.363,s*.276],[.104,.367,s*.237],near?7:2),.012,near?9:4);
      tu('faisceau',[[.238,.467,z],[.096,.475,z],[-.087,.475,z],[-.248,.464,z]],.006,near?8:4);
      if(!near)la('raccords',[-.015,.497,s*.254],unit([0,1,s*.45]),[[0,.008],[.014,.008]],4);
      if(near){for(const x of [-.19,-.015,.16]){const dy=.009*(rnd()-.5);tu('faisceau',bezier([x,.473,z],[x+.035,.505,z],[x+.025,.511+dy,s*.24],[x,.497,s*.254],4),.004,6);
          la('raccords',[x,.497,s*.254],unit([0,1,s*.45]),[[0,.008],[.014,.008]],8);}
        tu('durites',bezier([-.255,.285,s*.20],[-.30,.335,s*.235],[-.22,.39,s*.29],[-.106,.379,s*.255],6),.007,8);
        for(let i=0;i<5;i++){const x=-.24+i*.11;la('boulonnerie',[x,.091,s*.134],[0,0,s],[[0,.008],[.004,.008]],6);}
        la('boulonnerie',[.28,.269,s*.127],unit([-.25,.35,s*.90]),[[0,.015],[.011,.015]],10);}
    }
    // Poulies de vilebrequin, pompe et alternateur, avec courroie sombre.
    const poulies=[[.102,0,.063],[.245,.065,.037],[.18,-.099,.044]];
    for(const [y,z,r] of poulies){
      la('magnesium',[.320,y,z],X,[[0,r*.85],[.026,r]],near?12:5);
      la('courroie',[.345,y,z],X,[[0,r],[.019,r],[.022,r*.92]],near?12:5);
      la('boulonnerie',[.365,y,z],X,[[0,r*.34],[.010,r*.32]],near?8:5);
    }
    // Courroie continue : enveloppe convexe tangente aux trois poulies.
    const outline=[],count=near?20:10;
    for(let i=0;i<count;i++){const t=i*T/count,u=Math.cos(t),v=Math.sin(t);let best=poulies[0];for(const q of poulies)if(q[0]*u+q[1]*v+q[2]>best[0]*u+best[1]*v+best[2])best=q;outline.push([best,u,v]);}
    rings(P('courroie'),[[.346,.002],[.362,.002],[.362,-.003],[.346,-.003]].map(([x,dr])=>outline.map(([[y,z,r],u,v])=>[x,y+(r+dr)*u,z+(r+dr)*v])),true,.60);
    if(near){for(const [y,z] of [[.09,-.098],[.09,.098],[.25,-.09],[.25,.09]])la('boulonnerie',[.322,y,z],X,[[0,.008],[.007,.008]],6);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
