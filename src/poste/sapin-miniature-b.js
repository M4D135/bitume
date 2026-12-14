(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'sapin-miniature-b', TAU = Math.PI * 2;
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const mix = (a, b, t) => add(a, mul(sub(b, a), t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function rng(s) {
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Bois et aiguilles persistantes : la saison change la teinte des pousses,
  // pas la présence des aiguilles. Valeurs linéaires, sans éclairage précuit.
  const PALETTES = {
    printemps: [[.023,.043,.009],[.046,.075,.014],[.084,.111,.022],[.145,.170,.036]],
    ete:       [[.019,.032,.006],[.034,.053,.010],[.062,.081,.015],[.099,.116,.022]],
    automne:   [[.022,.031,.007],[.044,.053,.010],[.074,.085,.016],[.132,.117,.023]],
    hiver:     [[.023,.034,.011],[.039,.050,.018],[.057,.069,.026],[.085,.087,.033]]
  };
  // Primitives fermées ; normale pondérée par angle, orientée vers le côté
  // extérieur de chaque face. Les bouquets ne partagent pas leurs normales.
  function mesh(piece, p, f) {
    const centre = mul(p.reduce(add, [0,0,0]), 1/p.length);
    const n = p.map(() => [0,0,0]);
    const faces = f.map(([a,b,c]) => {
      let v = cross(sub(p[b],p[a]), sub(p[c],p[a]));
      if (dot(v,sub(p[a],centre)) < 0) { [b,c] = [c,b]; v = mul(v,-1); }
      const u = unit(v), ids = [a,b,c];
      for (let j=0;j<3;j++) {
        const i=ids[j], x=sub(p[ids[(j+1)%3]],p[i]), y=sub(p[ids[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(u,Math.atan2(Math.hypot(...cross(x,y)),dot(x,y))));
      }
      return {ids,u};
    });
    const smooth=n.map(unit);
    for (const {ids,u} of faces) {
      // Aux plis très aigus, atténuer la normale interpolée sans inverser la face.
      const ns=ids.map(i=>dot(smooth[i],u)>1e-5?smooth[i]:unit(add(smooth[i],mul(u,.25-dot(smooth[i],u)))));
      piece.tri.push([...ids.map(i=>p[i]),...ns]);
    }
  }
  function fuseau(piece,a,b,w,h,t,rot,loin) {
    const d=unit(sub(b,a)), u=unit(cross([0,1,0],d)), v=cross(d,u);
    const s=add(mul(u,Math.cos(rot)),mul(v,Math.sin(rot)));
    const k=add(mul(v,Math.cos(rot)),mul(u,-Math.sin(rot)));
    const m=mix(a,b,t), p=[a,b], f=[];
    // La section triangulaire lointaine conserve un dos bombé et deux bords.
    const section=loin?[[0,1],[1,-.38],[-1,-.38]]:[[0,1],[1,.02],[0,-.52],[-.83,-.08]];
    for(const [x,y] of section) p.push(add(m,add(mul(s,x*w),mul(k,y*h))));
    for(let i=0;i<section.length;i++) {
      const j=2+i,q=2+(i+1)%section.length; f.push([0,j,q],[1,q,j]);
    }
    mesh(piece,p,f);
  }
  // Deux petites pousses effilées remplacent un gros bouquet à huit faces.
  // Les tétraèdres ont un dos décalé, pas de plans à double face.
  function pousse(piece,a,b,w,h,rot) {
    const d=unit(sub(b,a)), u=unit(cross([0,1,0],d)), v=cross(d,u);
    const m=mix(a,b,.43), s=add(mul(u,Math.cos(rot)),mul(v,Math.sin(rot)));
    const k=add(mul(v,Math.cos(rot)),mul(u,-Math.sin(rot)));
    mesh(piece,[a,b,add(m,add(mul(s,w),mul(k,h))),add(m,add(mul(s,-w*.82),mul(k,h*.28)))],
      [[0,2,3],[1,3,2],[0,1,2],[0,3,1]]);
  }
  function tronc(piece,axe,loin,phase) {
    const n=loin?3:5, p=[[0,0,0],axe(1.055)], f=[];
    for(let i=0;i<n;i++) {
      const a=phase+i*TAU/n;
      p.push([.026*Math.cos(a),0,.026*Math.sin(a)]);
      if(!loin) p.push(add(axe(.43),[.016*Math.cos(a+.13),0,.016*Math.sin(a+.13)]));
    }
    for(let i=0;i<n;i++) {
      const j=2+i*(loin?1:2), k=2+((i+1)%n)*(loin?1:2);
      if(loin) f.push([0,j,k],[1,k,j]);
      else f.push([0,j,k],[j,j+1,k],[k,j+1,k+1],[1,k+1,j+1]);
    }
    mesh(piece,p,f);
  }
  function fleche(piece,axe,loin,phase) {
    const n=loin?3:5, p=[axe(.92),axe(1.2)], f=[];
    for(let i=0;i<n;i++) {
      const a=phase+i*TAU/n;
      p.push(add(axe(1.055),[.045*Math.cos(a),-.012*Math.sin(a*2),.037*Math.sin(a)]));
    }
    if(loin) { // Tetraèdre : trois bords bas, une pointe fine.
      p.splice(0,1);
      f.push([1,2,3],[0,2,1],[0,3,2],[0,1,3]);
    } else for(let i=0;i<n;i++) f.push([0,2+i,2+(i+1)%n],[1,2+(i+1)%n,2+i]);
    mesh(piece,p,f);
  }
  // Couronne interne continue : crêtes décalées, creux profonds entre les
  // bouquets. Le LOD1 conserve sept couronnes entières, sans plans croisés.
  function couronne(piece,axe,h,L,n,az,r,loin) {
    const p=[axe(h+.12+.13*L),axe(h-.048-.12*L)], f=[];
    for(let j=0;j<2*n;j++) {
      const a=az+j*Math.PI/n+(r()-.5)*.24;
      const rr=L*(j%2?.54+.20*r():.84+.24*r())*(loin?1:.64);
      const y=h+L*(j%2?.05+.12*r():-.18-.14*r());
      p.push(add(axe(y),[rr*Math.cos(a),0,rr*Math.sin(a)]));
    }
    for(let j=0;j<2*n;j++) f.push([0,2+j,2+(j+1)%(2*n)],[1,2+(j+1)%(2*n),2+j]);
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement: {recul:[1.1,7],pas:1.35,souplesse:.20,rayon:.46,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, g=seed(o.graine), loin=o.niveau===1;
      const palette=PALETTES[Object.hasOwn(PALETTES,o.saison)?o.saison:'automne'];
      const r=rng(g), phase=TAU*r(), bx=(r()-.5)*.045,bz=(r()-.5)*.045;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const axe=y=>[bx*y+.018*vent*y*y,y,bz*y+.008*Math.sin(y*4)*y];
      const pieces=[], teintes={};
      function piece(nom,mat,couleur) {
        if(!teintes[nom]) { const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};teintes[nom]=p;pieces.push(p); }
        return teintes[nom];
      }
      const feuilles=i=>piece('aiguilles-'+i,27,palette[i]);
      tronc(piece('tronc',26,[.050,.036,.026]),axe,loin,phase);
      // Sept verticilles, à altitudes, rayons, angles et nombres différents.
      // Les rameaux secondaires se déploient en éventail de chaque axe.
      const hauteurs=[.255,.390,.517,.637,.749,.857,.972];
      const rayons=[.355,.327,.293,.255,.214,.175,.132];
      const nombres=[5,5,5,4,4,3,3];
      for(let i=0;i<7;i++) {
        const t=rng(g^Math.imul(i+1,0x9e3779b1)), h=hauteurs[i]+(t()-.5)*.032;
        const az=phase+i*2.39996323+(t()-.5)*.7;
        couronne(feuilles(i%3===1?1:0),axe,h,rayons[i],loin?[6,5,5,5,4,4,4][i]:4,az,t,loin);
        if(loin) continue;
        const nb=nombres[i];
        for(let j=0;j<nb;j++) {
          const q=rng(g^Math.imul(i+1,0x85ebca6b)^Math.imul(j+1,0xc2b2ae35));
          const a=az+j*TAU/nb+(q()-.5)*.52, d=[Math.cos(a),0,Math.sin(a)];
          const side=[-d[2],0,d[0]], L=rayons[i]*(.82+.31*q());
          const rac=axe(h+(q()-.5)*.037);
          const pied=add(rac,[0,.012+.020*q(),0]);
          const tip=add(rac,add(mul(d,L),add(mul(side,(q()-.5)*L*.16),[0,-L*(.12+.18*q()),0])));
          const w=L*.22*(.86+.27*q()), ep=(.019+L*.15)*(.83+.25*q());
          const col=q()<.29?0:1;
          fuseau(feuilles(col),pied,tip,w,ep,.43+.15*q(),(q()-.5)*.28,loin);
          for(let k=0;k<(j===i%nb?3:2);k++) {
            const signe=k===1?1:-1, t0=(k===2?.70:.28+.25*k)+.07*q();
            const base=add(mix(pied,tip,t0),[0,L*.045,0]);
            const az2=a+signe*(k===2?.18+.30*q():.54+.62*q());
            const l2=L*(.35+.17*q())*(k===2?.68:k?.83:1);
            for(let f=0;f<2;f++) {
              const a3=az2+(f?1:-1)*(.11+.19*q());
              const ell=l2*(f?.69+.20*q():.88+.12*q());
              const b=add(base,[ell*Math.cos(a3),-ell*(.17+.28*q()),ell*Math.sin(a3)]);
              pousse(feuilles(q()<.24?3:2),add(base,[0,(q()-.5)*.009,0]),b,ell*(.16+.13*q()),ell*(.17+.08*q()),(q()-.5)*.48);
            }
          }
        }
      }
      fleche(feuilles(2),axe,loin,phase+.34);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
