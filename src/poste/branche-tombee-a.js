(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-tombee-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w));return [u,cross(w,u)];}
  // Normales par sommet, avec rupture aux plis trop aigus (cassure et feuilles).
  function mesh(p,f,orient){const ns=p.map(()=>[0,0,0]);const c=mul(p.reduce(add,[0,0,0]),1/p.length);
    const fn=f.map(t=>{let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));if(orient&&dot(n,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}n=unit(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}return n;});
    const sn=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    return f.map((t,i)=>[...t.map(j=>p[j]),...t.map(j=>dot(sn[j],fn[i])>.12?sn[j]:fn[i])]);}
  // Tube polygonal fermé. Le repère ne tourne pas au gré des rainures.
  function tube(piece,path,n,r,rough=.08,fracture=0){const p=[],f=[],m=path.length;
    const phase=r()*TAU, ridges=Array.from({length:n},()=>1+rough*(2*r()-1));
    for(let k=0;k<m;k++){const a=path[k],w=unit(sub(path[Math.min(k+1,m-1)].slice(0,3),path[Math.max(0,k-1)].slice(0,3)));const [u,v]=frame(w);
      for(let j=0;j<n;j++){const t=phase+j*TAU/n+.035*Math.sin(k*1.1+j),rad=a[3]*ridges[j]*(1+rough*.25*(2*r()-1));
        let q=add(a.slice(0,3),add(mul(u,Math.cos(t)*rad),mul(v,Math.sin(t)*rad*.90)));
        if(k===0&&fracture)q=add(q,mul(w,-fracture*(.18+.82*r())));p.push(q);}}
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    p.push(add(path[0].slice(0,3),[-fracture*.23,0,0]),path[m-1].slice(0,3));
    for(let j=0;j<n;j++){const q=(j+1)%n;f.push([m*n,q,j],[m*n+1,(m-1)*n+j,(m-1)*n+q]);}
    piece.tri.push(...mesh(p,f,false));}
  function leaf(piece,a,d,l,b,roll,r,low){const w=unit(d),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(w,u);
    const point=(t,s,h)=>add(a,add(mul(w,l*t),add(mul(u,b*s),mul(v,l*h))));
    if(low){const p=[a,point(.46,-1,.10),point(1,0,-.16),point(.44,1,.04),point(.48,0,.17)];piece.tri.push(...mesh(p,[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,2,1],[0,3,2]],false));return;}
    // Bords ondulés et limbe nervuré en volume, sans billboard.
    const p=[a,point(.25,-.68,.04),point(.55,-1,.02),point(.81,-.48,-.10),point(1,0,-.22),point(.75,.63,-.12),point(.43,1,.07),point(.19,.52,.025),point(.46,0,.12+.04*r()),point(.46,0,.11)];
    // Les deux centres restent de part et d'autre du contour même lorsque le limbe se recourbe.
    p[9]=add(p[8],mul(v,-.0012));const f=[];for(let i=0;i<8;i++){const j=(i+1)%8;f.push([i,j,8],[j,i,9]);}piece.tri.push(...mesh(p,f,false));}
  function creer(options){const o=options&&typeof options==='object'?options:{},low=o.niveau===1,g=seed(o.graine),s=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const rr=(k)=>rng(g^Math.imul(k+1,0x9e3779b1));const pieces=[],by={};
    const palettes={ecorce:[26,[.050,.036,.026]],ride:[26,[.108,.073,.047]],creux:[26,[.021,.014,.009]],aubier:[26,[.47,.31,.16]],fibres:[26,[.69,.49,.25]],rameaux:[26,[.085,.054,.029]],
      feuille0:[27,s==='printemps'?[.19,.13,.044]:s==='ete'?[.28,.17,.052]:s==='hiver'?[.11,.062,.025]:[.30,.135,.033]],
      feuille1:[27,s==='printemps'?[.12,.10,.045]:s==='ete'?[.19,.105,.034]:s==='hiver'?[.075,.044,.020]:[.15,.064,.021]],
      feuille2:[27,s==='printemps'?[.27,.20,.076]:s==='ete'?[.41,.26,.085]:s==='hiver'?[.17,.102,.049]:[.49,.26,.058]]};
    function part(k){if(!by[k]){const [mat,couleur]=palettes[k];by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};pieces.push(by[k]);}return by[k];}
    const main=[[-1.045,.158,-.03,.142],[-.83,.148,-.016,.134],[-.56,.156,.035,.112],[-.28,.139,.11,.086],[.05,.112,.14,.064],[.35,.105,.08,.046],[.66,.08,.115,.029],[.94,.035,.18,.012],[1.16,.018,.235,.003]];
    const r=rr(0);for(let i=1;i<main.length-1;i++){main[i][1]+=.012*(r()-.5);main[i][2]+=.04*(r()-.5);}
    tube(part('ecorce'),low?main.filter((_,i)=>i%2===0):main,low?7:14,rr(1),.18,.025);
    // Bois arraché, clair, jamais une rondelle sciée. Le fond entre dans l'écorce.
    tube(part('aubier'),[[-1.065,.158,-.03,.123],[-.985,.157,-.025,.112]],low?7:14,rr(2),.12,.10);
    if(!low){const r=rr(3);for(let i=0;i<9;i++){const t=i*TAU/9+.16*r(),q=[-1.025,.158+.098*Math.sin(t),-.03+.105*Math.cos(t)];const end=[-1.08-(.045+.10*Math.max(0,Math.cos(t-.7)))*r(),q[1]+.037*(r()-.5),q[2]+.033*(r()-.5)];tube(part(i%3?'fibres':'aubier'),[q.concat(.011+.017*r()),end.concat(.0018)],4,r,.17);}}
    const forks=[{i:2,p:[[-.30,.22,-.13,.052],[-.04,.23,-.33,.034],[.24,.13,-.51,.018],[.40,.028,-.67,.004]]},{i:4,p:[[.24,.21,.31,.034],[.47,.16,.51,.022],[.78,.045,.69,.004]]},{i:5,p:[[.53,.20,-.065,.023],[.77,.12,-.24,.012],[1.03,.026,-.30,.003]]}];
    const limbs=[];for(let i=0;i<forks.length;i++){const f=forks[i],p=[main[f.i].slice(0,3).concat(f.p[0][3]*1.18),...f.p];limbs.push(p);tube(part('ecorce'),low?[p[0],p[Math.floor(p.length/2)],p[p.length-1]]:p,low?5:9,rr(4+i),.16);}
    // Stries longitudinales discontinues, suivant la courbure du bois.
    if(!low){const r=rr(10);for(let i=0;i<14;i++){const j=i%5,t=(i*2.399963)+.35*r(),a=main[j],b=main[j+1],c=main[j+2];const pt=(p,rad)=>[p[0],p[1]+Math.sin(t)*p[3]*.94,p[2]+Math.cos(t)*p[3]*1.01,rad];tube(part(i%3?'ride':'creux'),[pt(a,.0015),pt(b,.006+.005*r()),pt(c,.0015)],3,r,.08);}}
    // Fines ramifications et bouquets espacés, attachés aux rameaux morts.
    const supports=[main, ...limbs];const leafR=rr(40);const nb=low?3:9;
    for(let i=0;i<nb;i++){const r=rr(20+i),p=supports[1+i%3],idx=1+Math.floor((low?1:Math.floor(i/3))*(p.length-2)/3),a=p[idx],sign=i%2?1:-1;
      const end=[a[0]+.18+.13*r(),Math.max(.055,a[1]+.035+.08*r()),a[2]+sign*(.095+.12*r())],mid=mix(a.slice(0,3),end,.53);mid[1]+=.035;
      const twig=[a.slice(0,3).concat(.0075),mid.concat(.0045),end.concat(.0015)];tube(part('rameaux'),low?[twig[0],twig[2]]:twig,low?3:5,r,.12);
      const count=low?(s==='hiver'?1:3):(s==='hiver'?2:s==='printemps'?3:4);
      for(let j=0;j<count;j++){const t=.35+.61*(j+.3)/count,base=t<.53?mix(twig[0].slice(0,3),mid,t/.53):mix(mid,end,(t-.53)/.47);const az=i*2.4+j*2.15+.5*leafR(),l=.073+.049*leafR(),dir=[Math.cos(az)*.72+.25,-.25-.48*leafR(),Math.sin(az)];leaf(part('feuille'+(i+j)%3),base,dir,l,l*(.22+.11*leafR()),az,leafR,low);}}
    // Longueur nominale exacte, normale transformée par l'inverse-transposée.
    let x0=Infinity,x1=-Infinity,y0=Infinity;const pts=new Set(),norms=new Set();for(const p of pieces)for(const t of p.tri){for(let i=0;i<3;i++){const v=t[i];pts.add(v);x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);y0=Math.min(y0,v[1]);}for(let i=3;i<6;i++)norms.add(t[i]);}
    const sx=2.4/(x1-x0);for(const p of pts){p[0]=(p[0]-x0)*sx-1.2;p[1]-=y0;}for(const n of norms){n[0]/=sx;const d=Math.hypot(...n);for(let i=0;i<3;i++)n[i]/=d;}
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[2.1,9],pas:18,souplesse:.03,rayon:1.55,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
