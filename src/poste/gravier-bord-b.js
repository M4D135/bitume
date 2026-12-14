(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gravier-bord-b', TAU=2*Math.PI;
  const COULEURS=[[.126,.111,.095],[.194,.169,.145],[.083,.076,.068]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>Math.hypot(...a);
  const unit=a=>a.map(v=>v/norm(a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 387;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Deux couronnes décalées, sans pointe centrale. L'enveloppe convexe
  // sélectionne les vraies cassures, plutôt qu'une triangulation régulière.
  function forme(c,loin){
    const r=rng(c.s), a=r()*TAU, n=3+Math.floor(r()*3), m=3+Math.floor(r()*2);
    const aplati=.18+.49*Math.pow(r(),1.45), allonge=.52+.46*r(), pente=.23*(r()-.5), eclat=r();
    const p=[];
    for(let k=0;k<2;k++){
      const nb=k?m:n, phase=a+(k?.36+1.15*r():0), rr=k?.38+.48*r():.78+.22*r();
      for(let j=0;j<nb;j++){
        const t=phase+TAU*(j+.45*(r()-.5))/nb, d=rr*(.58+.42*r())*(j===0&&eclat<.35?.70:1);
        const u=Math.cos(t)*d, v=Math.sin(t)*d*allonge;
        const x=u*Math.cos(a)-v*Math.sin(a), z=u*Math.sin(a)+v*Math.cos(a);
        p.push([x+(k?.20*(r()-.5):0),aplati*(k?.72+.28*r():.025*r())+(k?pente*u:0),z+(k?.22*(r()-.5):0)]);
      }
    }
    let diam=0, ab=[];
    for(let i=0;i<p.length;i++)for(let j=0;j<i;j++){const d=norm(sub(p[i],p[j]));if(d>diam){diam=d;ab=[i,j];}}
    const y0=Math.min(...p.map(v=>v[1]));
    const points=p.map(v=>[v[0]*c.d/diam,(v[1]-y0)*c.d/diam,v[2]*c.d/diam]);
    if(!loin)return points;
    // Garder les extrémités, le contact et le sommet du même caillou.
    const ids=new Set([...ab,p.findIndex(v=>v[1]===y0),p.findIndex(v=>v[1]===Math.max(...p.map(w=>w[1])))]);
    while(ids.size<5){let meilleur=-1,score=-1;for(let i=0;i<p.length;i++)if(!ids.has(i)){
      const d=Math.min(...Array.from(ids,j=>norm(sub(p[i],p[j]))));if(d>score){score=d;meilleur=i;}
    }ids.add(meilleur);}
    return Array.from(ids,i=>points[i]);
  }
  // Enveloppe convexe : orientation extérieure par demi-espace, puis
  // normales pondérées par angle, adoucies sans effacer les arêtes de fracture.
  function coque(p,tri){
    const f=[], ns=p.map(()=>[0,0,0]);
    for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(let k=j+1;k<p.length;k++){
      const v=cross(sub(p[j],p[i]),sub(p[k],p[i])), l=norm(v);if(l<1e-13)continue;
      let pos=false,neg=false;
      for(let q=0;q<p.length;q++)if(q!==i&&q!==j&&q!==k){const h=dot(v,sub(p[q],p[i]))/l;pos||=h>1e-10;neg||=h< -1e-10;}
      if(pos&&neg||!pos&&!neg)continue;
      const ids=pos?[i,k,j]:[i,j,k], n=v.map(x=>x*(pos?-1:1)/l);f.push([ids,n]);
      for(let q=0;q<3;q++){
        const u=sub(p[ids[(q+1)%3]],p[ids[q]]), w=sub(p[ids[(q+2)%3]],p[ids[q]]);
        const angle=Math.atan2(norm(cross(u,w)),dot(u,w));
        ns[ids[q]]=ns[ids[q]].map((x,t)=>x+n[t]*angle);
      }
    }
    for(const [ids,n] of f){
      const normales=ids.map(i=>{const s=unit(ns[i]);return unit(s.map((v,j)=>.55*v+.45*n[j]));});
      tri.push([...ids.map(i=>p[i]),...normales]);
    }
  }
  function implantation(g){
    const r=rng(g), cailloux=[];
    const noeuds=Array.from({length:7},()=>[.12*(r()-.5),.55+.45*r()]);
    for(let i=0;i<260;i++){
      const s=(g^Math.imul(i+1,0x9e3779b1))>>>0;
      const d=.010+.030*Math.pow(r(),.82), teinte=r()<.45?0:r()<.58?1:2;
      let x,z,ok=false;
      // Densité fluctuante longitudinalement, débris sur la frange côté route.
      // Distance minimale variable : petits nids et lacunes, pas de grille.
      for(let j=0;j<180&&!ok;j++){
        x=1.94*(r()-.5);
        const u=(x+1)*3, k=Math.floor(u), t=u-k;
        const centre=noeuds[k][0]*(1-t)+noeuds[k+1][0]*t+.025;
        z=.55*(r()-.5);
        const densite=(.38+.62*Math.exp(-Math.pow((z-centre)/.16,2)))*(noeuds[k][1]*(1-t)+noeuds[k+1][1]*t);
        if(j<140&&r()>densite)continue;
        ok=cailloux.every(c=>Math.hypot(c.x-x,c.z-z)>(c.d+d)*.42);
      }
      if(!ok){ // Repli déterministe : le plus grand interstice disponible.
        let meilleur=-Infinity;
        for(let j=0;j<180;j++){
          const u=1.94*(r()-.5),v=.55*(r()-.5);
          const libre=Math.min(...cailloux.map(c=>Math.hypot(c.x-u,c.z-v)-(c.d+d)*.42));
          if(libre>meilleur){meilleur=libre;x=u;z=v;}
        }
      }
      cailloux.push({x,z,d,s,teinte});
    }
    // Quelques éclats isolés définissent l'encombrement métrique exact.
    const axes=[[0,-1],[0,1],[2,-.3],[2,.3]];
    axes.forEach(([axe,bord],i)=>{const c=cailloux[i],p=forme(c,false),lim=(bord<0?Math.min:Math.max)(...p.map(v=>v[axe]));if(axe===0)c.x=bord-lim;else c.z=bord-lim;});
    return cailloux;
  }
  function selection(cailloux){
    // Quatre éclats de limite + 68 plus lisibles, répartis en 12 secteurs.
    const choix=new Set([0,1,2,3]);
    for(let b=0;b<12;b++){
      const candidats=cailloux.map((c,i)=>({c,i})).filter(({c,i})=>i>=4&&Math.min(11,Math.floor((c.x+1)*6))===b);
      candidats.sort((a,b)=>b.c.d-a.c.d||a.i-b.i);
      for(const {i} of candidats.slice(0,b<8?6:5))choix.add(i);
    }
    // 8*6+4*5+4=72, même si une case est exceptionnellement vide.
    for(const {i} of cailloux.map((c,i)=>({c,i})).sort((a,b)=>b.c.d-a.c.d||a.i-b.i)){
      if(choix.size>=72)break;choix.add(i);
    }
    return choix;
  }
  B.poste[NOM]={placement:{recul:[.30,.52],pas:2,souplesse:0,rayon:Math.hypot(1,.3),raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const pierres=implantation(seed(o.graine)), choix=loin?selection(pierres):null;
      const pieces=COULEURS.map((couleur,i)=>({nom:'poste-'+NOM+'-pierre-'+i,tri:[],mat:23,couleur:couleur.slice(),groupe:NOM}));
      pierres.forEach((c,i)=>{
        if(choix&&!choix.has(i))return;
        const p=forme(c,loin), x0=Math.min(...p.map(v=>v[0])),x1=Math.max(...p.map(v=>v[0]));
        const z0=Math.min(...p.map(v=>v[2])),z1=Math.max(...p.map(v=>v[2]));
        let x=Math.max(-1-x0,Math.min(1-x1,c.x)),z=Math.max(-.3-z0,Math.min(.3-z1,c.z));
        if(i===0)x=-1-x0;if(i===1)x=1-x1;if(i===2)z=-.3-z0;if(i===3)z=.3-z1;
        coque(p.map(v=>[x+v[0],v[1],z+v[2]]),pieces[c.teinte].tri);
      });
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
