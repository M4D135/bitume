(function(B){'use strict';
  B.poste=B.poste||{};
  const R=.003, PAS=.04, FLANC=.9, TAU=2*Math.PI;
  const PALETTE=[[.46,.48,.50],[.51,.53,.55],[.56,.58,.60]];
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function tirage(g,i){
    let h=(g^Math.imul(i+1,0x9e3779b1))>>>0;
    h=Math.imul(h^(h>>>16),0x21f0aaad);
    h=Math.imul(h^(h>>>15),0x735a2d97);
    return ((h^(h>>>15))>>>0)/4294967296;
  }
  function rivet(p,x,y,s,h,phase,loin){
    // Repère direct : x, s*y, s*z. Le bombé sort des deux flancs.
    const pos=(u,v,w)=>[x+u,y+s*v,s*(FLANC+w)];
    const norm=(u,v,w)=>{const d=Math.hypot(u,v,w);return [u/d,s*v/d,s*w/d];};
    const sommet=pos(0,0,h), ns=[0,0,s], nb=[0,0,-s];
    const sphere=(R*R+h*h)/(2*h), centre=h-sphere;
    const anneau=(r,n,w,angle)=>{
      const a=[];
      for(let j=0;j<n;j++){
        const t=angle+j*TAU/n,u=r*Math.cos(t),v=r*Math.sin(t);
        a.push([pos(u,v,w),norm(u,v,w-centre)]);
      }
      return a;
    };
    const face=(a,b,c)=>p.tri.push([a[0],b[0],c[0],a[1],b[1],c[1]]);
    if(loin){
      // 2 triangles par tête, sans face arrière : le panneau la masque.
      const q=anneau(R,4,h*.36,Math.PI/8+phase);
      // Léger pli sur la diagonale, conserve une épaisseur vue de trois-quarts.
      for(const j of [0,2])q[j][0][2]=s*(FLANC+h*.60);
      face(q[0],q[1],q[2]);face(q[0],q[2],q[3]);
      return;
    }
    // Deux anneaux et un sommet sur une calotte sphérique, dessous fermé.
    const r=R*.76,w=centre+Math.sqrt(sphere*sphere-r*r);
    const a=anneau(R,8,0,phase),b=anneau(r,4,w,phase+TAU/8);
    for(let j=0;j<4;j++){
      const k=(j+1)%4,i=2*j,l=(i+2)%8;
      face(a[i],a[i+1],b[j]);face(a[i+1],a[l],b[j]);
      face(a[l],b[k],b[j]);face(b[j],b[k],[sommet,ns]);
    }
    for(let j=1;j<7;j++)face([a[0][0],nb],[a[j+1][0],nb],[a[j][0],nb]);
  }
  B.poste['rang-rivets']={
    placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:1.08,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const g=graineEntiere(o.graine),loin=o.niveau===1,pieces=[];
      for(let k=0;k<PALETTE.length;k++)pieces.push({nom:'poste-rang-rivets-alu-'+k,
        tri:[],mat:1.125,couleur:PALETTE[k].slice(),groupe:'rang-rivets'});
      // Quatre rangées de trente : deux hauteurs sur chaque flanc.
      for(let cote=0;cote<2;cote++)for(let rang=0;rang<2;rang++)for(let j=0;j<30;j++){
        const i=cote*60+rang*30+j,s=cote?1:-1;
        const t=tirage(g,i),k=Math.min(2,Math.floor(t*3));
        const h=.00165+.00012*(tirage(g^0x7f4a7c15,i)-.5);
        const phase=.12*(tirage(g^0x85ebca6b,i)-.5);
        rivet(pieces[k],(j-14.5)*PAS,.30+rang*.24,s,h,phase,loin);
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
