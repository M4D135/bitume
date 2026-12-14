(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 70;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const u=unit(cross(Math.abs(d[1])>.9?[1,0,0]:[0,1,0],d));return [u,cross(d,u)];}
  // Surfaces fermées, normales pondérées par angle, pli local si la concavité l'exige.
  function mesh(p,V,F){const N=V.map(()=>[0,0,0]), normals=[];
    for(const f of F){const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));normals.push(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(V[f[(j+1)%3]],V[i]),b=sub(V[f[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const S=N.map(unit);F.forEach((f,i)=>{const n=normals[i];p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(S[j],n)>1e-5?S[j]:n)]);});
  }
  // Profil axial orienté : pôles et anneaux, y compris intérieur des corolles.
  function profile(p,a,d,rows,n,u,v,phase=0){const V=[],F=[],rings=[];
    for(const [t,r,ell=1,lip=0] of rows){const c=add(a,mul(d,t)),ring=[];
      if(!r){ring.push(V.length);V.push(c);}else for(let j=0;j<n;j++){const k=phase+j*TAU/n,rr=r*(1+lip*Math.cos(k));ring.push(V.length);V.push(add(c,add(mul(u,rr*Math.cos(k)),mul(v,rr*ell*Math.sin(k)))));}rings.push(ring);}
    for(let i=0;i<rings.length-1;i++){const A=rings[i],B=rings[i+1];for(let j=0;j<n;j++){const k=(j+1)%n;
      if(A.length===1)F.push([A[0],B[k],B[j]]);else if(B.length===1)F.push([A[j],A[k],B[0]]);else F.push([A[j],A[k],B[k]],[A[j],B[k],B[j]]);}}
    mesh(p,V,F);
  }
  function spindle(p,a,b,w,h,n=4){const d=unit(sub(b,a)),[u,v]=frame(d);profile(p,a,d,[[0,0],[Math.hypot(...sub(b,a))*.42,w,h/w],[Math.hypot(...sub(b,a)),0]],n,u,v);}
  function stem(p,point,r,n,low){const V=[],F=[];const rows=low?[0,1]:[0,.46,1];
    // Anneaux horizontaux, ordre direct autour de +y. Ancrage exactement au sol.
    for(const t of rows){const c=point(t);if(t===1){V.push(c);break;}for(let j=0;j<n;j++){const a=j*TAU/n;V.push(add(c,[r*(1-.45*t)*Math.cos(a),0,-r*(1-.45*t)*Math.sin(a)]));}}
    for(let j=1;j<n-1;j++)F.push([0,j+1,j]);
    if(!low)for(let j=0;j<n;j++){const k=(j+1)%n;F.push([j,k,k+n],[j,k+n,j+n]);}
    const off=low?0:n;for(let j=0;j<n;j++)F.push([off+j,off+(j+1)%n,V.length-1]);mesh(p,V,F);
  }
  // Feuille à nervure saillante : sections à losange, marge asymétrique et dentée.
  function leaf(p,a,az,l,w,rise,low,narrow){const d=[Math.cos(az),0,Math.sin(az)],side=[-d[2],0,d[0]],down=[0,-1,0],roll=.52*Math.sin(az*1.7);
    const u=add(mul(side,Math.cos(roll)),mul(down,Math.sin(roll))),v=add(mul(down,Math.cos(roll)),mul(side,-Math.sin(roll)));
    const sections=low?[[0,0],[.40,w],[1,0]]:narrow?[[0,0],[.35,w],[1,0]]:[[0,0],[.24,w*.88],[.43,w],[.69,w*.66],[1,0]];
    const V=[],F=[],R=[];for(const [t,width] of sections){const c=add(a,add(mul(d,l*t),[0,rise*t+.047*Math.sin(Math.PI*t)*(!narrow?1:.45),0]));
      if(!width){R.push([V.length]);V.push(c);}else{const k=V.length,th=width*(narrow?.13:.18);R.push([k,k+1,k+2,k+3]);V.push(add(c,mul(u,width)),add(c,mul(v,th)),add(c,mul(u,-width*.88)),add(c,mul(v,-th*1.6)));}}
    for(let i=0;i<R.length-1;i++){const A=R[i],B=R[i+1];for(let j=0;j<4;j++){const k=(j+1)%4;if(A.length===1)F.push([A[0],B[k],B[j]]);else if(B.length===1)F.push([A[j],A[k],B[0]]);else F.push([A[j],A[k],B[k]],[A[j],B[k],B[j]]);}}mesh(p,V,F);
  }
  function twig(p,a,b,r){const [u,v]=frame(unit(sub(b,a)));const V=[0,1,2].map(j=>add(a,add(mul(u,r*Math.cos(j*TAU/3)),mul(v,r*Math.sin(j*TAU/3)))));V.push(b);mesh(p,V,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);}
  function bell(p,a,az,L,R){const d=unit([Math.cos(az),-.55,Math.sin(az)]),[side,up]=frame(d),u=mul(up,-1),v=side;
    // Tube évasé à gorge ouverte : retour de la lèvre vers un fond intérieur.
    profile(p,a,d,[[0,0],[L*.24,R*.66,.87],[L,R,1.10,.21],[L*.99,R*.67,.98,.18],[L*.35,0]],5,u,v);
  }
  function fireflower(p,heart,a,az,L){const d=unit([Math.cos(az),.12,Math.sin(az)]),[u,v]=frame(d);
    const c=a;for(let j=0;j<4;j++){const q=j*TAU/4+.21,rad=add(mul(u,Math.cos(q)),mul(v,Math.sin(q)));
      spindle(p,c,add(c,add(mul(rad,L),mul(d,.010))),L*.59,L*.13,3);}
    spindle(heart,c,add(c,mul(d,.016)),.004,.003,3);
  }
  const palettes={
    printemps:{tige:[.065,.13,.025],feuille:[.085,.19,.035],ombre:[.045,.105,.023],pourpre:[.35,.055,.16],rose:[.48,.10,.25],bouton:[.13,.21,.045]},
    ete:{tige:[.075,.14,.026],feuille:[.055,.128,.024],ombre:[.027,.073,.014],pourpre:[.42,.045,.18],rose:[.58,.092,.29],bouton:[.17,.085,.075]},
    automne:{tige:[.14,.12,.038],feuille:[.095,.11,.031],ombre:[.052,.065,.018],pourpre:[.34,.057,.14],rose:[.47,.10,.24],bouton:[.18,.12,.049]},
    hiver:{tige:[.15,.12,.075],feuille:[.075,.079,.034],ombre:[.041,.048,.023],pourpre:[.18,.125,.075],rose:[.21,.16,.10],bouton:[.19,.15,.09]}
  };
  B.poste['digitales']={placement:{recul:[.65,3.8],pas:2.05,souplesse:.71,rayon:1.35,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),low=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne', P=palettes[saison];
      const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],by=Object.create(null);function piece(n,c){if(!by[n]){by[n]={nom:'poste-digitales-'+n,tri:[],mat:27,couleur:c.slice(),groupe:'digitales'};pieces.push(by[n]);}return by[n];}
      const tige=piece('tiges',P.tige),fl=piece('feuilles',P.feuille),dark=piece('feuilles-ombre',P.ombre);
      const dry=saison==='hiver',spring=saison==='printemps',fall=saison==='automne';
      const positions=[[-.62,-.28],[-.35,.36],[.02,-.25],[.38,.26],[.68,-.15],[-.06,.64],[-.66,.19],[-.28,-.57],[.31,-.54],[.73,.34]];
      positions.forEach(([x,z],i)=>{const r=rng(s^Math.imul(i+1,0x9e3779b1)),fox=i<6,phase=r()*TAU;
        x=x*.85+.13*(r()-.5);z=z*.85+.13*(r()-.5);
        const h=(i===2?1.27:.89+.34*r())*(spring?.82:1),lean=.045+.07*r(),dx=lean*Math.cos(phase)+.10*wind,dz=lean*Math.sin(phase);
        const point=t=>{const b=low?t:t<=.46?.46*t:.46*.46+1.46*(t-.46);return [x+dx*b,h*t,z+dz*b];};stem(tige,point,fox?.009:.006,low?3:5,low);
        const count=low?(dry?1:2):dry?(fox?2:1):fox?4:6;
        for(let j=0;j<count;j++){const az=phase+j*2.399963, t=fox?.035+j*.087:.095+j*.090;
          const l=(fox?.30:.20)*(1-.09*j)*(.84+.25*r()),w=(fox?.060:.021)*(1-.09*j)*(.84+.23*r());
          leaf(j%2?dark:fl,point(t),az,l,w,fox?.10:.08,low,!fox);}
        const n=low?2:fox?7:4;
        for(let j=0;j<n;j++){const t=low?.71+j*.21:fox?.61+j*.052:.70+j*.077,a=point(t),az=phase+(fox?.52:2.399963)*j+.20*(r()-.5);
          const d=[Math.cos(az),0,Math.sin(az)],q=add(a,add(mul(d,fox?.022:.019),[0,.007,0]));
          const L=(fox?.075:.034)*(1-.065*j)*(.88+.21*r()),R=(fox?.020:.008)*(1-.065*j);
          const capsule=dry||spring||(fall&&((i+j)%4===0||j===n-1));
          if(capsule){const color=dry?[.18,.135,.075]:spring?P.bouton:[.19,.12,.045];const bud=piece(dry||fall?'capsules':'boutons',color);
            const bout=add(q,[0,fox?.020:.039,0]);
            spindle(bud,a,bout,fox?.008:.004,fox?.006:.003,low?3:4);
            if(!fox&&fall&&j===n-1&&!low){const soie=piece('soies',[.48,.43,.33]);for(let k=0;k<3;k++)spindle(soie,bout,add(bout,[.012*Math.cos(az+k*2.1),.024,.012*Math.sin(az+k*2.1)]),.004,.003,3);}
            continue;}
          const clair=(i+j)%3===0, couleur=fox?P.pourpre:P.rose;
          const cor=piece((fox?'cloches-pourpres':'fleurs-roses')+(clair?'-claires':''),clair?couleur.map((c,k)=>Math.min(1,c*(k===1?1.65:1.24))):couleur);
          if(low){spindle(cor,a,add(q,add(mul(d,L),[0,fox?-.018:.012,0])),R*1.25,R*.80,3);}
          else {twig(tige,a,q,fox?.0035:.0022);if(fox)bell(cor,q,az,L,R);else fireflower(cor,piece('coeurs',[.31,.16,.075]),q,az,L);}
        }
        if(!low)spindle(piece('sommites',P.bouton),point(.96),add(point(1),[0,.022,0]),fox?.007:.004,fox?.005:.003,3);
      });
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
