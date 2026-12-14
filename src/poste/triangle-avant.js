(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 46;
    let h=2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function cadre(a,b) {
    const w=unit(sub(b,a)), u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[1,0,0],w));
    return [u,cross(w,u),w];
  }
  // Profil axial fermé : flancs lissés, portées usinées à normale plane.
  // Les coordonnées d'arête sont communes aux flancs et aux bouchons.
  function profil(piece,a,b,n,sections,phase=0,plat=false) {
    const [u,v,w]=cadre(a,b), L=Math.hypot(...sub(b,a));
    const pts=[], normals=[], faces=[];
    for (let k=0;k<sections.length;k++) {
      const [t,rx,ry]=sections[k], c=mix(a,b,t);
      const p=sections[Math.max(0,k-1)], q=sections[Math.min(sections.length-1,k+1)];
      const dx=(q[1]-p[1])/((q[0]-p[0])*L), dy=(q[2]-p[2])/((q[0]-p[0])*L);
      for(let j=0;j<n;j++) {
        const h=phase+TAU*j/n, co=Math.cos(h), si=Math.sin(h);
        pts.push(add(c,add(mul(u,rx*co),mul(v,ry*si))));
        normals.push(unit(add(add(mul(u,co/rx),mul(v,si/ry)),mul(w,-dx*co*co/rx-dy*si*si/ry))));
      }
    }
    for(let k=0;k<sections.length-1;k++) for(let j=0;j<n;j++) {
      const i=k*n+j, h=k*n+(j+1)%n;
      faces.push([i,h,h+n],[i,h+n,i+n]);
    }
    for(const f of faces) {
      const [i,j,k]=f, fn=unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));
      piece.tri.push([...f.map(x=>pts[x]),...f.map(x=>!plat&&dot(normals[x],fn)>1e-8?normals[x]:fn)]);
    }
    const end=(sections.length-1)*n;
    for(let j=1;j<n-1;j++) {
      const neg=mul(w,-1);
      piece.tri.push([pts[0],pts[j+1],pts[j],neg,neg,neg]);
      piece.tri.push([pts[end],pts[end+j],pts[end+j+1],w,w,w]);
    }
  }
  function cyl(p,a,b,n,r,s=r) {profil(p,a,b,n,[[0,r,s],[1,r,s]]);}
  function ecrou(p,a,b) {profil(p,a,b,6,[[0,.015,.015],[.72,.015,.015],[1,.012,.012]],0,true);}
  // Bourrelet de graisse irrégulier, fermé sur lui-même et non peint sur le métal.
  function graisse(p,c,R,r,phase) {
    const N=12,M=6,pts=[],ns=[];
    for(let i=0;i<N;i++) {
      const t=TAU*i/N, co=Math.cos(t), si=Math.sin(t);
      const rr=r*(1+.24*Math.sin(3*t+phase)+.15*Math.cos(5*t-phase));
      for(let j=0;j<M;j++) {
        const h=TAU*j/M, ch=Math.cos(h), sh=Math.sin(h);
        pts.push(add(c,[(R+rr*ch)*co,rr*sh,-(R+rr*ch)*si]));
        ns.push([ch*co,sh,-ch*si]);
      }
    }
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const a=i*M+j,b=((i+1)%N)*M+j,d=i*M+(j+1)%M,e=((i+1)%N)*M+(j+1)%M;
      for(const f of [[a,b,e],[a,e,d]]) p.tri.push([...f.map(k=>pts[k]),...f.map(k=>ns[k])]);
    }
  }
  const placement=Object.freeze({recul:Object.freeze([0,0]),pas:1,souplesse:0,rayon:.34,raccord:0});
  B.poste['triangle-avant']={placement,creer(options) {
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    const h=seed(o.graine), phase=(h/4294967296)*TAU;
    const nuance=.94+.12*((Math.imul(h^0x9e3779b9,0x85ebca6b)>>>0)/4294967296);
    const pieces=[];
    function piece(nom,mat,couleur) {
      const p={nom:'poste-triangle-avant-'+nom,tri:[],mat,couleur,groupe:'triangle-avant'};
      pieces.push(p);return p;
    }
    const forge=piece('bras-forges',1.125,[.035*nuance,.039*nuance,.043*nuance]);
    const logement=piece('logements',1.125,[.048,.052,.056]);
    const acier=piece('axes-renforces',1.25,[.39,.42,.45]);
    const rotule=piece('rotules',1.25,[.25,.28,.30]);
    const gras=piece('graisse',17,[.036,.025,.014]);
    const vis=loin?null:piece('ecrous',1.125,[.25,.27,.29]);
    const joint=loin?null:piece('joints',7.25,[.022,.023,.024]);
    // Quatre centres de bras de 400 mm exactement. Deux triangles de suspension
    // superposés, pivot de châssis suivant x, pivot de fusée suivant y.
    const z0=-.175,z1=z0+Math.sqrt(.4*.4-.18*.18);
    const dy=.044;
    for(const y of [dy,.244]) {
      const sommet=[0,y,z1];
      for(const signe of [-1,1]) {
        const a=[signe*.18,y,z0];
        const sections=loin?[[0,.019,.012],[1,.015,.010]]:
          [[0,.019,.012],[.13,.027,.016],[.43,.020,.011],[.78,.019,.012],[1,.023,.014]];
        profil(forge,a,sommet,loin?4:12,sections,loin?Math.PI/4:0);
        const A=add(a,[-.021,0,0]), D=add(a,[.021,0,0]);
        profil(logement,A,D,loin?4:12,loin?[[0,.027,.027],[1,.027,.027]]:
          [[0,.023,.023],[.14,.029,.029],[.86,.029,.029],[1,.023,.023]],loin?Math.PI/4:0);
        const ax=add(a,[-.030,0,0]), bx=add(a,[.030,0,0]);
        profil(acier,ax,bx,loin?4:9,loin?[[0,.010,.010],[1,.010,.010]]:
          [[0,.009,.009],[.11,.012,.012],[.89,.012,.012],[1,.009,.009]],loin?Math.PI/4:0);
        if(!loin) {
          cyl(joint,add(a,[-.024,0,0]),add(a,[-.0215,0,0]),8,.020);
          ecrou(vis,add(a,[.024,0,0]),add(a,[.033,0,0]));
        }
      }
      const a=add(sommet,[0,-.013,0]), b=add(sommet,[0,.016,0]);
      profil(logement,a,b,loin?6:16,loin?[[0,.027,.027],[1,.027,.027]]:
        [[0,.023,.023],[.18,.032,.032],[.82,.032,.032],[1,.025,.025]]);
      const A=add(sommet,[0,-.044,0]), D=add(sommet,[0,.044,0]);
      profil(rotule,A,D,loin?6:12,loin?[[0,.011,.011],[1,.011,.011]]:
        [[0,.009,.009],[.17,.012,.012],[.52,.016,.016],[.77,.018,.018],[1,.010,.010]]);
      if(loin) cyl(gras,add(sommet,[0,.016,0]),add(sommet,[0,.023,0]),4,.020);
      else {
        graisse(gras,add(sommet,[0,.0175,0]),.020,.006,phase+y*19);
        ecrou(vis,add(sommet,[0,.034,0]),add(sommet,[0,.042,0]));
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
