(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Trois témoins de 15 × 8 mm : x avant (face visible), y haut, z droite.
  const NOM = 'sector-flag', L = .015, H = .008, PAS = .0165;
  const PALETTE = {
    actif: [17, [.83, .285, .023]],
    passe: [17, [.135, .132, .128]],
    futur: [1.125, [.13, .117, .101]],
    repereActif: [7, [.15, .043, .005]],
    reperePasse: [7, [.39, .36, .31]],
    repereFutur: [1.125, [.49, .43, .32]]
  };
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v => v / Math.hypot(...a));

  // Même ordre de contour pour chaque anneau, dans le plan z/y.
  // Angles pondérés : la diagonale de triangulation ne crée pas de pli.
  function contour(x, cy, cz, l, h, r, loin, segments = 3) {
    if (loin) return [[x,cy-h/2,cz+l/2], [x,cy+h/2,cz+l/2],
      [x,cy+h/2,cz-l/2], [x,cy-h/2,cz-l/2]];
    const p = [];
    for (let k = 0; k < 4; k++) {
      const z = cz + (k < 2 ? 1 : -1)*(l/2-r);
      const y = cy + (k === 1 || k === 2 ? 1 : -1)*(h/2-r);
      for (let i = 0; i <= segments; i++) {
        const a = (k-1+i/segments)*Math.PI/2;
        p.push([x, y+r*Math.sin(a), z+r*Math.cos(a)]);
      }
    }
    return p;
  }

  function volume(piece, anneaux, ouvert) {
    const n = anneaux[0].length, p = anneaux.flat(), faces = [];
    for (let k = 0; k < anneaux.length-(ouvert ? 0 : 1); k++) {
      const suivant = (k+1)%anneaux.length;
      for (let i = 0; i < n; i++) {
        const j = (i+1)%n, a = k*n+i, b = k*n+j, c = suivant*n+j, d = suivant*n+i;
        faces.push([a,c,b], [a,d,c]);
      }
    }
    if (!ouvert) {
      const f = (anneaux.length-1)*n;
      if (n === 4) {
        for (let i = 1; i < n-1; i++) faces.push([0,i,i+1], [f,f+i+1,f+i]);
      } else {
        const centre = k => anneaux[k].reduce((a,v) => a.map((x,j)=>x+v[j]/n),[0,0,0]);
        const ar = p.push(centre(0))-1, av = p.push(centre(anneaux.length-1))-1;
        for (let i = 0; i < n; i++) faces.push([ar,i,(i+1)%n],[av,f+(i+1)%n,f+i]);
      }
    }
    const normales = p.map(() => [0,0,0]);
    for (const f of faces) {
      const normale = unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));
      for (let j = 0; j < 3; j++) {
        const u = sub(p[f[(j+1)%3]],p[f[j]]), v = sub(p[f[(j+2)%3]],p[f[j]]);
        const angle = Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for (let a = 0; a < 3; a++) normales[f[j]][a] += normale[a]*angle;
      }
    }
    const nrm = normales.map(unit);
    // Les plats sont rectifiés, la transition ne vit que sur le chanfrein.
    if (!ouvert && n > 4) {
      const f = (anneaux.length-1)*n;
      for (let i=0;i<n;i++) { nrm[i]=[-1,0,0]; nrm[f+i]=[1,0,0]; }
    }
    for (const f of faces) piece.tri.push(f.map(i => p[i]).concat(f.map(i => nrm[i])));
  }

  function boitier(piece, z, loin, ouvert) {
    const c = (x, retrait, r) => contour(x,H/2,z,L-2*retrait,H-2*retrait,r,loin);
    let profil;
    if (loin) profil = ouvert ? [[0,0,0],[.0012,0,0],[.0012,.00101,0],[0,.00101,0]] : [[0,0,0],[.0012,0,0]];
    else profil = ouvert ? [[0,.00012,.00068],[.00012,0,.0008],[.00102,0,.0008],
      [.0012,.00018,.00062],[.0012,.00083,.00035],[.00102,.00101,.00017],
      [0,.00101,.00017]] : [[0,.00012,.00088],[.00012,0,.001],
      [.00083,0,.001],[.00109,.000095,.000905],[.0012,.00032,.00068]];
    volume(piece, profil.map(v => c(...v)), ouvert);
  }

  // Repères abstraits : un, deux, trois petits bossages, jamais de texte.
  function repere(piece, z, y, ouvert) {
    if (ouvert) {
      volume(piece,[contour(.00119,y,z,.00115,.00036,0,true),
        contour(.00136,y,z,.00115,.00036,0,true)],false);
    } else {
      const c = (x,l,h,r) => contour(x,y,z,l,h,r,false,1);
      volume(piece,[c(.00119,.00109,.00054,.00012),c(.00128,.00115,.0006,.00015),
        c(.00136,.00103,.00048,.00009)],false);
    }
  }

  B.poste[NOM] = {
    placement: { recul: [0,0], pas: .05, souplesse: 0, rayon: .024, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      // 1..3 : secteur courant ; 0 : départ, 4 : tour achevé.
      const secteur = Number.isInteger(o.secteur) && o.secteur >= 0 && o.secteur <= 4 ? o.secteur : 1;
      const loin = o.niveau === 1, pieces = [];
      const piece = (nom, cle) => {
        const [mat, couleur] = PALETTE[cle];
        const p = {nom: 'poste-'+NOM+'-'+nom, tri: [], mat, couleur: couleur.slice(), groupe: NOM};
        pieces.push(p); return p;
      };
      for (let i = 1; i <= 3; i++) {
        const z = (i-2)*PAS, etat = i === secteur ? 'actif' : i < secteur ? 'passe' : 'futur';
        boitier(piece('s'+i+'-'+etat,etat), z, loin, etat === 'futur');
        if (!loin) {
          const p = piece('s'+i+'-reperes','repere'+etat[0].toUpperCase()+etat.slice(1));
          for (let j=0; j<i; j++) repere(p,z+(j-(i-1)/2)*.00162,etat === 'futur' ? .000505 : H*.5, etat === 'futur');
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
