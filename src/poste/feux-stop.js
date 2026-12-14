(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Feu arrière : face lumineuse vers -x, y haut, z droite. Mètres et RGB linéaire.
  const NOM = 'feux-stop';
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const clamp = f => typeof f === 'number' && Number.isFinite(f) ? Math.max(0,Math.min(1,f)) : 0;

  // Contour dans le plan yz, sens +x. Quatre quarts de cercle ou quatre coins.
  function contour(x, hy, hz, r, n, cy = .05, cz = 0) {
    const p = [];
    for (let k=0;k<4;k++) {
      const sy = k===0 || k===3 ? 1 : -1;
      const sz = k<2 ? 1 : -1;
      for (let j=0;j<n;j++) {
        const a = (k+(n===1 ? 0 : j/(n-1)))*Math.PI/2;
        p.push([x,cy+sy*(hy-r)+r*Math.cos(a),cz+sz*(hz-r)+r*Math.sin(a)]);
      }
    }
    return p;
  }
  // Chaque composante est fermée ; normales pondérées par angle, sans soudure
  // entre matières. Les contours successifs gardent leur orientation.
  function maillage(piece,p,f,optique) {
    const acc = p.map(() => [0,0,0]);
    for (const t of f) {
      const n = unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for (let i=0;i<3;i++) {
        const k=t[i], u=sub(p[t[(i+1)%3]],p[k]), v=sub(p[t[(i+2)%3]],p[k]);
        const a=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for (let d=0;d<3;d++) acc[k][d]+=a*n[d];
      }
    }
    const ns=acc.map(unit);
    for (const [a,b,c] of f) {
      const face=optique && p[a][0]===optique && p[b][0]===optique && p[c][0]===optique;
      // Même galbe optique sur les zones rouges et les diffuseurs : un seul reflet.
      const normale=i=>face?unit([-1,5.2*(p[i][1]-.05),5.2*p[i][2]]):ns[i];
      piece.tri.push([p[a],p[b],p[c],normale(a),normale(b),normale(c)]);
    }
  }
  function empiler(piece, anneaux, ferme, optique) {
    const n=anneaux[0].length, m=anneaux.length, p=anneaux.flat(), f=[];
    for (let k=0;k<(ferme?m:m-1);k++) for (let i=0;i<n;i++) {
      const j=(i+1)%n, a=k*n+i,b=k*n+j,c=((k+1)%m)*n+j,d=((k+1)%m)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    if (!ferme) for (let i=1;i<n-1;i++) {
      f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    }
    maillage(piece,p,f,optique);
  }
  function boitierLointain(piece) {
    const p=contour(-.0115,.048,.048,0,1);
    p.push([.012,.05,0]);
    maillage(piece,p,[[0,2,1],[0,3,2],[0,1,4],[1,2,4],[2,3,4],[3,0,4]]);
  }
  function segmentLointain(piece, cy) {
    const p=contour(-.02095,.006,.035,0,1,cy);
    p.push([-.019,cy,0]);
    maillage(piece,p,[[0,2,1],[0,3,2],[0,1,4],[1,2,4],[2,3,4],[3,0,4]],-.02095);
  }
  // La géométrie demeure fixe : rééclairage des trois diffuseurs par couleur.
  // Ne nécessite ni texture ni allocation lorsque les pièces sont réutilisées.
  function reglerFreinage(pieces, freinage) {
    const f=clamp(freinage);
    for (const p of pieces) if (p.nom.startsWith('poste-feux-stop-led-')) {
      p.couleur[0]=.132+.788*f;
      p.couleur[1]=.004+.018*f;
      p.couleur[2]=.007+.009*f;
    }
    return pieces;
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.15, souplesse:0, rayon:.08, raccord:0 },
    reglerFreinage,
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, pieces=[];
      const piece=(nom,mat,couleur) => {
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p); return p;
      };
      const cadre=piece('cadre-chrome',1.25,[.63,.65,.68]);
      const n=loin?1:4;
      const c=(x,h,r)=>contour(x,h,h,loin?0:r,n);
      empiler(cadre, loin ? [c(-.022,.05,0),c(-.012,.05,0),c(-.012,.043,0),c(-.022,.043,0)] : [
        c(-.022,.0485,.0055),c(-.0205,.05,.007),c(-.012,.05,.007),
        c(-.012,.043,.0035),c(-.020,.043,.0035),c(-.022,.0445,.0045)
      ],true);
      const lentille=piece('lentille-rouge',16,[.095,.003,.008]);
      empiler(lentille,loin?[c(-.0208,.0428,0),c(-.009,.0428,0)]:[
        c(-.0208,.0418,.003),c(-.0196,.043,.004),c(-.009,.043,.004)
      ],false,-.0208);
      const boitier=piece('boitier',7.375,[.018,.019,.021]);
      if (loin) boitierLointain(boitier);
      else empiler(boitier,[c(-.0115,.048,.006),c(.012,.045,.006)],false);
      // Les LED internes sont représentées optiquement à travers une lentille
      // opaque dans la palette actuelle : trois zones affleurantes, sans stries.
      for (let i=0;i<3;i++) {
        const cy=.029+.021*i, led=piece('led-'+(i+1),16,[0,0,0]);
        if (loin) segmentLointain(led,cy);
        else empiler(led,[contour(-.02095,.0055,.0345,.0018,2,cy),contour(-.02083,.006,.035,.002,2,cy),contour(-.019,.0055,.0345,.0018,2,cy)],false,-.02095);
      }
      return reglerFreinage(pieces,o.freinage);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
