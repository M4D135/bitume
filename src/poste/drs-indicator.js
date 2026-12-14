(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Bandeau de cockpit : face vers +x, gauche -z, hauteur y, en mètres.
  // La lumière est suggérée par le diffuseur et son reflet, en RGB linéaire.
  const LARGEUR = .080, HAUTEUR = .005, DUREE_MS = 80;
  const N = 'drs-indicator';
  const borner = (n, a, b) => Math.min(b, Math.max(a, n));
  const unit = (x, y, z) => {
    const h = Math.hypot(x, y, z);
    return [x / h, y / h, z / h];
  };

  // Contour dans le plan yz, orienté vers +x. Rayon nul au LOD distant.
  function contour(y0, y1, z0, z1, rayon, segments) {
    if (!segments) return [
      [y1, z1, Math.SQRT1_2, Math.SQRT1_2],
      [y0, z1, -Math.SQRT1_2, Math.SQRT1_2],
      [y0, z0, -Math.SQRT1_2, -Math.SQRT1_2],
      [y1, z0, Math.SQRT1_2, -Math.SQRT1_2]
    ];
    const centres = [[y1-rayon,z1-rayon],[y0+rayon,z1-rayon],
      [y0+rayon,z0+rayon],[y1-rayon,z0+rayon]];
    const p = [];
    for (let k = 0; k < 4; k++) for (let j = 0; j <= segments; j++) {
      const a = (k + j / segments) * Math.PI / 2;
      const ny = Math.cos(a), nz = Math.sin(a);
      p.push([centres[k][0]+rayon*ny, centres[k][1]+rayon*nz, ny, nz]);
    }
    return p;
  }

  // Prisme fermé à double chanfrein. Les normales du flanc sont
  // interpolées aux raccords; les grandes faces restent planes.
  function volume(pieces, nom, mat, couleur, x0, x1, y0, y1, z0, z1, r, segments, biseau) {
    const tri = [];
    const p = { nom: 'poste-' + N + '-' + nom, tri, mat, couleur, groupe: N };
    const demi = Math.min(y1-y0, z1-z0) / 2;
    const rayon = Math.min(r, demi * .45);
    const b = segments ? Math.min(biseau, rayon * .48, (x1-x0)*.24) : 0;
    const profils = b ? [[x0,b],[x0+b,0],[x1-b,0],[x1,b]] : [[x0,0],[x1,0]];
    const anneaux = profils.map(([x, retrait], i) => {
      const c = contour(y0+retrait, y1-retrait, z0+retrait, z1-retrait, rayon-retrait, segments);
      const pente = j => (profils[j+1][1]-profils[j][1])/(profils[j+1][0]-profils[j][0]);
      // À la jonction face/chanfrein, tangente de la face; au raccord
      // chanfrein/flanc, moyenne des deux normales adjacentes.
      const sx = i === 0 ? pente(0) : i === profils.length-1 ? pente(i-1) : (pente(i-1)+pente(i))/2;
      return c.map(([y,z,ny,nz]) => ({ v:[x,y,z], n:b && i===0 ? [-1,0,0] :
        b && i===profils.length-1 ? [1,0,0] : unit(sx,ny,nz) }));
    });
    const n = anneaux[0].length;
    const face = (a,b,c,na,nb,nc) => tri.push([a.v,b.v,c.v,na||a.n,nb||b.n,nc||c.n]);
    for (let k=0;k<anneaux.length-1;k++) for(let i=0;i<n;i++) {
      const j=(i+1)%n, a=anneaux[k], d=anneaux[k+1];
      face(a[i],a[j],d[j]); face(a[i],d[j],d[i]);
    }
    for (const k of [0,anneaux.length-1]) {
      const sens=k===0?-1:1, nn=[sens,0,0];
      const centre={v:[profils[k][0],(y0+y1)/2,(z0+z1)/2],n:nn};
      for(let i=0;i<n;i++) {
        const a=anneaux[k][i],d=anneaux[k][(i+1)%n];
        if(sens<0) face(centre,d,a,nn,nn,nn); else face(centre,a,d,nn,nn,nn);
      }
    }
    pieces.push(p);
  }

  function fraction(o) {
    const ouvert = o.ouvert === true;
    // Temps écoulé depuis le changement d'état, en ms (tempsMs) ou s (temps).
    // Sans horloge fournie, retourner directement l'état stabilisé.
    const ms = Number.isFinite(o.tempsMs) ? o.tempsMs : Number.isFinite(o.temps) ? o.temps*1000 : DUREE_MS;
    const t = borner(ms/DUREE_MS,0,1);
    return ouvert ? t : 1-t;
  }

  B.poste[N] = {
    placement: { recul:[0,0], pas:.085, souplesse:0, rayon:Math.hypot(.040,.005,.0027), raccord:0 },
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, s=loin?0:2, pieces=[];
      // Coque graphite, joint sombre et diffuseur ambré: chaque volume a sa matière.
      volume(pieces,'coque',17,[.031,.033,.036],0,.00165,0,HAUTEUR,-LARGEUR/2,LARGEUR/2,.00095,s,.00024);
      volume(pieces,'diffuseur-eteint',7.375,[.019,.021,.023],.00165,.00210,.00030,.00470,-.03970,.03970,.00073,s,.00010);
      const gauche=-.03945, largeur=.07890*fraction(o);
      // Une largeur inférieure au micron est visuellement nulle; évite les faces dégénérées.
      if (largeur >= .000001) {
        const droite=gauche+largeur;
        volume(pieces,'diffuseur-ambre',16,[1,.43,.042],.00210,.00248,.00048,.00452,gauche,droite,.00065,s,.00008);
        if (!loin && largeur>.0012) {
          volume(pieces,'reflet-ambre',17,[1,.76,.24],.00248,.00252,.00398,.00415,gauche+.00038,droite-.00038,.000065,1,.000009);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
