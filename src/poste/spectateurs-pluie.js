(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, NOM='spectateurs-pluie';
  // Cirés satinés, toile mouillée, caoutchouc, peau et acier : RGB linéaire.
  const palette={ocre:[17,[.43,.235,.045]],marine:[17,[.023,.053,.085]],olive:[17,[.076,.103,.045]],
    jean:[29.125,[.043,.061,.084]],pantalon:[29.125,[.061,.050,.042]],
    peau:[18.125,[.43,.253,.168]],peauF:[18.125,[.23,.119,.065]],
    bordeaux:[29.125,[.205,.027,.039]],ardoise:[29.125,[.032,.046,.057]],
    sauge:[29.125,[.095,.133,.105]],bottes:[7.25,[.021,.023,.024]],
    metal:[1.125,[.26,.28,.30]],sombre:[7,[.017,.017,.016]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 123;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales lissées pondérées par angle, indépendantes d'un volume à l'autre.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));faces.push(n);
      for(let j=0;j<3;j++){const a=sub(p[t[(j+1)%3]],p[t[j]]),b=sub(p[t[(j+2)%3]],p[t[j]]);
        ns[t[j]]=add(ns[t[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-10?unit(n):[0,1,0]);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],faces[i])>1e-6?smooth[j]:faces[i])]));}
  // Anneaux elliptique le long d'une ligne, coordonnées locales x avant, z largeur.
  // Les extrémités sont fermées et les plis modulent le rayon sans texture.
  function tube(piece,rings,n,tr,fold=0,phase=0){const p=[],f=[];
    rings.forEach(([c,w,d],k)=>{const axis=unit(sub(rings[Math.min(k+1,rings.length-1)][0],rings[Math.max(k-1,0)][0]));
      const ref=Math.abs(axis[2])<.9?[0,0,1]:[0,1,0],u=unit(sub(ref,mul(axis,dot(ref,axis)))),v=cross(axis,u);
      for(let i=0;i<n;i++){const a=TAU*i/n,rr=1+fold*(.65*Math.sin(3*a+phase+k*.9)+.35*Math.cos(5*a-phase+k*.7));
        p.push(tr(add(c,add(mul(u,w*rr*Math.cos(a)),mul(v,d*rr*Math.sin(a))))));}});
    const lo=p.length,hi=lo+1;p.push(tr(rings[0][0]),tr(rings[rings.length-1][0]));
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([lo,j,i],[hi,(rings.length-1)*n+i,(rings.length-1)*n+j]);
      for(let k=0;k<rings.length-1;k++){const a=k*n+i,b=k*n+j;f.push([a,b,b+n],[a,b+n,a+n]);}}
    mesh(piece,p,f);}
  const identity=p=>p;
  function rod(piece,a,b,r,n){tube(piece,[[a,r,r],[b,r,r]],n,identity);}
  function ell(piece,c,rx,ry,rz,n,tr,detail){const ts=detail?[-.94,-.68,-.30,.16,.58,.89]:[-.64,.52];
    const p=[tr(add(c,[0,-ry,0])),tr(add(c,[0,ry,0]))],f=[];
    for(const t of ts){const q=Math.sqrt(1-t*t);for(let i=0;i<n;i++){const a=TAU*i/n;p.push(tr(add(c,[rx*q*Math.sin(a),ry*t,rz*q*Math.cos(a)])));}}
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([0,2+j,2+i]);const m=2+(ts.length-1)*n;f.push([1,m+i,m+j]);
      for(let k=0;k<ts.length-1;k++){const a=2+k*n+i,b=2+k*n+j;f.push([a,b,b+n],[a,b+n,a+n]);}}mesh(piece,p,f);}
  // Capuche creuse : surface extérieure, bord roulé puis doublure vers le fond.
  function hood(piece,c,w,h,n,tr){const profile=[[-.125,.40],[-.103,.82],[-.061,1],[.025,1.02],[.068,.94],[.076,.83],[.043,.79],[-.046,.70],[-.09,.30]];
    const p=[],f=[];for(const [x,r] of profile)for(let i=0;i<n;i++){const a=TAU*i/n;p.push(tr(add(c,[x,h*r*Math.sin(a),w*r*Math.cos(a)])));}
    const lo=p.length,hi=lo+1;p.push(tr(add(c,[-.136,0,0])),tr(add(c,[-.10,0,0])));
    // Dans le plan yz, z puis y décrit le sens négatif autour de x.
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([lo,i,j],[hi,(profile.length-1)*n+j,(profile.length-1)*n+i]);
      for(let k=0;k<profile.length-1;k++){const a=k*n+i,b=k*n+j;f.push([a,b+n,b],[a,a+n,b+n]);}}mesh(piece,p,f);}
  // Trois morphologies (petite, fine, forte), deux exemplaires de chacune.
  // Les paires regardent vers le bord de piste (-z), pas vers un point unique.
  const people=[
    [-1.94,.04,1.78,.215,.132,-1.47,'marine','jean','peau',0],
    [-1.35,.17,1.59,.188,.115,-1.82,'ocre','pantalon','peau',1],
    [-.28,.25,1.84,.249,.157,-1.60,'olive','jean','peauF',2],
    [.30,.07,1.73,.207,.126,-1.33,'marine','pantalon','peau',3],
    [1.36,.13,1.61,.188,.118,-1.42,'ocre','jean','peauF',4],
    [1.94,.30,1.81,.247,.155,-1.76,'olive','pantalon','peau',5]];
  function canopy(piece,metal,grip,top,R,n,detail,phase){const axis=unit(sub(top,grip)),u=unit(cross(axis,[0,0,1])),v=cross(axis,u);
    const local=(r,a,y)=>add(top,add(mul(axis,y),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
    const edge=a=>R*(1-.055*(1-Math.cos(8*(a-phase)))/2), height=(t,a)=>-.245*t*t-.024*t**4*(1-Math.cos(8*(a-phase)))/2;
    const rings=detail?[.18,.40,.65,.84,1]:[1],p=[top],f=[];
    for(const t of rings)for(let i=0;i<n;i++){const a=TAU*i/n+phase;p.push(local(t*edge(a),a,height(t,a)));}
    // Coque fine, envers réel; la tension creuse légèrement les huit panneaux.
    for(const t of rings.slice().reverse())for(let i=0;i<n;i++){const a=TAU*i/n+phase;p.push(local(t*edge(a),a,height(t,a)-.009));}
    const end=p.length;p.push(add(top,mul(axis,-.009)));
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([0,1+i,1+j],[end,end-n+j,end-n+i]);
      for(let k=0;k<2*rings.length-1;k++){const a=1+k*n+i,b=1+k*n+j;f.push([a,a+n,b+n],[a,b+n,b]);}}
    // Les couronnes u,v sont directes autour de l'axe : sommet orienté vers le ciel.
    mesh(piece,p,f);rod(metal,sub(grip,mul(axis,.07)),add(top,mul(axis,.018)),.007,detail?8:4);
    if(detail){for(let i=0;i<8;i++){const a=phase+i*TAU/8,mid=local(R*.52,a,height(.52,a)-.016),tip=local(edge(a),a,height(1,a)-.019);
        rod(metal,add(top,mul(axis,-.018)),mid,.003,5);rod(metal,mid,tip,.003,5);}
      ell(metal,add(top,mul(axis,.016)),.013,.018,.013,8,identity,false);}}
  function creer(options){const o=options&&typeof options==='object'?options:{},detail=o.niveau!==1,r=rng(seed(o.graine)),pieces=[],by={};
    const piece=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];};
    const umbrellas=[];
    people.forEach(([X,Z,H,W,D,yaw,c,p,s,i])=>{const h=H+(.025*(r()-.5)),angle=yaw+.09*(r()-.5),cs=Math.cos(angle),sn=Math.sin(angle),phase=r()*TAU;
      const tr=a=>[X+.05*(i%2?1:-1)+a[0]*cs-a[2]*sn,a[1],Z+a[0]*sn+a[2]*cs];
      const pos=(x,y,z)=>[x,y*h,z], n=detail?12:4, limb=detail?10:4, skin=piece(s),coat=piece(c),pants=piece(p),boots=piece('bottes');
      const lean=[.025,.045,-.025,.065,.028,-.03][i], shoulder=pos(lean,.81,0),hip=pos(0,.51,0);
      // Ciré évasé à l'ourlet, épaules tombantes, taille et plis sous tension.
      const rings=[[pos(-.015,[.42,.39,.45,.43,.40,.45][i],0),W*1.03,D*1.06],[pos(0,.47,0),W*1.02,D*1.03],[hip,W*.95,D*.99],
        [pos(lean*.48,.62,0),W*.87,D*.91],[pos(lean*.80,.73,0),W*1.00,D],[shoulder,W*.99,D*.91],
        [pos(lean,.845,0),W*.66,D*.68],[pos(lean,.865,0),W*.36,D*.54]];
      tube(coat,detail?rings:[rings[0],rings[4],rings[7]],n,tr,detail?.065:0,phase);
      // Pantalons asymétriques, deux appuis réels; bottes avec pointe vers l'avant.
      for(const side of [-1,1]){const z=side*W*.45,knee=pos(.025+side*[.055,-.035,.035,.075,-.045,.04][i],.29,z*1.14),ankle=pos(side*[.085,.06,.045,.095,.07,.07][i]-.015,.105,z*1.27),a=pos(-.018,.51,z);
        const legR=W*.43;const rr=[[ankle,legR*.64,legR*.69],[mix(ankle,knee,.55),legR*.76,legR*.80],[knee,legR*.85,legR*.88],[mix(knee,a,.52),legR*.97,legR],[a,legR*.86,legR*.90]];
        tube(pants,detail?rr:[rr[0],rr[2],rr[4]],limb,tr,detail?.065:0,phase+side);
        const foot=[ankle[0]+.050,.058,ankle[2]],sole=[foot[0],0,foot[2]],length=.130*(h/1.76);
        if(detail)tube(boots,[[sole,legR*.84,length*.91],[add(sole,[0,.025,0]),legR*.91,length],
          [[foot[0],.062,foot[2]],legR*.86,length*.85],[[ankle[0]+.020,.100,foot[2]],legR*.78,length*.63],
          [add(ankle,[0,.028,0]),legR*.74,legR*.73],[add(ankle,[0,.075,0]),legR*.73,legR*.72]],10,tr);
        else ell(boots,foot,length,.058,legR*.83,4,tr,false);}
      // Gestes : prise de parapluie, main au col, poche, bras croisés ou regard désigné.
      const grip=pos(.22,.705,W*.74), ends=[[[.11,.53,-W*.83],null],[[.13,.73,-W*.55],[.13,.56,W*.76]],
        [[.14,.55,-W*.60],null],[[.18,.64,W*.42],[.18,.66,-W*.42]],[[.10,.53,-W*.85],null],[[.34,.73,-W*.48],[.11,.55,W*.80]]];
      for(const side of [-1,1]){const holder=i%2===0&&side===1, e=holder?grip:pos(...ends[i][side===-1?0:1]);
        const a=add(shoulder,[0,.012,side*W*.67]), elbow=pos(holder?.10:(i===3?.17:.025),holder?.65:(i===5&&side===-1?.69:.64),side*W*1.18),armR=W*.34;
        const rr=[[a,armR*.75,armR*.76],[mix(a,elbow,.25),armR*1.03,armR*.99],[elbow,armR*.86,armR*.93],
          [mix(elbow,e,.54),armR*.77,armR*.8],[e,armR*.62,armR*.66]];
        tube(coat,detail?rr:[rr[0],rr[2],rr[4]],limb,tr,detail?.078:0,phase-side);
        const hand=add(e,mul(unit(sub(e,elbow)),.032));ell(skin,hand,.033,.052,.035,detail?8:4,tr,detail);
        if(holder)umbrellas[i/2]={grip:tr(hand),h,phase};}
      // Capuches à vrai creux et visage modelé, volontairement sans texture.
      const head=pos(lean+.016,.925,0),hw=.079*(h/1.76),hh=.112*(h/1.76);
      if(detail){hood(coat,head,hw*1.30,hh*1.21,16,tr);
        ell(skin,add(head,[.035,-.005,0]),.080,hh*.91,hw,14,tr,true);
        ell(skin,add(head,[.108,-.009,0]),.023,.027,.017,8,tr,false);
        for(const side of [-1,1]){ell(piece('sombre'),add(head,[.105,.018,side*.031]),.004,.0035,.011,6,tr,false);
          const a=add(head,[.101,.035,side*.021]),b=add(head,[.095,.032,side*.045]);rod(piece('sombre'),tr(a),tr(b),.0025,4);}
        const lip=add(head,[.108,-.043,0]);rod(piece('sombre'),tr(add(lip,[-.004,-.001,-.017])),tr(lip),.002,4);
        rod(piece('sombre'),tr(lip),tr(add(lip,[-.004,-.001,.017])),.002,4);
      }else{ell(coat,add(head,[-.030,0,0]),.107,hh*1.20,hw*1.28,4,tr,false);
        ell(skin,add(head,[.055,-.003,0]),.070,hh*.88,hw*.86,4,tr,false);}
      if(detail){const dark=piece('sombre');
        // Fermeture, deux poches obliques et pressions sans inscriptions.
        for(const side of [-1,1]){const a=pos(D*.86,.55,side*W*.59),b=pos(D*.96+lean*.35,.59,side*W*.35);rod(dark,tr(a),tr(b),.0032,5);}
        const a=pos(D*1.05,.49,0),b=pos(D*1.04+lean*.7,.72,0),cc=pos(D*.86+lean,.825,0);
        rod(dark,tr(a),tr(b),.004,5);rod(dark,tr(b),tr(cc),.004,5);
      }
      if(i%2===1){const u=umbrellas[(i-1)/2];u.h=Math.max(u.h,h);}
    });
    umbrellas.forEach((u,i)=>{const x=[-1.63,.02,1.68][i],z=[-.025,.12,.17][i],w=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const top=[x*.86+u.grip[0]*.14+.035*w,u.h+.41,z*.76+u.grip[2]*.24+.045*w],R=[.755,.78,.745][i];canopy(piece(['bordeaux','ardoise','sauge'][i]),piece('metal'),u.grip,top,R,detail?40:8,detail,u.phase);});
    return pieces;}
  B.poste[NOM]={placement:{recul:[2.6,6],pas:6.4,souplesse:.08,rayon:2.65,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
