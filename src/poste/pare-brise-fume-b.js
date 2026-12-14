(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'pare-brise-fume-b', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function alea(g) {
    let s = 46;
    if (typeof g === 'number' && Number.isFinite(g)) s = g >>> 0;
    if (typeof g === 'string') {
      s = 2166136261;
      for (let i=0;i<g.length;i++) s = Math.imul(s^g.charCodeAt(i),16777619) >>> 0;
    }
    return () => {
      s = (s+0x6d2b79f5) >>> 0;
      let t = Math.imul(s^(s>>>15),1|s);
      t ^= t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Anneaux CCW vus dans le sens du balayage. Fermeture par éventails ;
  // normales pondérées par angle, sans moyenne entre volumes indépendants.
  function balayage(piece, anneaux, normalesFlanc) {
    const k=anneaux[0].length, m=anneaux.length, p=anneaux.flat(), f=[];
    for (let i=0;i<m-1;i++) for (let j=0;j<k;j++) {
      const a=i*k+j, b=i*k+(j+1)%k;
      f.push([a,b,b+k],[a,b+k,a+k]);
    }
    for (const i of [0,m-1]) {
      const c=p.length;
      p.push(mul(anneaux[i].reduce(add,[0,0,0]),1/k));
      for (let j=0;j<k;j++) {
        const a=i*k+j,b=i*k+(j+1)%k;
        f.push(i===0?[c,b,a]:[c,a,b]);
      }
    }
    const n=p.map(()=>[0,0,0]);
    const nf=f.map(t=>{
      const v=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),w=sub(p[t[(j+2)%3]],p[a]);
        n[a]=add(n[a],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return v;
    });
    const nn=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>{
      const l=normalesFlanc?normalesFlanc(i,j,nf[i]):nn[j];
      return dot(l,nf[i])>.015?l:nf[i];
    })]));
  }
  function cylindre(piece, centre, axe, u, v, profil, k) {
    balayage(piece,profil.map(([h,r])=>Array.from({length:k},(_,j)=>{
      const a=TAU*j/k;
      return add(add(centre,mul(axe,h)),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
    })));
  }
  B.poste[NOM] = {
    placement: {recul:[0,0],pas:.65,souplesse:0,rayon:.34,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const r=alea(o.graine), phase=TAU*r(), a=.0025*(r()-.5), b=.003*(r()-.5);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p); return p;
      };
      const vitre=piece('ecran-fume',16,[.043,.044,.041]);
      const levre=piece('chant-arrondi',16,[.067,.068,.064]);
      const joint=piece('joint-noir',7.25,[.018,.019,.021]);
      const vis=piece('sept-vis',1.125,[.32,.30,.27]);
      const rondelle=loin?null:piece('rondelles',7.375,[.029,.028,.027]);
      const fente=loin?null:piece('fentes',7,[.022,.023,.024]);
      const n=loin?8:30;
      const ts=Array.from({length:n+1},(_,i)=>-Math.PI/2+Math.PI*i/n);
      // Une coque thermoformée, non un demi-cylindre vertical : les ailes
      // descendent vers le pilote, le sommet recule et le galbe est continu.
      const hauteur=t=>.030+.1065*Math.pow(Math.max(0,Math.cos(t)),1.12)
        +a*Math.sin(2*t)+b*Math.sin(3*t)*Math.cos(t);
      const sommet=Math.max(...ts.map(hauteur));
      const h=t=>hauteur(t)*(.1365/sommet);
      const radial=t=>unit([.270*Math.cos(t),0,.211*Math.sin(t)]);
      function centre(t,y) {
        const c=Math.cos(t), q=y/h(t);
        return [-.042+.211*c-.049*q*(.30+.70*c)*(.78+.22*q)+.003*q*Math.sin(t)+
          .0018*Math.sin(3*t+phase)*c, y, .270*Math.sin(t)-.002*q*c*Math.sin(t)];
      }
      const pos=(t,y,d)=>add(centre(t,y),mul(radial(t),d));
      const ep=.0017, kV=loin?4:6;
      function normaleVitre(t,y,d) {
        // Dérivées du galbe à hauteur constante : normales optiques lisses,
        // indépendantes de la mince tranche et de la triangulation.
        const dt=.00001, dy=.00001;
        return unit(cross(sub(pos(t,y+dy,d),pos(t,y-dy,d)),
          sub(pos(t+dt,y,d),pos(t-dt,y,d))));
      }
      const anneauxV=ts.map(t=>{
        const bas=.005, haut=h(t), milieu=(bas+haut)*.5;
        return (loin?[[bas,ep],[haut,ep],[haut,-ep],[bas,-ep]]:
          [[bas,ep],[milieu,ep],[haut,ep],[haut,-ep],[milieu,-ep],[bas,-ep]])
          .map(([y,d])=>pos(t,y,d));
      });
      balayage(vitre,anneauxV,(i,j,face)=>{
        if(i>=2*n*kV)return face;
        const arete=Math.floor(i/2)%kV, ext=arete<kV/2-1, int=arete>=kV/2&&arete<kV-1;
        if(!ext&&!int)return face;
        const t=ts[Math.floor(j/kV)], y=anneauxV[Math.floor(j/kV)][j%kV][1];
        return mul(normaleVitre(t,y,ext?ep:-ep),ext?1:-1);
      });
      // Bourrelets arrondis continus, écart d'épaisseur discret aux extrémités.
      function bourrelet(p, altitude, rx, ry) {
        const k=loin?4:8;
        balayage(p,ts.map(t=>Array.from({length:k},(_,j)=>{
          const ang=TAU*j/k, mod=1+.07*Math.sin(2*t+phase)*Math.cos(t);
          const pt=centre(t,altitude(t));
          return add(pt,add(mul(radial(t),rx*mod*Math.cos(ang)),[0,ry*Math.sin(ang),0]));
        })));
      }
      bourrelet(levre,h,.0035,.0035);
      bourrelet(joint,()=>.005,.005,.005);
      // Point réellement posé sur le triangle extérieur du LOD courant.
      // Pas de vis flottante dans la corde des grands segments éloignés.
      function ancrage(t,y) {
        const u=(t+Math.PI/2)*n/Math.PI, j=Math.min(n-1,Math.floor(u)), f=u-j;
        const mix=(a,b,q)=>add(mul(a,1-q),mul(b,q));
        const g=anneauxV[j], d=anneauxV[j+1];
        const bas=mix(g[0],d[0],f), diag=mix(g[0],d[1],f), haut=mix(g[1],d[1],f);
        const [p,q]=y<=diag[1]?[bas,diag]:[diag,haut];
        return mix(p,q,(y-p[1])/(q[1]-p[1]));
      }
      // Sept fixations basses, espacements et orientations individualisés.
      // Le collet est un volume fermé, pas une texture ni un symbole.
      const angles=[-1.30,-.91,-.48,.018,.43,.89,1.29];
      angles.forEach((t,i)=>{
        t+=.025*(r()-.5);
        const y=.015+.0016*(r()-.5), normal=radial(t);
        const axe=unit(add(normal,[0,.24+.025*Math.cos(t),0]));
        const haut=unit(sub([0,1,0],mul(axe,axe[1]))), cote=cross(axe,haut);
        const az=TAU*r(), u=add(mul(haut,Math.cos(az)),mul(cote,Math.sin(az))), v=cross(axe,u);
        const c=ancrage(t,y), rayon=.00365+.00025*r();
        if (!loin) cylindre(rondelle,c,axe,u,v,[[-.0004,.0045],[.00065,.0045]],8);
        cylindre(vis,c,axe,u,v,loin?[[.0003,rayon],[.0018,rayon*.85]]:
          [[.0006,rayon],[.00135,rayon],[.0024,rayon*.72]],loin?4:8);
        if (!loin) {
          const anneau=(d)=>[[-.00215,-.00034],[.00215,-.00034],[.00215,.00034],[-.00215,.00034]]
            .map(([x,y])=>add(add(c,mul(axe,d)),add(mul(u,x),mul(v,y))));
          balayage(fente,[anneau(.00236),anneau(.00247)]);
        }
      });
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
