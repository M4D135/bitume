(function(B){'use strict';B.poste=B.poste||{};
  // Chêne adulte : fût et contreforts d'un seul tenant, en mètres.
  const NOM='tronc-chene-c', TAU=2*Math.PI, N=14;
  const palette=[[.033,.025,.018],[.043,.032,.024],[.054,.040,.030],
    [.063,.048,.036],[.046,.039,.032],[.038,.029,.021]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const lerp=(a,b,t)=>a+(b-a)*t;
  const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 455;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, r=rng(seed(o.graine)), loin=o.niveau===1;
    const pieces=[], teintes=new Map(), pts=[], faces=[];
    function piece(k){if(!teintes.has(k)){const p={nom:'poste-'+NOM+'-'+['crevasse','flanc','plaque','crete','plaque-grise','bout'][k],tri:[],mat:26,couleur:palette[k].slice(),groupe:NOM};teintes.set(k,p);pieces.push(p);}return teintes.get(k);}
    const phase=r()*TAU, courbe=r()*TAU;
    function bruit(j,i){let x=Math.imul(seed(o.graine)^Math.imul(j+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b),0x27d4eb2d);x=Math.imul(x^(x>>>15),0x85ebca6b);return ((x^(x>>>13))>>>0)/4294967296;}
    const plaques=Array.from({length:N},()=>({w:.68+.64*r(),p:r()*TAU,q:r()*TAU,haut:.021+.028*r(),prof:.030+.027*r(),couleur:2+Math.floor(r()*3),joint:.5+4*r(),joint2:.5+4*r()}));
    const total=plaques.reduce((s,p)=>s+p.w,0);let a=phase;
    for(const p of plaques){p.a=a;p.w=p.w*TAU/total;a+=p.w;}
    const racines=Array.from({length:6},(_,i)=>({a:phase+i*TAU/6+(r()-.5)*.54,l:.25+.37*r(),h:.30+.60*r(),w:.12+.13*r(),d:(r()-.5)*.75}));
    function bord(j,y){const p=plaques[j%N];return (j===N?phase+TAU:p.a)+.068*Math.sin(y*2.35+p.p)+.035*Math.sin(y*5.1+p.q);}
    const ys=loin?[0,.08,.23,.49,.82,1.38,2.18,3.1,4.06,5]:[0,.055,.14,.25,.40,.59,.80,1.02,1.26,1.49,1.73,1.97,2.20,2.44,2.68,2.92,3.16,3.42,3.68,3.94,4.20,4.46,4.73,5];
    const slots=loin?[0,.48]:[0,.11,.31,.66,.89], m=slots.length, n=N*m;
    function centre(y){const t=y/5;return [.095*t*t*Math.cos(courbe)+.018*Math.sin(y*.75),y,.095*t*t*Math.sin(courbe)];}
    function surface(j,k,y0,row){
      const p=plaques[j], u=slots[k];
      const gap=Math.min(y0-(ys[row-1]??y0), (ys[row+1]??y0)-y0);
      const y=y0+gap*.41*(.55*Math.sin(p.p+row*2.17+u*2.7)+.45*(2*bruit(j,row+k*37)-1));
      const uu=k===0?0:u+.045*Math.sin(y*4+p.q+k*.9);
      const az=lerp(bord(j,y),bord(j+1,y),uu);
      const largeur=.368-.014*y+.022*Math.exp(-y/.48);
      let rad=largeur*(1+.030*Math.sin(az*3+y*.57+phase)+.022*Math.cos(az*5-y*.83));
      for(const root of racines){const h=y/root.h, d=angle(az,root.a+root.d*Math.min(1,h));
        rad+=root.l*Math.exp(-Math.pow(d/(root.w+.10*Math.min(1,h)),2))*Math.pow(Math.max(0,1-h*h),2.6);}
      // Les rides sont des reliefs du maillage, pas des textures ni des cartes.
      const profil=loin?[-.65,.62]:[-1,-.20,.83,.94,-.20];
      const q=profil[k], coupure=Math.max(Math.exp(-Math.pow((y-p.joint)/.14,2)),Math.exp(-Math.pow((y-p.joint2)/.12,2)));
      const noeud=bruit(j,row), coupe=loin?0:(noeud<.29?1:0);
      const relief=q<0?p.prof*q*(.78+.22*Math.sin(y*4+p.q)):
        p.haut*q*(.75+.32*Math.sin(y*5.6+p.q)+.40*(noeud-.5));
      rad+=relief-(.032*coupure+.052*coupe)*Math.max(0,q)
        +.013*Math.sin(y*8.2+p.p+u*3.8)*Math.max(0,q);
      rad+=.008*Math.sin(y*11+p.p+u*5)*(1-Math.abs(q));
      rad+=.016*Math.exp(-Math.pow((y-.9)/.38,2))*Math.sin(az*3+phase);
      const c=centre(y);return [c[0]+rad*Math.cos(az),y,c[2]+rad*Math.sin(az)];
    }
    for(let i=0;i<ys.length;i++)for(let j=0;j<N;j++)for(let k=0;k<m;k++)pts.push(surface(j,k,ys[i],i));
    for(let i=0;i<ys.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n,k=j%m,p=plaques[Math.floor(j/m)];
      const t=bruit(Math.floor(j/m),i), variation=t>.83?4:t<.18?3:p.couleur;
      const color=loin?(k===0?1:variation):([0,1,variation,t<.29?1:variation,t<.5?1:0][k]);
      if((i+j)%2)faces.push([a,d,b,color],[d,c,b,color]);else faces.push([a,d,c,color],[a,c,b,color]);
    }
    const top=pts.length, bot=top+1, off=(ys.length-1)*n;
    pts.push(centre(5),centre(0));
    for(let j=0;j<n;j++){const k=(j+1)%n;faces.push([bot,j,k,5],[top,off+k,off+j,5]);}
    // Normales partagées à travers les changements de teinte, sauf aux coupes.
    const normals=pts.map(()=>[0,0,0]);
    const fn=faces.map(([a,b,c,k])=>{const f=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
      if(k!==5){const ids=[a,b,c];for(let j=0;j<3;j++){const u=sub(pts[ids[(j+1)%3]],pts[ids[j]]),v=sub(pts[ids[(j+2)%3]],pts[ids[j]]),w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));for(let l=0;l<3;l++)normals[ids[j]][l]+=w*f[l];}}
      return f;});
    const lisses=normals.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    faces.forEach(([a,b,c,k],i)=>{const f=fn[i];const normale=j=>{if(k===5)return f;const v=lisses[j], d=dot(v,f);return d>.08?v:unit(v.map((x,l)=>x+(.12-d)*f[l]));};piece(k).tri.push([pts[a],pts[b],pts[c],normale(a),normale(b),normale(c)]);});
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[1.15,6],pas:7,souplesse:0,rayon:1.10,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
