/* Portique de départ procédural, mètres, x avant / y haut / z droite.
 * Passage garanti : z = -7 à +7, y = 0 à 6. Les cinq optiques regardent -x.
 * La référence 02-circuit donne l'ambiance et les matières, pas un portique
 * mesurable. Niveau 0 : assemblages proches ; niveau 1 : silhouette distante.
 * Aucun état partagé entre les appels. Les couleurs ci-dessous sont linéaires.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const ACIER = [0.028, 0.035, 0.038];
  const RENFORT = [0.043, 0.049, 0.051];
  const ALU = [0.30, 0.32, 0.31];
  const NOIR = [0.012, 0.015, 0.017];
  const ROUGE = [0.25, 0.006, 0.003];
  const TAU = Math.PI * 2;
  const ajouter = (a, b) => a.map((v, i) => v + b[i]);
  const retirer = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, k) => a.map(v => v * k);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => fois(a, 1 / Math.hypot(...a));

  function triangle(p, a, b, c, na, nb = na, nc = na) {
    // L'orientation est choisie par rapport aux normales extérieures explicites.
    if (produit(croix(retirer(b, a), retirer(c, a)), ajouter(ajouter(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
  }
  function quad(p, a, b, c, d, na, nb = na, nc = na, nd = na) {
    triangle(p, a, b, c, na, nb, nc);
    triangle(p, a, c, d, na, nc, nd);
  }
  function boite(p, centre, taille) {
    const [x, y, z] = centre, [a, b, c] = taille.map(v => v / 2);
    const v = [[x-a,y-b,z-c],[x+a,y-b,z-c],[x+a,y+b,z-c],[x-a,y+b,z-c],
      [x-a,y-b,z+c],[x+a,y-b,z+c],[x+a,y+b,z+c],[x-a,y+b,z+c]];
    for (const [ids, n] of [
      [[0,1,2,3],[0,0,-1]], [[4,7,6,5],[0,0,1]],
      [[0,4,5,1],[0,-1,0]], [[3,2,6,7],[0,1,0]],
      [[0,3,7,4],[-1,0,0]], [[1,5,6,2],[1,0,0]]
    ]) quad(p, ...ids.map(i => v[i]), n);
  }
  function socleChanfreine(p, z) {
    const profil = (y,retrait) => {
      const a=0.69-retrait,b=0.55-retrait,c=0.035;
      return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
        .map(([x,dz]) => [x,y,z+dz]);
    };
    const rs=[profil(0,0),profil(0.265,0),profil(0.30,0.025)];
    for (let k=0;k<2;k++) for (let j=0;j<8;j++) {
      const i=(j+1)%8,a=rs[k][j],b=rs[k][i],c=rs[k+1][i],d=rs[k+1][j];
      let n=unitaire(croix(retirer(b,a),retirer(d,a)));
      if (produit(n,retirer(fois(ajouter(ajouter(a,b),ajouter(c,d)),0.25),[0,0.15,z]))<0) n=fois(n,-1);
      quad(p,a,b,c,d,n);
    }
    for (let j=1;j<7;j++) {
      triangle(p,rs[0][0],rs[0][j],rs[0][j+1],[0,-1,0]);
      triangle(p,rs[2][0],rs[2][j],rs[2][j+1],[0,1,0]);
    }
  }
  function repere(a, b) {
    const axe = unitaire(retirer(b, a));
    const u = unitaire(croix(axe, Math.abs(axe[1]) < 0.9 ? [0,1,0] : [0,0,1]));
    return [axe, u, croix(axe, u)];
  }
  function barre(p, a, b, largeur, epaisseur = largeur, chanfrein = false) {
    const [axe, u, v] = repere(a, b), w = largeur / 2, h = epaisseur / 2;
    const e = Math.min(w, h) * 0.22;
    const profil = chanfrein ? [[-w+e,-h],[w-e,-h],[w,-h+e],[w,h-e],
      [w-e,h],[-w+e,h],[-w,h-e],[-w,-h+e]] : [[-w,-h],[w,-h],[w,h],[-w,h]];
    const anneau = centre => profil.map(([s,t]) => ajouter(centre, ajouter(fois(u,s),fois(v,t))));
    const r0 = anneau(a), r1 = anneau(b), n = profil.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, d = retirer(r0[j], r0[i]);
      quad(p, r0[i], r0[j], r1[j], r1[i], unitaire(croix(d, axe)));
    }
    for (let i = 1; i < n - 1; i++) {
      triangle(p, r0[0], r0[i], r0[i+1], fois(axe,-1));
      triangle(p, r1[0], r1[i], r1[i+1], axe);
    }
  }
  function tube(p, chemin, rayon, segments) {
    const anneaux = [], normales = [];
    let precedentU;
    for (let k = 0; k < chemin.length; k++) {
      const [axe, initialU] = repere(chemin[Math.max(0,k-1)], chemin[Math.min(chemin.length-1,k+1)]);
      // Transport continu : changer d'axe auxiliaire au milieu d'une courbe
      // retournerait les anneaux et les normales des cordons d'alimentation.
      const projection = precedentU && retirer(precedentU,fois(axe,produit(precedentU,axe)));
      const u = projection && Math.hypot(...projection) > 1e-8 ? unitaire(projection) : initialU;
      const v = croix(axe,u);
      precedentU = u;
      const ns = [], ps = [];
      for (let j = 0; j < segments; j++) {
        const t = TAU * j / segments;
        const n = ajouter(fois(u,Math.cos(t)),fois(v,Math.sin(t)));
        ns.push(n); ps.push(ajouter(chemin[k],fois(n,rayon)));
      }
      anneaux.push(ps); normales.push(ns);
      if (k === 0 || k === chemin.length - 1) {
        for (let j = 1; j < segments - 1; j++) triangle(p, ps[0],ps[j],ps[j+1],fois(axe,k===0?-1:1));
      }
    }
    for (let k = 0; k < chemin.length - 1; k++) {
      for (let j = 0; j < segments; j++) {
        const i = (j+1) % segments;
        quad(p,anneaux[k][j],anneaux[k][i],anneaux[k+1][i],anneaux[k+1][j],
          normales[k][j],normales[k][i],normales[k+1][i],normales[k+1][j]);
      }
    }
  }
  function anneauX(p, x, y, z, interieur, exterieur, n) {
    const point = (r,t) => [x,y+r*Math.cos(t),z+r*Math.sin(t)];
    for (let j = 0; j < n; j++) {
      const a = TAU*j/n, b = TAU*(j+1)/n;
      quad(p,point(interieur,a),point(exterieur,a),point(exterieur,b),point(interieur,b),[-1,0,0]);
    }
  }
  function corpsFeu(p, y, z, n, detail) {
    const profil = detail ? [[-0.815,0.315,-0.12],[-0.48,0.315,0],[-0.39,0.275,0.45]] :
      [[-0.815,0.315,0],[-0.39,0.275,0.1]];
    const rs = profil.map(([x,r,nx]) => Array.from({length:n}, (_,j) => {
      const t = TAU*j/n;
      return {p:[x,y+r*Math.cos(t),z+r*Math.sin(t)],n:unitaire([nx,Math.cos(t),Math.sin(t)])};
    }));
    for (let k = 0; k < rs.length-1; k++) for (let j = 0; j < n; j++) {
      const i = (j+1)%n, a=rs[k][j],b=rs[k][i],c=rs[k+1][i],d=rs[k+1][j];
      quad(p,a.p,b.p,c.p,d.p,a.n,b.n,c.n,d.n);
    }
    const arriere = rs[rs.length-1];
    for (let j = 1; j < n-1; j++) triangle(p,arriere[0].p,arriere[j].p,arriere[j+1].p,[1,0,0]);
    anneauX(p,-0.815,y,z,0.263,0.315,n);
  }
  function lentille(p, y, z, n, detail) {
    const rayon = 0.263, courbure = 1.18;
    // Le bord de l'optique rejoint exactement la bague du boîtier.
    const centreX = -0.815 - courbure + Math.sqrt(courbure*courbure-rayon*rayon);
    const forme = r => centreX + courbure - Math.sqrt(courbure*courbure-r*r);
    const rayons = detail ? [rayon*0.52,rayon] : [rayon];
    let precedent;
    for (const r of rayons) {
      const cercle = Array.from({length:n},(_,j) => {
        const t = TAU*j/n, dy = r*Math.cos(t), dz=r*Math.sin(t);
        return {p:[forme(r),y+dy,z+dz],n:unitaire([-Math.sqrt(courbure*courbure-r*r),dy,dz])};
      });
      for (let j = 0; j < n; j++) {
        const i = (j+1)%n;
        if (precedent) quad(p,precedent[j].p,precedent[i].p,cercle[i].p,cercle[j].p,
          precedent[j].n,precedent[i].n,cercle[i].n,cercle[j].n);
        else triangle(p,[centreX,y,z],cercle[j].p,cercle[i].p,[-1,0,0],cercle[j].n,cercle[i].n);
      }
      precedent = cercle;
    }
  }
  function casquette(p, y, z, n) {
    const a0 = -1.92, a1 = 1.92, interieur = 0.347, exterieur = 0.363;
    // L'arrière se referme sur le boîtier : pas de visière flottante.
    const point = (a,r,avant) => {
      const rr = r - (avant ? 0 : 0.040);
      return [avant ? -0.92-0.32*Math.max(0,Math.cos(a)) : -0.775,
        y+rr*Math.cos(a),z+rr*Math.sin(a)];
    };
    const normal = (a,s,avant,r) => {
      const co=Math.cos(a),si=Math.sin(a),pente=0.040/(0.145+0.32*Math.max(0,co));
      const torsion=avant && co>0 ? 0.32*si*pente/r : 0;
      return unitaire([s*pente,s*(co+torsion*si),s*(si-torsion*co)]);
    };
    for (let j = 0; j < n; j++) {
      const a=a0+(a1-a0)*j/n,b=a0+(a1-a0)*(j+1)/n;
      quad(p,point(a,exterieur,false),point(b,exterieur,false),point(b,exterieur,true),point(a,exterieur,true),
        normal(a,1,false,exterieur),normal(b,1,false,exterieur),normal(b,1,true,exterieur),normal(a,1,true,exterieur));
      quad(p,point(a,interieur,true),point(b,interieur,true),point(b,interieur,false),point(a,interieur,false),
        normal(a,-1,true,interieur),normal(b,-1,true,interieur),normal(b,-1,false,interieur),normal(a,-1,false,interieur));
      quad(p,point(a,interieur,true),point(a,exterieur,true),point(b,exterieur,true),point(b,interieur,true),[-1,0,0]);
      quad(p,point(a,exterieur,false),point(a,interieur,false),point(b,interieur,false),point(b,exterieur,false),[1,0,0]);
    }
    for (const [a,s] of [[a0,-1],[a1,1]]) quad(p,point(a,interieur,false),point(a,exterieur,false),
      point(a,exterieur,true),point(a,interieur,true),[0,-s*Math.sin(a),s*Math.cos(a)]);
  }

  function creer(options) {
    const simple = !!(options && options.niveau >= 1), pieces = [];
    const piece = (nom, mat, couleur) => {
      const p = {nom:'poste-portique-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'portique'};
      pieces.push(p); return p;
    };
    const acier = piece('poutre-longerons',17,ACIER);
    const treillis = piece('poutre-treillis',17,RENFORT);
    const fixations = simple ? null : piece('assemblages-boulons',1.125,ALU);
    const plaques = simple ? null : piece('assemblages-goussets',17,[0.037,0.041,0.043]);
    const main = (p,a,b,w,h=w) => barre(p,a,b,w,h,!simple && w >= 0.075);

    // Deux appuis entièrement en dehors de la chaussée de quatorze mètres.
    for (const [cote, z] of [['gauche',-7.65],['droite',7.65]]) {
      const socle = piece('pylone-'+cote+'-socle',23,[0.24,0.226,0.195]);
      const pied = piece('pylone-'+cote+'-platine',17,RENFORT);
      const pylone = piece('pylone-'+cote,17,ACIER);
      if (simple) boite(socle,[0,0.15,z],[1.38,0.30,1.10]);
      else socleChanfreine(socle,z);
      boite(pied,[0,0.33,z],[1.04,0.06,0.88]);
      if (simple) {
        boite(pylone,[0,4.29,z],[0.84,7.86,0.68]);
      } else {
        for (const x of [-0.36,0.36]) for (const dz of [-0.28,0.28]) {
          main(pylone,[x,0.36,z+dz],[x,8.22,z+dz],0.12);
          const bx=Math.sign(x)*0.46,bz=z+Math.sign(dz)*0.34;
          tube(fixations,[[bx,0.36,bz],[bx,0.404,bz]],0.035,6);
        }
        const etages = [0.48,2.1,3.8,5.5,7.13,8.16];
        for (let j = 0; j < etages.length; j++) {
          const y = etages[j];
          for (const x of [-0.36,0.36]) main(pylone,[x,y,z-0.28],[x,y,z+0.28],0.062);
          for (const dz of [-0.28,0.28]) main(pylone,[-0.36,y,z+dz],[0.36,y,z+dz],0.062);
          if (j === etages.length-1) continue;
          const a = j%2 ? 0.28 : -0.28;
          for (const x of [-0.36,0.36]) main(pylone,[x,y,z+a],[x,etages[j+1],z-a],0.055);
          for (const dz of [-0.28,0.28]) main(pylone,[-0.36,y,z+dz],[0.36,etages[j+1],z+dz],0.048);
        }
      }
    }

    const trav = simple ? 6 : 10;
    for (const x of [-0.42,0.42]) for (const y of [7.13,8.16]) main(acier,[x,y,-7.65],[x,y,7.65],0.14);
    for (let j = 0; j <= trav; j++) {
      const z = -7.65+15.3*j/trav;
      if (!simple || j === 0 || j === trav) {
        for (const x of [-0.42,0.42]) main(treillis,[x,7.13,z],[x,8.16,z],0.065);
      }
      if (!simple || j%3 === 0) main(treillis,[-0.42,8.16,z],[0.42,8.16,z],0.065);
      if (!simple) main(treillis,[-0.42,7.13,z],[0.42,7.13,z],0.065);
      if (j < trav) {
        const z2 = -7.65+15.3*(j+1)/trav, a=j%2 ? 8.16 : 7.13, b=j%2 ? 7.13 : 8.16;
        for (const x of [-0.42,0.42]) main(treillis,[x,a,z],[x,b,z2],0.056);
      }
      if (!simple) {
        for (const y of [7.13,8.16]) {
          boite(plaques,[-0.503,y,z],[0.022,0.18,0.17]);
          for (const dz of [-0.047,0.047]) tube(fixations,[[-0.525,y,z+dz],[-0.515,y,z+dz]],0.019,6);
        }
      }
    }

    const platelage = piece('passerelle-platelage',1.125,[0.16,0.18,0.18]);
    const garde = piece('passerelle-garde-corps',17,RENFORT);
    boite(platelage,[0.92,7.06,0],[0.90,0.12,15.4]);
    const rail = (a,b,r=0.026) => simple ? barre(garde,a,b,r*2) : tube(garde,[a,b],r,8);
    for (const y of [7.72,8.22]) rail([1.345,y,-7.65],[1.345,y,7.65]);
    for (let j=0;j<=(simple?3:10);j++) {
      const z=-7.65+15.3*j/(simple?3:10);
      rail([1.345,7.10,z],[1.345,8.22,z]);
      if (!simple) main(treillis,[0.42,6.87,z],[1.345,7.06,z],0.048);
    }
    for (const z of [-7.65,7.65]) rail([0.42,8.22,z],[1.345,8.22,z]);
    if (!simple) {
      const lattes = piece('passerelle-lattes-antiderapantes',1.125,[0.22,0.235,0.228]);
      for (let j=0;j<96;j++) boite(lattes,[0.92,7.128,-7.6+j*15.2/95],[0.84,0.016,0.025]);
      for (const x of [0.49,1.34]) boite(garde,[x,7.22,0],[0.024,0.18,15.3]);
    }

    // Rangée de cinq optiques, chacune indépendante pour l'intégration future.
    const suspensions = piece('feux-suspensions',17,ACIER);
    const cables = piece('cables-alimentation',7.25,[0.008,0.010,0.011]);
    const chemin = [], divisions=simple?4:20;
    for (let j=0;j<=divisions;j++) {
      const t=j/divisions;
      chemin.push([-0.25,7.48-0.17*Math.sin(Math.PI*t),-7.65+15.3*t]);
    }
    tube(cables,chemin,0.024,simple?3:6);
    // Arrivée sur le pylône gauche, hors de la piste ; le faisceau reste continu
    // depuis le coffret jusqu'aux cinq prises des optiques.
    const coffret=piece('alimentation-coffret',7.375,[0.037,0.046,0.048]);
    boite(coffret,[0.50,0.95,-7.65],[0.16,0.48,0.36]);
    tube(cables,[[0.50,1.19,-7.65],[0.50,7.31,-7.65],[0.33,7.48,-7.65],[-0.25,7.48,-7.65]],0.024,simple?3:6);
    if (!simple) {
      boite(plaques,[0.588,0.95,-7.65],[0.016,0.414,0.302]);
      for (const y of [2.1,5.5]) boite(plaques,[0.485,y,-7.65],[0.060,0.036,0.15]);
    }
    for (let i=0;i<5;i++) {
      const z=(i-2)*0.96, y=6.43, n=simple?8:24;
      const corps=piece('feu-'+(i+1)+'-corps',7.375,NOIR);
      const verre=piece('feu-'+(i+1)+'-lentille',16,ROUGE);
      const visiere=piece('feu-'+(i+1)+'-casquette',17,[0.019,0.022,0.024]);
      corpsFeu(corps,y,z,n,!simple);
      lentille(verre,y,z,n,!simple);
      casquette(visiere,y,z,simple?3:14);
      boite(suspensions,[-0.43,6.86,z],[0.12,0.53,0.08]);
      if (simple) tube(cables,[[-0.25,7.32,z],[-0.39,6.55,z]],0.018,3);
      else {
        const fil=[[-0.25,7.32,z],[-0.11,7.12,z+0.05],[-0.06,6.83,z+0.06],[-0.18,6.59,z+0.04],[-0.39,6.55,z]];
        tube(cables,fil,0.018,6);
        for (const s of [-1,1]) tube(fixations,[[-0.55,y,z+s*0.31],[-0.55,y,z+s*0.34]],0.028,6);
        const leds=piece('feu-'+(i+1)+'-diodes',16,[0.55,0.018,0.006]);
        const centres=[[0,0]];
        for (const [r,k] of [[0.08,6],[0.165,12]]) for(let j=0;j<k;j++) centres.push([r*Math.cos(TAU*j/k),r*Math.sin(TAU*j/k)]);
        for (const [dy,dz] of centres) {
          const x=-0.817+Math.sqrt(1.18*1.18-0.263*0.263)-Math.sqrt(1.18*1.18-dy*dy-dz*dz);
          for (let j=0;j<6;j++) {
            const a=TAU*j/6,b=TAU*(j+1)/6;
            triangle(leds,[x,y+dy,z+dz],[x,y+dy+0.013*Math.cos(a),z+dz+0.013*Math.sin(a)],
              [x,y+dy+0.013*Math.cos(b),z+dz+0.013*Math.sin(b)],[-1,0,0]);
          }
        }
      }
    }
    return pieces;
  }
  B.poste['portique'] = {creer};
})(globalThis.BITUME = globalThis.BITUME || {});
