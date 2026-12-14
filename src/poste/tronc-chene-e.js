(function(B){'use strict';B.poste=B.poste||{};
  // Chêne adulte : plaques et contreforts dans une seule peau fermée.
  // Pas de doublure, de texture ni de géométrie cachée sous les plaques.
  const TAU=2*Math.PI, NOM='tronc-chene-e';
  const palette=[ [.024,.017,.012], [.039,.028,.020], [.050,.036,.026],
    [.061,.046,.035], [.075,.058,.044], [.048,.043,.030] ];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 641;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const r=rng(s), detail=rng(s^0x9e3779b9), teinte=rng(s^0x85ebca6b);
    const phase=r()*TAU, inclinX=(r()-.5)*.09,inclinZ=(r()-.5)*.09;
    const racines=Array.from({length:5},(_,i)=>({a:phase+i*TAU/5+(r()-.5)*.51,l:.23+.25*r(),w:.12+.09*r(),h:.19+.32*r()}));
    const N=loin?14:18;
    const plaques=Array.from({length:N},(_,i)=>({a:phase+i*TAU/N+(r()-.5)*.13,
      p:r()*TAU,q:r()*TAU,relief:.038+.031*r(),ton:r(),fente:.8+3.6*r(),osc:.10+.14*r()}));
    const ys=loin?[0,.25,.95,2.85,5]:[0,.085,.23,.46,.74,1.07,1.39,1.70,2.02,2.36,2.72,3.10,3.56,4.06,4.53,5];
    const profils=loin?[0,.50]:[0,.23,.70], M=plaques.length*profils.length;
    const points=[], faces=[];
    const centre=y=>[inclinX*(y/5)**1.4+.018*Math.sin(y*.92),y,inclinZ*(y/5)**1.4+.014*Math.sin(y*1.26)];
    function anglePlaque(i,y){const p=plaques[i%N];return p.a+(i===N?TAU:0)+.061*Math.sin(y*1.65+p.p)+.028*Math.sin(y*3.7+p.q);}
    function ray(a,y){
      let base=.352-.014*(y/5)+.007*Math.sin(y*1.18+phase)+.009*Math.cos(3*a+phase);
      // Contreforts asymétriques : l'épaisseur des racines s'amortit avec la hauteur.
      let emp=0;
      for(const root of racines){const d=Math.atan2(Math.sin(a-root.a-.065*y),Math.cos(a-root.a-.065*y));
        emp+=root.l*Math.exp(-.5*(d/root.w)**2)*Math.exp(-y/root.h);}
      return base+emp+.038*Math.exp(-y/.42);
    }
    for(let k=0;k<ys.length;k++)for(let i=0;i<N;i++)for(let j=0;j<profils.length;j++){
      const p=plaques[i], t=profils[j];
      const y=ys[k]+((k===0||k===ys.length-1)?0:(loin?.035:Math.min(.13,ys[k]*.45,(ys[k]-ys[k-1])*.38,(ys[k+1]-ys[k])*.38))*Math.sin(i*1.7+k*1.8+p.q)*Math.sin(Math.PI*(.2+.65*t)));
      const u=t+Math.sin(Math.PI*t)*.095*Math.sin(y*3.9+p.q);
      const a=anglePlaque(i,y)*(1-u)+anglePlaque(i+1,y)*u;
      const creux=loin?(j===0?1:0):[1,-.12,.04][j];
      const interruption=Math.exp(-(((y-p.fente)/.24)**2));
      const cassure=interruption*Math.sin(Math.PI*t)*.024;
      const relief=p.relief*(.88+.23*Math.sin(y*2.7+p.p)+.17*Math.sin(y*6.8+p.q))*(1-.50*interruption);
      const bruit=((detail()-.5)*(loin?.003:.019)+.009*Math.sin(y*5.2+p.p)*p.osc)*Math.sin(Math.PI*t);
      const rad=ray(a,y)-creux*relief-cassure+bruit;
      const c=centre(y);points.push([c[0]+rad*Math.cos(a),y,c[2]+rad*Math.sin(a)]);
    }
    // Anneaux reliés avec winding extérieur (x avant, y haut, z droite).
    for(let k=0;k<ys.length-1;k++)for(let j=0;j<M;j++){
      const a=k*M+j,b=k*M+(j+1)%M,c=a+M,d=b+M;
      const p=plaques[Math.floor(j/profils.length)], cote=j%profils.length;
      const variation=teinte(), fissure=Math.abs((ys[k]+ys[k+1])*.5-p.fente)<.23;
      let mat=loin?(p.ton<.25?1:p.ton>.78?3:2):
        (cote===0?(variation<.48?0:1):cote===2?(variation<.25?0:variation<.75?1:2):
         p.ton+variation*.35<.38?1:p.ton+variation*.35>1.02?4:variation>.49?3:2);
      if(!loin&&fissure&&cote===1)mat=1;
      if(k<3&&p.ton>.50&&variation>.66)mat=5;
      // Alterner les diagonales évite une trame répétitive dans les reflets.
      if((j+k)%2)faces.push([a,c,b,mat],[b,c,d,mat]);
      else faces.push([a,c,d,mat],[a,d,b,mat]);
    }
    const bas=points.push(centre(0))-1, haut=points.push(centre(5))-1, dernier=(ys.length-1)*M;
    for(let j=0;j<M;j++){const h=(j+1)%M;faces.push([bas,j,h,1,true],[haut,dernier+h,dernier+j,2,true]);}
    const normales=points.map(()=>[0,0,0]);
    // Moyenne pondérée par angle, indépendamment de la teinte des plaques.
    const fn=faces.map(f=>{
      const n=unit(cross(sub(points[f[1]],points[f[0]]),sub(points[f[2]],points[f[0]])));
      if(!f[4])for(let j=0;j<3;j++){
        const a=f[j],u=sub(points[f[(j+1)%3]],points[a]),v=sub(points[f[(j+2)%3]],points[a]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++)normales[a][l]+=w*n[l];
      }
      return n;
    });
    const lisses=normales.map(n=>Math.hypot(...n)>0?unit(n):[0,1,0]);
    const pieces=[];
    for(let i=0;i<palette.length;i++)pieces.push({nom:'poste-'+NOM+'-ecorce-'+i,tri:[],mat:26,couleur:palette[i].slice(),groupe:NOM});
    faces.forEach((f,i)=>{
      const n=fn[i];
      const ns=f.slice(0,3).map(j=>{const m=lisses[j];
        // Préserve le pli des sillons sans normale inversée sur les faces concaves.
        if(f[4])return n.slice();
        const w=dot(n,m)<.25?.72:.06;
        return unit(m.map((v,k)=>(1-w)*v+w*n[k]));
      });
      pieces[f[3]].tri.push([points[f[0]],points[f[1]],points[f[2]],...ns]);
    });
    return pieces.filter(p=>p.tri.length);
  }
  B.poste[NOM]={placement:{recul:[1.4,8],pas:7,souplesse:0,rayon:.90,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
