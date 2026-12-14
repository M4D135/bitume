(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 56;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Volume fermé. Les deux peaux d'une feuille partagent leur contour,
  // mais gardent des normales séparées à la tranche très fine.
  function mesh(p,v,f,split=0){
    const center=mul(v.reduce(add,[0,0,0]),1/v.length);
    const ns=[v.map(()=>[0,0,0]),v.map(()=>[0,0,0])];
    const fs=f.map((a,i)=>{const t=a.slice();let n=cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]));
      if(dot(n,sub(v[t[0]],center))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);const side=split&&i>=split?1:0;
      for(const j of t)ns[side][j]=add(ns[side][j],n);return {t,n,side};});
    for(const {t,n,side} of fs){const smooth=t.map(j=>{const q=unit(ns[side][j]);return dot(q,n)>1e-5?q:n;});p.tri.push([...t.map(j=>v[j]),...smooth]);}
  }
  function twig(p,a,b,r,edges=4){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const c=add(mul(a,.52),mul(b,.48)),pts=[a,b],f=[];
    for(let i=0;i<edges;i++){const t=i*TAU/edges;pts.push(add(c,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    for(let i=0;i<edges;i++){const j=2+i,k=2+(i+1)%edges;f.push([0,j,k],[1,k,j]);}mesh(p,pts,f);
  }
  function petiole(p,a,b,r){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const pts=[b];for(let i=0;i<3;i++){const t=i*TAU/3;pts.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}
    mesh(p,pts,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);
  }
  function berry(p,c,r,edges=6){const v=[add(c,[0,r,0]),add(c,[0,-r,0])],f=[];
    for(let i=0;i<edges;i++){const a=i*TAU/edges;v.push(add(c,[r*Math.cos(a),0,r*Math.sin(a)]));}
    for(let i=0;i<edges;i++){const j=2+i,k=2+(i+1)%edges;f.push([0,j,k],[1,k,j]);}mesh(p,v,f);}
  // Cinq lobes : deux basaux, deux latéraux, un terminal. Sinus profonds,
  // asymétrie naturelle et nervures radiales formées par le relief du limbe.
  const outline=[[0,-.47],[.76,-.60],[.65,-.10],[1,.24],[.53,.39],[0,1.23],[-.53,.39],[-1,.24],[-.65,-.10],[-.76,-.60]];
  function leaf(p,c,size,az,tilt,roll,r,vein,loin){
    const n=unit([tilt,roll,1]);const right=unit(cross([0,1,0],n)),up=cross(n,right);
    const u=add(mul(right,Math.cos(az)),mul(up,Math.sin(az))),v=cross(n,u);
    const width=.85+.22*r(),height=.93+.19*r(),fold=.055+.065*r();
    const front=add(c,mul(n,size*fold)),back=add(c,mul(n,-size*.045)),pts=[front,back],f=[];
    const contour=loin?[[0,-.52],[.82,-.60],[1,.22],[0,1.15],[-1,.22],[-.82,-.60]]:outline,count=contour.length;
    for(let i=0;i<count;i++){const [x,y]=contour[i],j=.87+.23*r();
      pts.push(add(c,add(add(mul(u,x*size*width*j),mul(v,y*size*height*j)),mul(n,size*(.022*Math.sin(i*2.7)-.025*Math.abs(x))))));}
    for(let i=0;i<count;i++)f.push([0,2+i,2+(i+1)%count]);
    for(let i=0;i<count;i++)f.push([1,2+(i+1)%count,2+i]);mesh(p,pts,f,count);
    if(vein){const a=add(front,mul(n,.0009)),b=add(add(mul(front,.27),mul(pts[7],.73)),mul(n,.001));twig(vein,a,b,.00125,3);}
    return pts[2];
  }
  const palettes={printemps:[[.034,.080,.019],[.056,.120,.029],[.075,.151,.041],[.103,.180,.052],[.023,.053,.013]],
    ete:[[.023,.052,.014],[.034,.079,.019],[.051,.105,.025],[.071,.132,.034],[.016,.040,.011]],
    automne:[[.025,.055,.014],[.038,.079,.018],[.060,.095,.023],[.082,.114,.032],[.034,.041,.013]],
    hiver:[[.018,.038,.011],[.031,.057,.015],[.049,.070,.020],[.077,.078,.026],[.067,.038,.019]]};
  B.poste['lierre']={placement:{recul:[.4,2.2],pas:2.1,souplesse:.20,rayon:1.04,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},s=seed(o.graine),loin=o.niveau===1;
      const saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const pieces=[],by=Object.create(null),piece=(nom,mat,couleur)=>by[nom]||(pieces.push(by[nom]={nom:'poste-lierre-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'lierre'}),by[nom]);
      const tirer=(a,b)=>rng(s^Math.imul(a,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      const wood=piece('sarments',26,[.049,.032,.016]),vines=[];
      // Les sarments suivent le support ; les rameaux s'évasent en haut.
      for(let i=0;i<6;i++){const r=tirer(1,i),x=-.83+i*.33+.05*(r()-.5),phase=TAU*r();
        let a=[x,0,.026],n=loin?1:6;const path=[a];vines.push(path);
        for(let j=1;j<=n;j++){const t=j/n,b=[x+.095*Math.sin(phase+t*6)*t,1.39*t,.033+.035*Math.sin(t*Math.PI)+.014*r()];twig(wood,a,b,(.010-.006*t)*(loin?1.5:1));a=b;path.push(a);}}
      // Couverture étagée, sans plaque opaque ni maillage quadrillé apparent.
      const cols=loin?6:12,rows=loin?4:10;
      for(let iy=0;iy<rows;iy++)for(let ix=0;ix<cols;ix++){
        const i=iy*cols+ix,r=tirer(2,i),h=(iy+.5)/rows;
        const x=-1+(ix+.5+(r()-.5)*.88)*2/cols,y=h*1.49+(r()-.5)*1.12*1.49/rows;
        const z=.076+.07*r()+.031*Math.sin(x*5+y*9)+.025*Math.sin(x*13-y*5);
        const size=loin?.25+.065*r():.118+.060*r();
        const k=Math.floor(r()*5),p=piece('limbe-'+k,27,palettes[saison][k]);
        const v=(!loin&&i%20===2)?piece('nervures',27,[.105,.139,.046]):null;
        const az=loin?TAU*r():Math.PI+3.4*(r()-.5)+.74*Math.sin(x*8+y*4);
        const base=leaf(p,[x,y,z],size,az,(r()-.5)*1.25,(r()-.5)*1.0,r,v,loin);
        if(!loin){const line=vines[Math.max(0,Math.min(5,Math.round((x+.83)/.33)))];
          const t=Math.max(0,Math.min(5.999,base[1]/1.39*6)),j=Math.floor(t),a=add(mul(line[j],1-t+j),mul(line[j+1],t-j));
          petiole(piece('petioles',27,[.040,.072,.020]),a,base,.0023);
        }
      }
      // Ombelles de lierre adulte : boutons en automne, drupes noires
      // en hiver et au printemps ; pas de fruit inventé en été.
      if(saison!=='ete')for(let i=0;i<(loin?6:4);i++){
        const r=tirer(3,i),x=-.78+(loin?.31:.50)*i+.09*(r()-.5),y=.54+.75*r();
        const root=[x,y,.10],c=add(root,[.022*(r()-.5),.03,.095]);
        const p=piece(saison==='automne'&&i===0?'ombelles':'baies-noires',17,saison==='automne'&&i===0?[.155,.177,.040]:[.009,.012,.020]);
        if(loin){berry(p,c,.027,4);continue;}
        const stalk=piece('pedoncules',27,[.072,.087,.025]);twig(stalk,root,c,.003);
        const phase=r()*TAU;
        for(let j=0;j<5;j++){const a=phase+j*TAU/5,d=.022+.010*r(),b=add(c,[Math.cos(a)*d,Math.sin(a)*d,.01+.015*r()]);
          twig(stalk,c,b,.0015,3);berry(p,b,.009+.003*r());}
      }
      // Calage métrique de toute la végétation, sans support artificiel.
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],vertices=new Set(),normales=new Set();
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){vertices.add(t[i]);normales.add(t[i+3]);}
      for(const v of vertices)for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const sx=2/(max[0]-min[0]),sy=1.5/(max[1]-min[1]);
      for(const v of vertices){v[0]=(v[0]-min[0])*sx-1;v[1]=(v[1]-min[1])*sy;v[2]-=min[2];}
      for(const n of normales){const q=unit([n[0]/sx,n[1]/sy,n[2]]);n[0]=q[0];n[1]=q[1];n[2]=q[2];}
      // Le calage anisotrope peut rabattre une normale presque tangente.
      // Corrige uniquement ces pointes, sans dégrader le lissage des limbes.
      for(const p of pieces)for(const t of p.tri){const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        for(let i=3;i<6;i++)if(dot(n,t[i])<.001)t[i]=unit(add(t[i],mul(n,.15-dot(n,t[i]))));}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
