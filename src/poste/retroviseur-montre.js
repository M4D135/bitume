(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,d,m)=>Number.isFinite(v)?Math.max(-m,Math.min(m,v)):d;
  function seed(g){
    if(Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Profil de révolution [abscisse axiale, rayon], du pôle arrière au pôle avant.
  // Repère direct (u,v,w), normales analytiques adoucies hors des arêtes de coupe.
  function tourner(piece,c,w,u,profil,n,optique){
    const v=cross(w,u), rings=[];
    const normale=(dh,dr)=>unit([dh,-dr]);
    for(let k=0;k<profil.length;k++){
      const [h,r]=profil[k], p=add(c,mul(w,h));
      if(!r){rings.push([{p,n:mul(w,k===0?-1:1)}]);continue;}
      const prev=profil[k-1],next=profil[k+1];
      const a=normale(h-prev[0],r-prev[1]), b=normale(next[0]-h,next[1]-r);
      const [nr,nh]=unit(add(a,b));
      rings.push(Array.from({length:n},(_,i)=>{
        const t=TAU*i/n, d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
        return {p:add(p,mul(d,r)),n:unit(add(mul(d,nr),mul(w,nh))),d,r};
      }));
    }
    function tri(a,b,c,k){
      const [h0,r0]=profil[k],[h1,r1]=profil[k+1];
      const normal=q=>{
        if(h0===h1)return mul(w,r1>r0?-1:1);
        if(optique===true&&k>= (profil.length===3?1:2))
          return q.d?unit(add(w,mul(q.d,2*.003*q.r/(.0565**2)))):w.slice();
        if(optique==='tube'&&q.d)return unit(add(q.d,mul(w,(r0-r1)/(h1-h0))));
        return q.n;
      };
      piece.tri.push([a.p,b.p,c.p,normal(a),normal(b),normal(c)]);
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=rings[k],b=rings[k+1],j=(i+1)%n;
      if(a.length===1)tri(a[0],b[j],b[i],k);
      else if(b.length===1)tri(a[i],a[j],b[0],k);
      else{tri(a[i],a[j],b[j],k);tri(a[i],b[j],b[i],k);}
    }
  }
  function tube(piece,a,b,r1,r2,n){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w));
    const l=Math.hypot(...sub(b,a));
    tourner(piece,a,w,u,[[0,0],[0,r1],[l,r2],[l,0]],n,'tube');
  }
  function boule(piece,c,r,n){
    tourner(piece,c,[0,1,0],[1,0,0],[[-r,0],[-r*.62,r*.785],[r*.62,r*.785],[r,0]],n);
  }
  B.poste['retroviseur-montre']={
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.16,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const s=seed(o.graine), patine=((Math.imul(s^0x9e3779b9,0x85ebca6b)>>>0)/4294967295-.5)*.006;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-retroviseur-montre-'+nom,tri:[],mat,couleur,groupe:'retroviseur-montre'};pieces.push(p);return p;};
      // Axe x avant, miroir vers -x. Hampe de 115 + 85 mm entre axes.
      const pied=[0,0,0],coude=[0,.115,0],pivot=[-.022,.115+Math.sqrt(.085**2-.022**2),0];
      const chrome=piece('hampe',1.25,[.66,.68,.70]);
      tube(chrome,pied,coude,.0058,.0048,loin?4:12);
      tube(chrome,coude,pivot,.0048,.0042,loin?4:12);
      if(!loin){
        const socle=piece('socle',1.125,[.38,.40,.42]);
        tube(socle,pied,[0,.008,0],.011,.008,12);
        boule(chrome,coude,.0069,10);
        boule(chrome,pivot,.009,10);
      }
      // Réglage manuel en radians autour de la rotule, borné à ±30° / ±20°.
      const lacet=clamp(o.lacet,0,Math.PI/6),tangage=clamp(o.tangage,0,Math.PI/9);
      const w=[-Math.cos(tangage)*Math.cos(lacet),Math.sin(tangage),Math.cos(tangage)*Math.sin(lacet)];
      const u=[Math.sin(tangage)*Math.cos(lacet),Math.cos(tangage),-Math.sin(tangage)*Math.sin(lacet)];
      const c=add(pivot,add(mul(u,.044),mul(w,.023)));
      // Embout de serrage visible derrière la coque, solidaire du pivot.
      if(!loin)tube(chrome,pivot,add(pivot,mul(w,.014)),.0068,.0075,8);
      const coque=piece('coque',7.375,[.018+patine,.020+patine,.023+patine]);
      tourner(coque,c,w,u,loin?[[-.029,0],[-.023,.050],[.005,.060],[.005,0]]:
        [[-.027,0],[-.023,.031],[-.014,.051],[-.004,.060],[.006,.059],[.006,0]],loin?8:24);
      const miroir=piece('miroir',1.125,[.64,.70,.74]);
      // Verre convexe : flèche de 3 mm, reflet satiné via la matière autorisée.
      tourner(miroir,c,w,u,loin?[[.004,0],[.008,.0565],[.011,0]]:
        [[.004,0],[.004,.0565],[.008,.0565],[.0103,.030],[.011,0]],loin?8:24,true);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
