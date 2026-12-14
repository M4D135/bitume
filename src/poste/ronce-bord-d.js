(function(B){'use strict';B.poste=B.poste||{};
  const NOM='ronce-bord-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 557;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(w,u)];}
  // Faces orientées explicitement, normales pondérées par angle, pli local si nécessaire.
  function mesh(p,pts,faces){const ns=pts.map(()=>[0,0,0]), fn=[];
    for(const f of faces){const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){const k=f[j],a=sub(pts[f[(j+1)%3]],pts[k]),b=sub(pts[f[(j+2)%3]],pts[k]);ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const sm=ns.map(unit);faces.forEach((f,i)=>p.tri.push([...f.map(k=>pts[k]),...f.map(k=>dot(sm[k],fn[i])>1e-6?sm[k]:fn[i])]));
  }
  function tube(p,centres,rayons,n,guide){const pts=[],f=[];centres.forEach((c,j)=>{const w=unit(sub(centres[Math.min(j+1,centres.length-1)],centres[Math.max(0,j-1)]));const u=unit(sub(guide,mul(w,dot(w,guide)))),v=cross(w,u);
    // Cadre continu : toutes les tiges de la ronce restent non verticales aux nœuds.
    for(let i=0;i<n;i++){const a=i*TAU/n;pts.push(add(c,add(mul(u,rayons[j]*Math.cos(a)),mul(v,rayons[j]*Math.sin(a)))));}});
    for(let j=0;j<centres.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    const a=pts.length,b=a+1,k=(centres.length-1)*n;pts.push(centres[0],centres[centres.length-1]);for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,k+i,k+j]);}mesh(p,pts,f);
  }
  function thorn(p,a,b,r,n){const w=unit(sub(b,a)),[u,v]=frame(w),pts=[a,b],f=[];for(let i=0;i<n;i++){const t=i*TAU/n;pts.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,k,j],[1,j,k]);}mesh(p,pts,f);}
  function tetra(p,a,b,r){const w=unit(sub(b,a)),[u,v]=frame(w),pts=[b];for(let i=0;i<3;i++){const t=i*TAU/3;pts.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}mesh(p,pts,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);}
  // Limbe nervuré, légèrement vrillé, avec dents irrégulières et pointe recourbée.
  function leaf(p,a,d,len,w,roll,r,far){const u=unit(d),v0=unit(cross([0,1,0],u)),n0=cross(u,v0),v=add(mul(v0,Math.cos(roll)),mul(n0,Math.sin(roll))),n=cross(u,v);
    const coords=far?[[0,0],[.57,-1],[1,.20],[.57,1]]:[[0,0],[.19,-.68],[.34,-1],[.45,-.79],[.58,-.91],[.75,-.53],[1,0],[.73,.54],[.58,.88],[.46,.75],[.33,1],[.18,.65]];
    const pts=coords.map(([t,s])=>add(a,add(mul(u,t*len),add(mul(v,s*w*(.90+.10*r())),mul(n,len*(-.08*t*t+.035*s*s+.055*s*t))))));
    const mid=add(a,add(mul(u,.44*len),mul(n,.022*len))),k=pts.length;pts.push(add(mid,mul(n,.021*len)),sub(mid,mul(n,.018*len)));
    const f=[];for(let i=0;i<k;i++){const j=(i+1)%k;f.push([k,i,j],[k+1,j,i]);}mesh(p,pts,f);
  }
  function berry(p,c,r){const pts=[add(c,[0,r,0]),add(c,[0,-r,0])],f=[];for(let j=0;j<4;j++){const a=j*TAU/4;pts.push(add(c,[r*Math.cos(a),0,r*Math.sin(a)]));}for(let j=0;j<4;j++){const a=2+j,b=2+(j+1)%4;f.push([0,b,a],[1,a,b]);}mesh(p,pts,f);}
  B.poste[NOM]={placement:{recul:[.55,2.1],pas:1.55,souplesse:.52,rayon:.91,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},far=o.niveau===1,g=seed(o.graine),s=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const teintes={bois:[26,[.077,.040,.026]],jeune:[27,[.084,.092,.032]],epines:[26,[.157,.068,.035]],fruit:[7,[.017,.009,.023]],rouge:[7,[.223,.022,.031]],fleur:[27,[.64,.52,.48]],coeur:[27,[.43,.30,.055]]};
    const feuilles={printemps:[[.075,.135,.029],[.10,.19,.042],[.045,.085,.020]],ete:[[.029,.064,.012],[.056,.105,.023],[.082,.123,.032]],automne:[[.052,.066,.015],[.084,.089,.023],[.128,.058,.024]],hiver:[[.069,.055,.022],[.112,.067,.027],[.038,.043,.013]]};
    feuilles[s].forEach((c,i)=>teintes['limbe'+i]=[27,c]);const pieces=[],by={};function p(k){if(!by[k]){const [mat,couleur]=teintes[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];}
    const phase=rng(g)()*TAU;const canes=[];
    for(let i=0;i<5;i++){const r=rng(g^Math.imul(i+1,0x9e3779b1)),az=phase+i*TAU/5+.28*(r()-.5),d=[Math.cos(az),0,Math.sin(az)],side=[-d[2],0,d[0]],reach=.48+.16*r()+(i===4?.13:0),h=.25+.18*r()+(i===0?.12:0)-(i===4?.10:0),root=add(mul(d,.055+.065*r()),mul(side,.13*(r()-.5))),bend=.18*(r()-.5),offset=.045*(r()-.5);
      const pos=t=>add(root,add(mul(d,reach*t),add(mul(side,bend*Math.sin(t*Math.PI)+vent*.065*t*t),[offset*t,.018+h*Math.sin(t*Math.PI*.85)+.025*t,0])));
      canes.push({pos,d,side,r});const n=far?3:5,m=far?4:7,pts=[],rad=[];for(let j=0;j<m;j++){const t=j/(m-1);pts.push(pos(t));rad.push((.009+.002*(i%2))*(1-.79*t));}tube(p(i===3?'jeune':'bois'),pts,rad,n,side);
      const nodes=far?(i<3?2:1):(i<3?5:4);
      for(let j=0;j<nodes;j++){const t=.12+.83*(j+.45)/nodes,base=pos(t),sign=j%2?1:-1;
        if(!far||j===0){const out=unit(add(mul(side,sign),[0,-.55,0])),a=add(base,mul(out,.007)),b=add(a,add(mul(out,.017+.009*r()),mul(d,-.014)));if(far)tetra(p('epines'),a,b,.004);else thorn(p('epines'),a,b,.005,3);}
        if(s==='hiver'&&(i+j)%3!==0)continue;
        const angle=az+sign*(.75+1.05*r()),dir=[Math.cos(angle),0,Math.sin(angle)],pet=add(base,add(mul(dir,.055+.035*r()),[0,.06-.065*r(),0]));tetra(p('jeune'),base,pet,.0025);
        const L=.115+.055*r(),width=.044+.013*r(),tone=(i+j+(r()<.32?1:0))%3;
        for(let k=0;k<3;k++){const a=angle+(k===0?0:k===1?1.18:-1.18),length=L*(k===0?1:.80),stem=k===0&&!far?add(pet,mul(dir,.023)):pet;if(k===0&&!far)tetra(p('jeune'),pet,stem,.0018);
          const d2=[Math.cos(a),.22+.95*(r()-.5),Math.sin(a)];leaf(p('limbe'+tone),stem,d2,length,width*(k===0?1:.85),.95*(r()-.5),r,far);}
      }
    }
    // Fruits attachés aux rameaux, agrégats de drupéoles, jamais de sphère unique au premier plan.
    if(s==='automne'||s==='ete'||s==='printemps')for(let i=0;i<3;i++){const {pos,d,side}=canes[i],a=pos(.67+.08*i),b=add(a,add(mul(side,.045*(i%2?1:-1)),add(mul(d,.035),[0,-.035,0])));if(!far)tetra(p('jeune'),a,b,.0025);
      if(s==='printemps'){if(far){berry(p('fleur'),b,.017);continue;}for(let j=0;j<5;j++){const ang=j*TAU/5;leaf(p('fleur'),b,[Math.cos(ang),.25,Math.sin(ang)],.022,.008,.15,()=>.5,true);}berry(p('coeur'),b,.006);}
      else{const q=p(i===2?'rouge':'fruit');if(far){berry(q,b,.014);continue;}for(let k=0;k<9;k++){const a=k*2.39996323,ring=k<5?.0105:.0065;berry(q,add(b,[ring*Math.cos(a),k<5?-.004:-.013,ring*Math.sin(a)]),.0072);}}
    }
    // Recalage de l'encombrement : 1,4 m de largeur, profondeur légèrement moindre,
    // ancrage au sol exact. Normales transformées par l'inverse transposée.
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const q of pieces)for(const t of q.tri)for(let k=0;k<3;k++)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],t[k][j]);hi[j]=Math.max(hi[j],t[k][j]);}
    const sx=1.15/(hi[0]-lo[0]),sz=1.4/(hi[2]-lo[2]),cx=(hi[0]+lo[0])/2,cz=(hi[2]+lo[2])/2;
    for(const q of pieces)q.tri=q.tri.map(t=>{const v=t.map((a,i)=>i<3?[(a[0]-cx)*sx,a[1]-lo[1],(a[2]-cz)*sz]:unit([a[0]/sx,a[1],a[2]/sz]));const n=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));for(let i=3;i<6;i++)if(dot(v[i],n)<1e-6)v[i]=n;return v;});
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
