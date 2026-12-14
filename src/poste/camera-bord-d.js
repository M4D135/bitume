(function(B){'use strict';B.poste=B.poste||{};
  const NOM='camera-bord-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={corps:[7.375,[.048,.052,.054]],capot:[7,[.023,.025,.024]],
    lentille:[1.25,[.045,.082,.095]],toile:[29.125,[.075,.089,.092]],
    couture:[29.125,[.128,.134,.125]],alu:[1.125,[.22,.205,.182]],
    gomme:[7.25,[.046,.043,.039]],cable:[7.25,[.019,.021,.020]],
    poussiere:[18.125,[.143,.111,.080]],acier:[1.25,[.36,.33,.29]],
    joint:[7,[.015,.017,.019]]};
  function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux orientés : u × v = axe. Surfaces fermées, normales pondérées par angle.
  function mesh(p,rings,loop=false){const n=rings[0].length,k=rings.length,pts=rings.flat(),faces=[];
    for(let i=0;i<(loop?k:k-1);i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=((i+1)%k)*n+j,d=((i+1)%k)*n+(j+1)%n;
      faces.push([a,b,d],[a,d,c]);}
    if(!loop)for(let j=1;j<n-1;j++)faces.push([0,j+1,j],[(k-1)*n,(k-1)*n+j,(k-1)*n+j+1]);
    const sums=pts.map(()=>[0,0,0]);const normals=faces.map(f=>{const [a,b,c]=f.map(i=>pts[i]);
      const no=unit(cross(sub(b,a),sub(c,a)));for(let j=0;j<3;j++){
        const u=sub(pts[f[(j+1)%3]],pts[f[j]]),v=sub(pts[f[(j+2)%3]],pts[f[j]]);
        sums[f[j]]=add(sums[f[j]],mul(no,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return no;});
    const smooth=sums.map(unit);faces.forEach((f,i)=>{const no=normals[i];p.tri.push([...f.map(j=>pts[j]),...f.map(j=>dot(smooth[j],no)>1e-5?smooth[j]:no)]);});}
  function tube(p,points,r,n){const rings=points.map((c,i)=>{const w=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
    const u=unit(cross(Math.abs(w[2])<.9?[0,0,1]:[0,1,0],w)),v=cross(w,u);
    return Array.from({length:n},(_,j)=>add(c,add(mul(u,r[i]*Math.cos(j*TAU/n)),mul(v,r[i]*Math.sin(j*TAU/n)))));});mesh(p,rings);}
  // Profil rectangulaire tronqué, autour de l'axe longitudinal x.
  function rect(x,y,z,h,w,n,coin=.76){const q=n===4?[[1,-1],[1,1],[-1,1],[-1,-1]]:
    [[1,-coin],[1,coin],[coin,1],[-coin,1],[-1,coin],[-1,-coin],[-coin,-1],[coin,-1]];
    return q.map(([a,b])=>[x,y+a*h,z+b*w]);}
  function profil(p,rows,n,loop=false,coin=.76){mesh(p,rows.map(r=>rect(...r,n,coin)),loop);}
  function bloc(p,x,y,z,l,h,w,n=4){profil(p,[[x-l/2,y,z,h/2,w/2],[x+l/2,y,z,h/2,w/2]],n);}
  function creer(o={}){o=o&&typeof o==='object'?o:{};const loin=o.niveau===1,r=rng(o.graine),pieces=[],d={};
    const p=k=>{if(!d[k]){const [mat,couleur]=palette[k];d[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(d[k]);}return d[k];};
    const n=loin?4:8, m=loin?4:16;
    // Trépied de reportage : bol fluide, jambes télescopiques et semelles.
    const pieds=[];
    for(let i=0;i<3;i++){const a=.20+i*TAU/3,dx=Math.cos(a),dz=Math.sin(a),s=.59+.025*r();
      const f=[s*dx,.031,s*dz],t=[.082*dx,1.235,.082*dz],j=mix(f,t,.52);pieds.push(f);
      tube(p('alu'),[f,j],[.014,.016],n);tube(p('corps'),[j,t],[.022,.025],n);
      bloc(p('gomme'),f[0],.021,f[2],.085,.042,.065,n);
      if(loin){const brace=mix(f,t,.31);tube(p('alu'),[[0,.40,0],brace],[.009,.010],4);}
      if(!loin){const lock=mix(f,t,.48),lock2=mix(f,t,.555);
        tube(p('gomme'),[lock,lock2],[.027,.028],8);
        const brace=mix(f,t,.31);tube(p('alu'),[[0,.40,0],brace],[.009,.010],6);
        const off=[-.020*dz,0,.020*dx];tube(p('corps'),[add(j,off),add(t,off)],[.009,.011],6);
        tube(p('acier'),[add(lock,[.026*dx,0,.026*dz]),add(lock,[.045*dx,.025,.045*dz])],[.006,.007],6);
        tube(p('poussiere'),[mix(f,t,.025),mix(f,t,.095)],[.016,.016],8);}
    }
    if(!loin)tube(p('gomme'),[[0,.384,0],[0,.416,0]],[.028,.028],8);
    tube(p('corps'),[[0,1.20,0],[0,1.275,0],[0,1.325,0]],[.085,.082,.048],loin?4:12);
    if(!loin){tube(p('alu'),[[0,1.267,0],[0,1.281,0]],[.087,.087],16);
      bloc(p('alu'),-.012,1.329,0,.22,.025,.15,8);
      tube(p('acier'),[[.006,1.29,-.07],[.006,1.29,-.11]],[.025,.025],12);}
    tube(p('alu'),[[-.035,1.272,.071],[-.40,1.14,.19]],[.009,.009],n);
    tube(p('gomme'),[[-.40,1.14,.19],[-.52,1.10,.23]],[.015,.017],loin?4:10);
    // Magnésium sombre, arrière batterie, objectif à l'avant (+x).
    profil(p('corps'),[[-.30,1.466,0,.116,.088],[-.255,1.475,0,.133,.105],
      [.125,1.477,0,.132,.102]],n);
    bloc(p('capot'),-.322,1.464,0,.080,.19,.158,n);
    tube(p('joint'),[[.11,1.485,0],[.295,1.485,0]],[.074,.070],m);
    if(!loin){for(const x of [.156,.217,.27]){tube(p('gomme'),[[x,1.485,0],[x+.026,1.485,0]],[.082,.082],16);
      for(let j=0;j<12;j++){const a=j*TAU/12,y=1.485+.081*Math.cos(a),z=.081*Math.sin(a);
        tube(p('corps'),[[x+.003,y,z],[x+.023,y,z]],[.0024,.0024],4);}}}
    // Pare-soleil ouvert : quatre anneaux parcourus en boucle, aucun disque à l'entrée.
    profil(p('capot'),[[.285,1.485,0,.082,.089],[.455,1.485,0,.124,.145],
      [.455,1.485,0,.111,.132],[.285,1.485,0,.071,.078]],n,true,.82);
    tube(p('lentille'),loin?[[.296,1.485,0],[.313,1.485,0]]:[[.296,1.485,0],[.314,1.485,0],[.321,1.485,0],[.324,1.485,0]],loin?[.061,.063]:[.061,.063,.050,.025],m);
    if(loin)bloc(p('corps'),-.11,1.565,-.135,.19,.075,.075,4);
    if(!loin){tube(p('alu'),[[.287,1.485,0],[.291,1.485,0]],[.067,.067],16);
      // Bord extérieur en caoutchouc, avec lèvre usée et vis de fixation.
      profil(p('gomme'),[[.443,1.485,0,.125,.146],[.457,1.485,0,.126,.147],
        [.457,1.485,0,.116,.137],[.443,1.485,0,.115,.136]],8,true,.82);
      for(const z of [-.102,.102])for(const x of [-.23,.085])tube(p('acier'),[[x,1.435,z],[x,1.435,z*1.065]],[.004,.004],6);
      // Viseur déporté avec œilleton, manette de zoom sans inscription.
      bloc(p('corps'),-.11,1.565,-.135,.19,.075,.075,8);
      tube(p('gomme'),[[-.195,1.565,-.155],[-.247,1.565,-.155]],[.036,.041],12);
      bloc(p('corps'),.006,1.445,.121,.11,.050,.037,8);
      bloc(p('gomme'),.006,1.473,.128,.045,.009,.025,4);
      for(let i=0;i<5;i++)bloc(p('joint'),-.24+i*.017,1.377,.104,.010,.030,.004,4);
      tube(p('gomme'),[[.022,1.245,.071],[.022,1.245,.109]],[.031,.028],12);
    }
    // Housse en nylon, drapée sur la poignée et les épaules ; plis dissymétriques.
    const xs=loin?[-.315,-.10,.15]:[-.315,-.272,-.205,-.13,-.055,.024,.10,.15];
    const rings=xs.map((x,i)=>{const t=i/(xs.length-1),w=.108+.019*Math.sin(Math.PI*t)+(loin?0:.006*Math.sin(i*2.7));
      const top= i===Math.floor(xs.length/2)?1.7:1.662+.028*Math.sin(Math.PI*t);
      const bottom=1.443-.025*Math.sin(Math.PI*t)+(loin?0:.012*Math.sin(i*2.1));
      const y=(top+bottom)/2;return rect(x,y,0,(top-bottom)/2,w,n,.72).map((v,j)=>{
        if(loin)return v;const dr=(r()-.5)*.009;const pli=i===0||i===xs.length-1?0:.008*Math.sin(i*2.6+j*1.5);return [v[0],j<2?v[1]:v[1]+dr+pli,v[2]+(j<2?0:dr+pli)];});});
    mesh(p('toile'),rings);
    if(!loin){for(const j of [2,7])tube(p('couture'),rings.map(rr=>add(rr[j],[0,.002,Math.sign(rr[j][2])*.002])),xs.map(()=>.0028),5);
      for(const x of [-.278,.113]){const index=x<0?1:6;const rr=rings[index];tube(p('couture'),[rr[6],rr[7],rr[0],rr[1],rr[2],rr[3]].map(v=>add(v,[0,.003,0])),Array(6).fill(.0025),5);}
      // Traces de frottement discrètes sur le sabot arrière et les pieds.
      for(let i=0;i<5;i++){const x=-.336+.026*r(),y=1.405+.06*r();bloc(p('poussiere'),x,y,.0805,.008+.012*r(),.003,.002,4);}
    }
    // Câble de régie : sortie arrière, boucle de service, descente jusqu'au sol.
    const q=.035*(r()-.5);
    const path=loin?[[-.355,1.43,.04],[-.48,1.20,.12],[-.19,.58,.21],[.13,.025,.37],[.44,.012,.42+q]]:
      [[-.355,1.43,.04],[-.405,1.407,.045],[-.47,1.33,.08],[-.48,1.23,.12],[-.41,1.16,.145],[-.29,1.18,.15],[-.20,1.12,.16],[-.15,.88,.18],[-.19,.58,.21],[-.10,.30,.23],[.04,.055,.32],[.13,.025,.37],[.28,.012,.38],[.44,.012,.42+q],[.53,.012,.49+q]];
    const courbe=loin?path:[path[0],...path.slice(1).flatMap((b,i)=>[mix(path[i],b,.25),mix(path[i],b,.75)]),path[path.length-1]];
    tube(p('cable'),courbe,courbe.map(()=>loin?.006:.0055),loin?4:8);
    if(!loin)tube(p('joint'),[[-.346,1.43,.04],[-.388,1.417,.044]],[.012,.011],10);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[2.0,5.0],pas:35,souplesse:0,rayon:.76,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
