(function(B){'use strict';B.poste=B.poste||{};
  // Urtica dioica : massif sur rhizomes, mètres, x avant / y haut / z droite.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 68;
  }
  function random(g){let s=g>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque composante a un winding explicite. Lissage angulaire des surfaces,
  // indépendant entre les deux faces minces d'une feuille (pli au bord).
  function mesh(piece,p,faces,group){
    const accum=new Map(), normals=[];
    faces.forEach((f,i)=>{
      const n=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));normals.push(n);
      for(let j=0;j<3;j++){
        const k=f[j],u=sub(p[f[(j+1)%3]],p[k]),v=sub(p[f[(j+2)%3]],p[k]);
        const a=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),key=k+':'+(group?group[i]:0);
        accum.set(key,add(accum.get(key)||[0,0,0],mul(n,a)));
      }
    });
    faces.forEach((f,i)=>{
      const n=normals[i],ns=f.map(k=>{const a=unit(accum.get(k+':'+(group?group[i]:0)));return dot(a,n)>.04?a:n;});
      piece.tri.push([p[f[0]],p[f[1]],p[f[2]],...ns]);
    });
  }
  function outward(piece,p,faces){
    const c=mul(p.reduce((a,b)=>add(a,b),[0,0,0]),1/p.length);
    mesh(piece,p,faces.map(f=>dot(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])),sub(p[f[0]],c))>0?f:[f[0],f[2],f[1]]));
  }
  function basis(a,b){const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.92?[1,0,0]:[0,1,0]));return [u,cross(d,u)];}
  // Pétiole effilé à base triangulaire ; même primitive pour le LOD des tiges.
  function spike(piece,a,b,r){
    const [u,v]=basis(a,b),p=[b];for(let i=0;i<3;i++){const t=TAU*i/3;p.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    // Les racines touchent exactement le sol.
    if(a[1]===0)for(let i=1;i<4;i++)p[i][1]=0;
    outward(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);
  }
  function stalk(piece,points,r,phase){
    const p=[],f=[],groups=[];
    for(let i=0;i<points.length;i++)for(let j=0;j<4;j++){
      const a=phase+j*TAU/4,rr=r*(1-.82*i/(points.length-1));
      p.push(add(points[i],[rr*Math.cos(a),0,rr*Math.sin(a)]));
    }
    f.push([0,1,2],[0,2,3]);groups.push(1,1);
    for(let i=0;i<points.length-1;i++)for(let j=0;j<4;j++){
      const a=4*i+j,b=4*i+(j+1)%4;f.push([a,a+4,b+4],[a,b+4,b]);groups.push(0,0);
    }
    const k=p.length-4;f.push([k,k+2,k+1],[k,k+3,k+2]);groups.push(2,2);
    mesh(piece,p,f,groups);
  }
  // Limbe cordiforme, trois à quatre dents par bord, nervure bombée et bord ondulé.
  // Le revers est fermé, mais ne rabat pas les normales du dessus.
  function blade(piece,base,az,len,w,lift,r,far,dry,detail){
    const d=[Math.cos(az),0,Math.sin(az)],s=[-d[2],0,d[0]];
    const slope=lift, fold=(dry?.024:.015)*(len/.20);
    const profile=t=>slope*t+(dry?.028:.038)*Math.sin(Math.PI*t)*len/.20-(dry?.010:.018)*t*t*t;
    const loc=(t,q,h)=>add(base,add(mul(d,t*len),add(mul(s,q*w),[0,profile(t)+h,0])));
    const stations=far?[[.39,1]]:detail?[[.12,.68],[.20,.49],[.30,1],[.40,.69],[.51,.88],[.61,.49],[.74,.56]]:[[.17,.82],[.28,.57],[.40,1],[.55,.61],[.71,.66]];
    const edge=[base];
    const asym=.08*(2*r()-1),roll=(r()-.5)*.045;
    for(const [t,q] of stations)edge.push(loc(t,q*(1+asym)*(far?1:.93+.14*r()),fold*(.5-t)+roll*q+.003*(r()-.5)));
    edge.push(loc(1,0,0));
    for(let i=stations.length-1;i>=0;i--){const [t,q]=stations[i];edge.push(loc(t,-q*(1-asym)*(far?1:.93+.14*r()),-fold*(.5-t)-roll*q+.003*(r()-.5)));}
    const n=edge.length,p=edge.concat([loc(.39,0,fold),loc(.39,0,-.0025)]),f=[],groups=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,i,j],[n+1,j,i]);groups.push(0,1);}
    mesh(piece,p,f,groups);
  }
  function cluster(piece,a,b,w){
    const [u,v]=basis(a,b),m=mix(a,b,.55),p=[a,b,add(m,mul(u,w)),add(m,mul(v,w*.7)),add(m,mul(u,-w)),add(m,mul(v,-w*.7))],f=[];
    for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}outward(piece,p,f);
  }
  const palettes={
    printemps:[[.054,.129,.023],[.089,.192,.033],[.133,.239,.045],[.060,.095,.025],[.100,.147,.036],[.145,.192,.056]],
    ete:[[.028,.084,.013],[.048,.126,.019],[.077,.165,.027],[.045,.078,.018],[.076,.103,.025],[.128,.164,.039]],
    automne:[[.052,.101,.017],[.093,.138,.022],[.178,.182,.032],[.074,.070,.022],[.130,.100,.034],[.166,.126,.045]],
    hiver:[[.096,.064,.034],[.128,.089,.045],[.167,.126,.065],[.081,.066,.042],[.121,.091,.053],[.147,.119,.076]]
  };
  const roots=[[-.78,-.18],[-.60,.20],[-.45,-.28],[-.29,.06],[-.16,.27],[.02,-.26],[.16,.04],[.30,.26],[.46,-.23],[.59,.12],[.78,-.08],[.04,.22]];
  B.poste.orties={placement:{recul:[.3,2.4],pas:1.75,souplesse:.52,rayon:1.12,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),far=o.niveau===1;
    const season=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const pal=palettes[season],dry=season==='hiver';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],by=new Map();
    function part(name,mat,c){if(!by.has(name)){const p={nom:'poste-orties-'+name,tri:[],mat,couleur:c.slice(),groupe:'orties'};by.set(name,p);pieces.push(p);}return by.get(name);}
    
    for(let i=0;i<roots.length;i++){
      const r=random(g^Math.imul(i+1,0x9e3779b1)),[x,z]=roots[i];
      const root=[x+.04*(r()-.5),0,z+.045*(r()-.5)],phase=r()*TAU;
      const h=i===3?1.1:.72+.35*r(), lean=.07+.085*r(), a=r()*TAU;
      const dx=lean*Math.cos(a),dz=lean*Math.sin(a);
      const curve=t=>add(root,[dx*t*t+.06*vent*t*t,h*t,dz*t*t]);
      const rings=far?[root,curve(1)]:[root,curve(1/3),curve(2/3),curve(1)];
      const pos=t=>{const f=t*(rings.length-1),k=Math.min(rings.length-2,Math.floor(f));return mix(rings[k],rings[k+1],f-k);};
      const width=.0046+.0020*r(),stems=part(i%3===0?'tiges-claires':'tiges',7,pal[i%3===0?4:3]);
      if(far)spike(stems,root,pos(1),width*1.35);else stalk(stems,rings,width,phase);
      // Quatre étages décussés : les deux limbes partent du même nœud.
      const rs=random(g^Math.imul(i+17,0x85ebca6b));
      for(let j=0;j<4;j++){
        const t=[.26,.48,.69,.90][j]+.032*(rs()-.5),node=pos(t),az=phase+j*Math.PI/2+.24*(rs()-.5);
        const extra=i%3===0||i===7;
        const keep=far?(j===1||(extra&&j===3)):true;
        for(let side=0;side<2;side++){
          const q=az+side*Math.PI,rr=random(g^Math.imul(i*8+j*2+side+1,0x27d4eb2d));
          const len=(.215+.09*rr())*(1-.12*j)*(dry?.47:1);
          const wd=len*(.39+.08*rr()),pet=.026+.025*rr();
          const lift=(.035+.065*rr())*(j===3?1:j===2?.35:-.85)-(dry?.06:0);
          if(!keep||(dry&&(j!==1||i%3!==0)))continue;
          const base=add(node,[pet*Math.cos(q),.011+.012*rr(),pet*Math.sin(q)]);
          const tone=season==='automne'?(j>=2?(rr()<.75?0:1):(rr()<.32?2:(rr()<.60?0:1))):(i+j+side+Math.floor(rr()*2))%3;
          const leaf=part('limbes-'+tone,27,pal[tone]);
          if(!far&&j!==3)spike(stems,node,base,.0018);
          blade(leaf,far||j===3?node:base,q,len,wd,lift,rr,far,dry,j===1);
        }
      }
      // Grappes axillaires pendantes, sans grandes fleurs colorées.
      if(!far&&season!=='printemps'&&i%3===1){
        const inf=part('grappes',27,pal[5]);
        for(let side=0;side<2;side++){
          const a=phase+Math.PI/2+side*Math.PI,base=pos(.81),v=[Math.cos(a),0,Math.sin(a)];
          const end=add(base,add(mul(v,.075),[0,-.075,0]));
          cluster(inf,base,end,.008);
        }
      }
    }
    // Normalisation d'encombrement uniquement si un rameau sort du gabarit.
    // La transformation inverse-transposée conserve les normales unitaires.
    const m=[0,0,0];for(const p of pieces)for(const t of p.tri)for(let j=0;j<3;j++)for(let k=0;k<3;k++)m[k]=Math.max(m[k],Math.abs(t[j][k]));
    const scale=[Math.min(1,1/m[0]),Math.min(1,1.1/m[1]),Math.min(1,.5/m[2])];
    if(scale.some(v=>v<1)){
      const seen=new Set();for(const p of pieces)for(const t of p.tri)for(let j=0;j<6;j++){
        const v=t[j];if(seen.has(v))continue;seen.add(v);
        if(j<3){for(let k=0;k<3;k++)v[k]*=scale[k];}else{const n=unit(v.map((x,k)=>x/scale[k]));for(let k=0;k<3;k++)v[k]=n[k];}
      }
    }
    // Une mise à l’échelle anisotrope peut rabattre une normale très oblique.
    for(const p of pieces)for(const t of p.tri){
      const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
      for(let j=3;j<6;j++)if(dot(n,t[j])<=.001)t[j]=n.slice();
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
