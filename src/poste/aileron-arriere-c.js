(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'aileron-arriere-c', TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const mean = p => mul(p.reduce(add,[0,0,0]),1/p.length);
  function rng(g) {
    let s = 2166136261;
    if (typeof g === 'number' && Number.isFinite(g)) s = g >>> 0;
    else if (typeof g === 'string') for (let i=0;i<g.length;i++) s=Math.imul(s^g.charCodeAt(i),16777619);
    return () => { s=(s+0x6d2b79f5)|0; let t=Math.imul(s^(s>>>15),1|s); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Chaque volume a ses propres normales pondérées par angle, y compris les
  // petites vis. Aucun lissage entre volumes superposés ou pièces voisines.
  function loft(piece,rings) {
    const n=rings[0].length, p=rings.flat(), f=[], c=mean(p), last=p.length-n;
    for (let k=0;k<rings.length-1;k++) for (let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n; f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const i0=p.length, i1=i0+1;
    p.push(mean(rings[0]),mean(rings[rings.length-1]));
    for(let i=0;i<n;i++) { const j=(i+1)%n; f.push([i0,j,i],[i1,last+i,last+j]); }
    const volume=f.reduce((s,t)=>s+dot(sub(p[t[0]],c),cross(sub(p[t[1]],c),sub(p[t[2]],c))),0);
    const smooth=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      if(volume<0)[t[1],t[2]]=[t[2],t[1]];
      const v=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      const nn=unit(v);
      for(let j=0;j<3;j++) {
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),w=sub(p[t[(j+2)%3]],p[a]);
        smooth[a]=add(smooth[a],mul(nn,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return [t,nn];
    });
    const normals=smooth.map(unit);
    for(const [j,[t,nf]] of faces.entries()) {
      const cap=j>=2*n*(rings.length-1);
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>!cap&&dot(normals[i],nf)>.04?normals[i]:nf)]);
    }
  }
  // Contour convexe adouci : les arcs sont réellement tessellés et les
  // quatre anneaux de tranche matérialisent l'épaisseur et le congé.
  function arrondi(poly,r,n) {
    const p=[];
    for(let i=0;i<poly.length;i++) {
      const a=poly[i],u=poly[(i+poly.length-1)%poly.length],v=poly[(i+1)%poly.length];
      const b=mix(a,u,Math.min(.4,r/Math.hypot(...sub(u,a)))),c=mix(a,v,Math.min(.4,r/Math.hypot(...sub(v,a))));
      for(let j=0;j<=n;j++){const t=j/n;p.push(mix(mix(b,a,t),mix(a,c,t),t));}
    }
    return p;
  }
  function plaque(piece,poly,z0,z1,loin,r=.002) {
    const c=mean(poly),d=Math.abs(z1-z0),s=Math.sign(z1-z0);
    const inset=poly.map(p=>mix(p,c,Math.min(.20,r/Math.hypot(...sub(p,c)))));
    const ring=(q,z)=>q.map(p=>[p[0],p[1],z]);
    if(loin) loft(piece,[ring(poly,z0),ring(poly,z1)]);
    else loft(piece,[ring(inset,z0),ring(poly,z0+s*d*.24),ring(poly,z1-s*d*.24),ring(inset,z1)]);
  }
  // Profil à nez elliptique, cambrure légère, fuite fine mais fermée.
  // L'élément avant/bas reçoit une bande rouge intégrée au profil (pas
  // de décalcomanie). Les deux solides se rejoignent sur une coupe commune.
  function profil(piece,kind,debut,fin,segments,loin) {
    const haut=kind===0;
    const section=(a,z)=>{
      const t=(1-Math.cos(a))*.5, e=Math.sin(a)*(1-.66*t);
      const bomb=.0027*(1-(z/.515)**2);
      return [(haut?.002:.225)-(haut?.227:.200)*t,
        (haut?.358:.291)+(haut?.103:.057)*t+.008*Math.sin(Math.PI*t)+e*(haut?.030:.021)+bomb,z];
    };
    const zs=loin?[-.514,.514]:[-.514,-.509,-.47,-.24,0,.24,.47,.509,.514];
    const rings=zs.map((z,k)=>{
      const e=k===0||k===zs.length-1;
      return Array.from({length:segments},(_,i)=>{
        const a=debut+(fin-debut)*i/(kind===0?segments:segments-1),p=section(a,z);
        if(e&&!loin){p[0]=p[0]*.997;p[1]=p[1]*.997+(haut?.4:.32)*.003;}
        return p;
      });
    });
    loft(piece,rings);
  }
  function ellipses(piece,rows,n,axe,puissance=1) {
    const courbe=v=>Math.sign(v)*Math.pow(Math.abs(v),puissance);
    loft(piece,rows.map(([a,b,h,rx,ry])=>Array.from({length:n},(_,i)=>{
      const t=i*TAU/n,x=a+rx*courbe(Math.cos(t)),y=b+ry*courbe(Math.sin(t));
      return axe==='y'?[x,h,y]:[x,y,h];
    })));
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:1.10,souplesse:0,rayon:.55,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const blanc=[.76,.70,.61], rouge=[.42,.022,.016];
      profil(piece('plan-principal',16,blanc.slice()),0,0,TAU,loin?12:44,loin);
      const alpha=.68;
      profil(piece('volet-blanc',16,blanc.slice()),1,alpha,TAU-alpha,loin?11:39,loin);
      profil(piece('filet-rouge',16,rouge.slice()),1,-alpha,alpha,loin?5:13,loin);
      const derives=piece('derives',16,rouge.slice()), vis=piece('fixations',1.125,[.25,.23,.20]);
      const renfort=piece('renforts-interieurs',17,[.25,.015,.011]);
      const contour=[[.225,.485],[-.225,.485],[-.225,.085],[-.194,.065],[.168,.065],[.225,.115]].map(p=>[p[0],p[1],0]);
      const forme=loin?contour:arrondi(contour,.011,4);
      for(const s of [-1,1]) {
        plaque(derives,forme,s*.510,s*.522,loin,.0018);
        // Deux petites platines d'appui côté intérieur, épaisseur visible.
        for(const [x,y] of [[-.084,.391],[.133,.324]]) {
          const q=[[x+.036,y+.013,0],[x-.036,y+.013,0],[x-.041,y-.008,0],[x+.038,y-.008,0]];
          plaque(renfort,loin?q:arrondi(q,.005,2),s*.506,s*.510,loin,.0007);
        }
        for(const [x,y] of [[.147,.319],[-.096,.388],[-.191,.446],[.186,.453]]) {
          ellipses(vis,loin?[[x,y,s*.522,.0045,.0045],[x,y,s*.525,.0039,.0039]]:
            [[x,y,s*.522,.0060,.0060],[x,y,s*.523,.0060,.0060],[x,y,s*.5243,.0044,.0044],[x,y,s*.525,.0036,.0036]],loin?5:12,'z');
        }
      }
      const mat=piece('mat-central',7.125,[.027,.023,.020]);
      ellipses(mat,loin?[[ -.093,0,.010,.066,.028],[-.105,0,.387,.058,.024]]:
        [[-.093,0,.010,.066,.028],[-.092,0,.020,.069,.030],[-.090,0,.085,.064,.029],[-.098,0,.25,.053,.024],[-.105,0,.381,.058,.024],[-.105,0,.387,.055,.022]],loin?8:24,'y',.72);
      const base=piece('semelle-et-selle',17,[.042,.037,.031]);
      ellipses(base,loin?[[-.092,0,0,.092,.043],[-.092,0,.017,.089,.041]]:
        [[-.092,0,0,.087,.039],[-.092,0,.003,.092,.043],[-.092,0,.013,.092,.043],[-.092,0,.017,.088,.039]],loin?8:24,'y',.72);
      ellipses(base,loin?[[-.105,0,.356,.072,.037],[-.105,0,.384,.070,.035]]:
        [[-.105,0,.356,.070,.035],[-.105,0,.360,.074,.038],[-.105,0,.376,.074,.038],[-.105,0,.384,.070,.035]],loin?8:24,'y',.72);
      if(!loin) {
        // Quelques écailles de peinture en relief submillimétrique, concentrées
        // sur les arêtes exposées. Pas de bruit réparti sur toute la laque.
        const usure=piece('micro-eclats',18.125,[.29,.19,.12]);
        for(const s of [-1,1]) for(let i=0;i<11;i++) {
          const x=(i<7?.211-r()*.010:-.205+r()*.012),y=.135+.32*r(),rx=.0007+.0026*r(),ry=.002+.0065*r();
          if(y<.15&&x>.20)continue;
          const q=Array.from({length:5},(_,k)=>{const a=k*TAU/5,d=.70+.30*r();return [x+rx*d*Math.cos(a),y+ry*d*Math.sin(a),0];});
          plaque(usure,q,s*.5219,s*.52235,true);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
