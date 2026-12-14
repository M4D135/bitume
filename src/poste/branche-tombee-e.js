(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-tombee-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 654;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.98?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Normales partagées sur les surfaces continues, pli local si nécessaire.
  function mesh(p,f,emit){const n=p.map(()=>[0,0,0]), normals=[];
    for(const [a,b,c] of f){const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));normals.push(unit(v));for(const i of [a,b,c])n[i]=add(n[i],v);}
    for(let k=0;k<f.length;k++){const [a,b,c]=f[k],v=normals[k];
      const smooth=i=>{const m=Math.hypot(...n[i]);const w=m>1e-14?mul(n[i],1/m):v;return dot(w,v)>.05?w:v;};
      emit(k,[p[a],p[b],p[c],smooth(a),smooth(b),smooth(c)]);}}
  function solid(p,f,piece){const c=p[0],vol=f.reduce((s,[a,b,d])=>s+dot(sub(p[a],c),cross(sub(p[b],c),sub(p[d],c))),0);
    mesh(p,vol>0?f:f.map(t=>[t[0],t[2],t[1]]),(_,t)=>piece.tri.push(t));}
  // Tronc incurvé, section ovalisée et stries longitudinales, capuchons séparés.
  function tube(nodes,n,r,skin,ends,broken){const p=[],f=[],m=[],phase=r()*TAU;
    const ribs=Array.from({length:n},()=>.85+.29*r());
    for(let k=0;k<nodes.length;k++){const [c,rad]=nodes[k];const w=unit(sub(nodes[Math.min(k+1,nodes.length-1)][0],nodes[Math.max(0,k-1)][0]));const [u,v]=frame(w);
      for(let j=0;j<n;j++){const a=phase+j*TAU/n+.09*Math.sin(k*1.3+j), rr=rad*ribs[j]*(.94+.12*r());
        let q=add(c,add(mul(u,rr*Math.cos(a)),mul(v,rr*.83*Math.sin(a))));
        if(broken&&k===0)q=add(q,mul(w,.065*(r()-.5)+.028*Math.cos(j*2.7)));
        q[1]=Math.max(.002,q[1]);p.push(q);}}
    for(let k=0;k<nodes.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      f.push([a,b,c],[a,c,d]);const t=skin[(j+(k%3===1&&j%3===0?1:0))%skin.length];m.push(t,t);}
    mesh(p,f,(k,t)=>m[k].tri.push(t));
    for(const k of [0,nodes.length-1]){const c=nodes[k][0].slice();if(broken&&k===0)c[0]+=.025;
      for(let j=0;j<n;j++){let a=p[k*n+j],b=p[k*n+(j+1)%n];if(!k)[a,b]=[b,a];const v=unit(cross(sub(a,c),sub(b,c)));ends[k===0?0:1].tri.push([c,a,b,v,v,v]);}}
    return p;}
  function sliver(a,b,wide,thick,piece){const w=unit(sub(b,a)),[u,v]=frame(w),c=mix(a,b,.32);
    solid([a,b,add(c,mul(u,wide)),add(c,mul(v,thick)),add(c,mul(u,-wide))],[[0,2,3],[0,3,4],[0,4,2],[1,3,2],[1,4,3],[1,2,4]],piece);}
  // Foliole plissée et recroquevillée, fermée sur son revers ; nervure en relief.
  function leaf(a,b,width,roll,piece,loin){const w=unit(sub(b,a)),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(w,u);
    const at=(t,s,h)=>add(mix(a,b,t),add(mul(u,width*s),mul(v,width*h)));
    if(loin){solid([a,b,at(.43,.64,-.1),at(.44,-.58,-.18),at(.48,0,.25)],[[0,2,3],[1,3,2],[0,4,2],[0,3,4],[1,2,4],[1,4,3]],piece);return;}
    const p=[a,at(.24,.68,-.08),at(.62,.85,-.37),b,at(.69,-.74,.22),at(.28,-.88,-.25),at(.47,0,.18),at(.47,0,.08)];
    const f=[];for(let i=0;i<6;i++)f.push([6,i,(i+1)%6],[7,(i+1)%6,i]);solid(p,f,piece);}
  B.poste[NOM]={placement:{recul:[.8,4.2],pas:18,souplesse:.04,rayon:1.50,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), r=rng(s), loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const pieces=[], dict=Object.create(null);
    function piece(n,mat,couleur){if(!dict[n]){dict[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(dict[n]);}return dict[n];}
    const dark=piece('ecorce-sombre',26,[.050,.036,.026]), mid=piece('ecorce-grise',26,[.063,.047,.034]), ridge=piece('ecorce-relief',26,[.084,.062,.043]);
    const pale=piece('bois-frais',26,[.48,.31,.16]), ochre=piece('bois-fibre',26,[.28,.157,.075]);
    const twig=piece('rameaux',26,[.080,.046,.023]);
    const j=(v)=>v*(r()-.5), z=j(.13);
    const main=[ [[-1.10,.145,z],.145], [[-.79,.145,z+.042],.133], [[-.38,.114,.035+j(.07)],.105], [[.04,.14,-.095+j(.07)],.078], [[.52,.105,-.015+j(.10)],.049], [[1.14,.043,.125+j(.08)],.010] ];
    const ns=loin?[main[0],main[2],main[4],main[5]]:main;
    const ring=tube(ns,loin?6:11,r,[dark,mid,dark,ridge,dark],[pale,ochre],true);
    // Arrachement : mèches obliques, bois neuf plus lumineux, jamais une scie plane.
    const n=loin?6:11, start=main[0][0];
    for(let i=0;i<(loin?2:6);i++){const a=ring[Math.floor(i*n/(loin?2:6))];const b=add(a,[-(.045+.065*r()),.008+.025*r(),j(.028)]);b[0]=Math.max(-1.25,b[0]);
      sliver(mix(a,start,.14),b,loin?.011:.017,.009,i%2?pale:ochre);}
    if(!loin)for(let i=0;i<7;i++){const a=ring[(i*3)%11],b=add(mix(a,main[1][0],.46),[.05,.015,j(.02)]);sliver(a,b,.010,.006,i%3?pale:ochre);}
    const branches=[
      [[-.42,.125,.02],[.05,.21,.23],[.34,.14,.48],[.69,.035,.61]],
      [[.09,.12,-.04],[.43,.235,-.28],[.77,.16,-.46],[1.04,.085,-.58]],
      [[-.77,.16,z+.035],[-.63,.24,-.11],[-.52,.27,-.22],[-.48,.20,-.34]]
    ];
    const tips=[];
    for(let i=0;i<(loin?2:3);i++){const p=branches[i].map((a,k)=>k===0?a:add(a,[j(.06),j(.03),j(.07)]));const rad=i===2?.046:.056;
      tube(loin?[[p[0],rad],[p[3],.007]]:p.map((a,k)=>[a,rad*[1,.70,.38,.11][k]]),loin?4:6,r,[dark,mid,twig],[dark,ochre],false);
      for(let k=0;k<(loin?1:3);k++){const a=loin?mix(p[0],p[3],.54):p[k+1],sgn=k%2?-1:1, b=add(a,[.14+j(.12),.065+j(.10),sgn*(.14+.09*r())]);b[0]=Math.min(1.13,b[0]);
        tube(loin?[[a,.008],[b,.0018]]:[[a,.010],[mix(a,b,.5),.006],[b,.0018]],3,r,[twig],[twig,ochre],false);
        tips.push([a,b]);}}
    const palettes={printemps:[[.15,.095,.025],[.12,.060,.019]],ete:[[.18,.105,.032],[.10,.048,.019]],automne:[[.36,.19,.044],[.18,.081,.026]],hiver:[[.105,.056,.021],[.075,.035,.017]]};
    const dry=palettes[saison], leafA=piece('feuilles-ocre',27,dry[0]),leafB=piece('feuilles-brunes',27,dry[1]);
    const count=loin?(saison==='hiver'?3:5):(saison==='hiver'?12:25);
    const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    for(let i=0;i<count;i++){const [a,b]=tips[i%tips.length], t=.48+.48*r(), base=mix(a,b,t), side=i%2?1:-1;
      const len=.078+.055*r(), az=.35+side*(.6+1.5*r()), end=add(base,[Math.cos(az)*len,.018-.047*r(),Math.sin(az)*len+wind*.009]);
      end[0]=Math.min(1.21,end[0]);end[1]=Math.max(.025,end[1]);leaf(base,end,len*(.28+.12*r()),j(3.2),i%3?leafA:leafB,loin);}
    // Plaques écaillées en volume sur la face exposée de la grosse branche.
    if(!loin)for(let i=0;i<12;i++){const k=i%4,a=ring[k*11+(i*5)%11],b=ring[(k+1)*11+(i*5)%11];
      if(a[1]>.05&&b[1]>.035){const p=mix(a,b,.12),q=mix(a,b,.71);p[1]+=.008;q[1]+=.012;sliver(p,q,.014,.006,i%2?ridge:mid);}}
    // Ancrage exact : translation uniforme, sans modifier la pente des normales.
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity], vertices=new Set();
    for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)vertices.add(t[k]);
    for(const p of vertices)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}
    // Mise à l'échelle uniforme pour une longueur exacte de 2,4 m.
    const scale=2.4/(max[0]-min[0]), cx=(max[0]+min[0])/2;
    for(const p of vertices){p[0]=(p[0]-cx)*scale;p[1]=(p[1]-min[1])*scale;p[2]*=scale;}
    return pieces.filter(p=>p.tri.length);}};
})(globalThis.BITUME=globalThis.BITUME||{});
