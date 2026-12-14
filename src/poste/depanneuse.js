/* Dépanneuse de circuit originale, années 1980. Dimensions en mètres.
 * x : avant ; y : haut ; z : droite ; sol y = 0. Longueur hors tout : 6,50 m.
 * creer({niveau: 0}) : détail proche ; creer({niveau: 1}) : silhouette lointaine.
 * Référence d'ambiance regardée : references/02-circuit.png (aucun camion visible).
 * Les vitrages sont des surfaces opaques laquées, dans la palette autorisée.
 * Géométrie autonome : aucun enregistrement auprès du moteur à son chargement.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI, TAU = 2 * PI;
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const teinte = hex => [16, 8, 0].map(s => {
    const c = ((hex >> s) & 255) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  const C = {
    ivoire: teinte(0xD5C9AE), rouge: teinte(0xA7442B), grue: teinte(0xB34E28),
    chassis: teinte(0x30373A), acier: teinte(0x747E82), alu: teinte(0xA4ADAF),
    poli: teinte(0xBBC2C1), gomme: teinte(0x242526), noir: teinte(0x191E20),
    vitre: teinte(0x34494E), deflecteur: teinte(0x405257), ambre: teinte(0xD87E12), lampe: teinte(0xD0D6CA),
    feu: teinte(0x8D2219), jaune: teinte(0xC5A345), ombre: teinte(0x3B4142)
  };

  B.poste['depanneuse'] = {
    creer(options) {
      const loin = !!(options && options.niveau >= 1);
      const pieces = [], registre = Object.create(null);
      function piece(nom, mat, couleur) {
        if (!registre[nom]) {
          registre[nom] = { nom: 'poste-depanneuse-' + nom, tri: [], mat,
            couleur: couleur.slice(), groupe: 'depanneuse' };
          pieces.push(registre[nom]);
        }
        return registre[nom];
      }
      function triangle(p, a, b, c, na, nb = na, nc = na) {
        const n = cross(sub(b, a), sub(c, a));
        if (dot(n, add(add(na, nb), nc)) < 0) {
          [b, c] = [c, b]; [nb, nc] = [nc, nb];
        }
        p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
      }
      function quad(p, a, b, c, d, n, nb = n, nc = n, nd = n) {
        triangle(p, a, b, c, n, nb, nc); triangle(p, a, c, d, n, nc, nd);
      }
      function polygone(p, points, n) {
        for (let i = 1; i < points.length - 1; i++) triangle(p, points[0], points[i], points[i+1], n);
      }
      // Prisme convexe : faces planes, chanfreins aux extrémités, normales de raccord lissées.
      function prisme(p, xy, z0, z1, chanfrein = 0) {
        const count = xy.length;
        const normales = xy.map((a, i) => {
          const b = xy[(i+1)%count]; return unit([b[1]-a[1], a[0]-b[0], 0]);
        });
        const inset = xy.map((a, i) => {
          const n0 = normales[(i+count-1)%count], n1 = normales[i];
          const k = chanfrein / (1 + dot(n0, n1));
          return [a[0]-(n0[0]+n1[0])*k, a[1]-(n0[1]+n1[1])*k];
        });
        const rings = chanfrein > 0 ? [[inset,z0],[xy,z0+chanfrein],[xy,z1-chanfrein],[inset,z1]] : [[xy,z0],[xy,z1]];
        for (let k = 0; k < rings.length-1; k++) {
          const [a, za] = rings[k], [b, zb] = rings[k+1];
          for (let i = 0; i < count; i++) {
            const j = (i+1)%count, n = normales[i];
            let na = n, nb = n;
            if (chanfrein && k === 0) na = unit(add(n, [0,0,-1]));
            if (chanfrein && k === 2) nb = unit(add(n, [0,0,1]));
            quad(p, [...a[i],za], [...a[j],za], [...b[j],zb], [...b[i],zb], na, na, nb, nb);
          }
        }
        polygone(p, rings[0][0].map(a => [...a,z0]), [0,0,-1]);
        polygone(p, rings[rings.length-1][0].map(a => [...a,z1]), [0,0,1]);
      }
      function boite(p, centre, taille, biseau = 0) {
        const [x,y,z] = centre, [lx,ly,lz] = taille.map(v => v*.5);
        const r = loin ? 0 : Math.min(biseau, lx*.35, ly*.35, lz*.35);
        const xy = r ? [[x-lx+r,y-ly],[x+lx-r,y-ly],[x+lx,y-ly+r],[x+lx,y+ly-r],
          [x+lx-r,y+ly],[x-lx+r,y+ly],[x-lx,y+ly-r],[x-lx,y-ly+r]] :
          [[x-lx,y-ly],[x+lx,y-ly],[x+lx,y+ly],[x-lx,y+ly]];
        prisme(p, xy, z-lz, z+lz, r);
      }
      function cylindre(p, a, b, r0, r1 = r0, nombre = loin ? 6 : 12) {
        const axe = unit(sub(b,a)), h = Math.hypot(...sub(b,a));
        const u = unit(cross(axe, Math.abs(axe[1]) < .9 ? [0,1,0] : [1,0,0]));
        const v = cross(axe,u), normal = t => unit(add(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),mul(axe,(r0-r1)/h)));
        const point = (c,r,t) => add(c,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t))));
        for (let i=0;i<nombre;i++) {
          const t=i*TAU/nombre, t1=(i+1)*TAU/nombre;
          const a0=point(a,r0,t), a1=point(a,r0,t1), b0=point(b,r1,t), b1=point(b,r1,t1);
          quad(p,a0,a1,b1,b0,normal(t),normal(t1),normal(t1),normal(t));
          triangle(p,a,a1,a0,mul(axe,-1)); triangle(p,b,b0,b1,axe);
        }
      }
      // Calotte de phare fermée : même budget qu'un cylindre, reflets continus.
      function lentille(p, x, y, z, rayon, fleche, segments) {
        const sphere=(rayon*rayon+fleche*fleche)/(2*fleche), cx=x+fleche-sphere;
        const point=(r,a)=>[cx+Math.sqrt(sphere*sphere-r*r),y+r*Math.cos(a),z+r*Math.sin(a)];
        const normal=q=>unit(sub(q,[cx,y,z]));
        const sommet=[x+fleche,y,z], fond=[x,y,z];
        for(let i=0;i<segments;i++) {
          const a=i*TAU/segments,b=(i+1)*TAU/segments;
          const aa=point(rayon,a),bb=point(rayon,b),cc=point(rayon*.62,b),dd=point(rayon*.62,a);
          quad(p,aa,bb,cc,dd,normal(aa),normal(bb),normal(cc),normal(dd));
          triangle(p,sommet,dd,cc,[1,0,0],normal(dd),normal(cc));
          triangle(p,fond,bb,aa,[-1,0,0]);
        }
      }
      function poutre(p, a, b, largeur, epaisseur, biseau = 0) {
        const axe=unit(sub(b,a)), u=unit(cross(axe,[0,0,1])), v=cross(axe,u);
        if(!loin && biseau) {
          const temporaire={tri:[]}, centre=mul(add(a,b),.5);
          boite(temporaire,[0,0,0],[Math.hypot(...sub(b,a)),epaisseur,largeur],biseau);
          const orienter=q=>add(add(mul(axe,q[0]),mul(u,q[1])),mul(v,q[2]));
          for(const t of temporaire.tri) p.tri.push(t.map((q,i)=>i<3?add(centre,orienter(q)):orienter(q)));
          return;
        }
        const coins = c => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(c,add(mul(u,i*epaisseur/2),mul(v,j*largeur/2))));
        const aa=coins(a), bb=coins(b);
        polygone(p,aa,mul(axe,-1)); polygone(p,bb,axe);
        for(let i=0;i<4;i++) {
          const j=(i+1)%4, n=unit(add(sub(aa[i],a),sub(aa[j],a)));
          quad(p,aa[i],aa[j],bb[j],bb[i],n);
        }
      }
      // Surface de révolution fermée autour de z ; profil (z relatif, rayon).
      function tour(p, x, y, z, profil, segments, lisse = true) {
        const m=profil.length;
        const normal = (j,t) => {
          const a=profil[(j+m-1)%m], b=profil[(j+1)%m];
          const n=unit([b[0]-a[0],0,a[1]-b[1]]);
          return [n[0]*Math.cos(t),n[0]*Math.sin(t),n[2]];
        };
        const point=(j,t)=>[x+profil[j][1]*Math.cos(t),y+profil[j][1]*Math.sin(t),z+profil[j][0]];
        for(let j=0;j<m;j++) for(let i=0;i<segments;i++) {
          const k=(j+1)%m, t=i*TAU/segments, u=(i+1)*TAU/segments;
          const a=point(j,t),b=point(j,u),c=point(k,u),d=point(k,t);
          if(lisse) quad(p,a,b,c,d,normal(j,t),normal(j,u),normal(k,u),normal(k,t));
          else {
            const ds=profil[k][0]-profil[j][0], dr=profil[k][1]-profil[j][1];
            const n0=unit([ds*Math.cos(t),ds*Math.sin(t),-dr]), n1=unit([ds*Math.cos(u),ds*Math.sin(u),-dr]);
            quad(p,a,b,c,d,n0,n1,n1,n0);
          }
        }
      }

      const rouge=piece('cabine-tole',17,C.rouge), ivoire=piece('cabine-haute',16,C.ivoire);
      const noir=piece('joints-plastique',7.375,C.noir), vitre=piece('cabine-vitrages',16,C.vitre);
      const deflecteur=piece('cabine-deflecteurs',16,C.deflecteur);
      const metal=piece('chassis-acier',17,C.chassis), alu=piece('accastillage-aluminium',1.125,C.alu);
      const poli=piece('accastillage-poli',1.25,C.poli);
      const gomme=piece('pneus',7.25,C.gomme), jantes=piece('jantes',1.125,C.acier);
      const plateau=piece('plateau-structure',1.125,C.acier), grue=piece('grue-peinture',17,C.grue);
      const hydraulique=piece('grue-verins',17,C.chassis);

      // Châssis échelle et traverses ; la cabine est bien au-dessus de l'essieu avant.
      for(const s of [-1,1]) boite(metal,[-.06,.62,s*.55],[6.22,.19,.12]);
      for(const x of (loin ? [] : [-2.7,-1.62,-.3,.7,2.02])) boite(metal,[x,.66,0],[.12,.15,1.3]);
      if(!loin) for(const x of [-1.62,2.02]) cylindre(metal,[x,.49,-1.04],[x,.49,1.04],.085,.085,loin?6:12);
      if(!loin) boite(metal,[2.16,.65,0],[.86,.42,.78],.06);
      if(!loin) {
        cylindre(metal,[-1.62,.49,0],[1.9,.49,0],.055,.055,10);
        for(const x of [-1.62,2.02]) for(const s of [-1,1]) {
          for(let k=0;k<3;k++) boite(metal,[x,.51+k*.034,s*.56],[.88-k*.12,.028,.075]);
        }
      }

      // Cabine tôlée, bords roulés et pare-brise incliné : pas de capot saillant.
      prisme(rouge,[[1.02,1.07],[3.10,1.07],[3.145,1.38],[3.13,1.73],[1.02,1.73]],-1.06,1.06,loin?0:.035);
      prisme(ivoire,[[1.02,1.73],[3.13,1.73],[2.93,2.4],[2.84,2.48],[1.10,2.48],[1.02,2.38]],-1.06,1.06,loin?0:.035);
      boite(ivoire,[1.99,2.49,0],[1.96,.09,2.19],.04);
      // Jupes avant/arrière des arches, sans traverser les pneus.
      for(const s of [-1,1]) {
        prisme(rouge,[[2.62,.53],[3.12,.53],[3.15,.78],[3.1,1.1],[2.62,1.1]],s>0?.89:-1.06,s>0?1.06:-.89);
        boite(rouge,[1.23,.86,s*.98],[.42,.48,.16],.022);
        const n=loin?5:20, r0=.535,r1=.605;
        for(let i=0;i<n;i++) {
          const a=i*PI/n,b=(i+1)*PI/n, z=s*1.075;
          const point=(t,r,zz)=>[2.02+r*Math.cos(t),.49+r*Math.sin(t),zz];
          quad(rouge,point(a,r1,z),point(b,r1,z),[2.02+r1*Math.cos(b),1.105,z],
            [2.02+r1*Math.cos(a),1.105,z],[0,0,s]);
          quad(rouge,point(a,r0,z),point(b,r0,z),point(b,r1,z),point(a,r1,z),[0,0,s]);
          quad(noir,point(a,r0,z),point(b,r0,z),point(b,r0,z-s*.11),point(a,r0,z-s*.11),
            [-Math.cos(a),-Math.sin(a),0],[-Math.cos(b),-Math.sin(b),0],[-Math.cos(b),-Math.sin(b),0],[-Math.cos(a),-Math.sin(a),0]);
        }
        boite(alu,[1.21,.57,s*1.03],[.45,.055,.27]);
      }
      boite(rouge,[3.105,.925,0],[.09,.31,1.90]);
      boite(noir,[3.13,.65,0],[.24,.22,2.23],.04); // x max 3,25
      boite(alu,[3.198,.75,0],[.07,.06,2.08]);

      // Vitrages latéraux, joints et petit déflecteur de porte.
      for(const s of [-1,1]) {
        const cadre=[[1.15,1.80],[2.99,1.80],[2.81,2.38],[1.15,2.38]];
        const glace=[[1.20,1.85],[2.52,1.85],[2.52,2.33],[1.20,2.33]];
        polygone(noir,cadre.map(a=>[...a,s*1.061]),[0,0,s]);
        polygone(vitre,glace.map(a=>[...a,s*1.066]),[0,0,s]);
        polygone(deflecteur,[[2.56,1.85],[2.91,1.85],[2.77,2.33],[2.56,2.33]].map(a=>[...a,s*1.066]),[0,0,s]);
        if(!loin) {
          boite(noir,[2.54,2.08,s*1.071],[.025,.48,.018]);
          for(const y of [1.27,1.60]) boite(rouge,[2.96,y,s*1.071],[.054,.10,.026]);
          boite(rouge,[2.05,1.49,s*1.066],[1.50,.048,.014]);
          boite(noir,[1.39,1.64,s*1.066],[.25,.072,.018],.013);
          boite(alu,[1.39,1.65,s*1.081],[.19,.027,.02]);
          for(const x of [1.12,2.98]) boite(noir,[x,1.38,s*1.061],[.009,.47,.008]);
          boite(noir,[2.05,1.12,s*1.065],[1.70,.012,.014]);
          boite(ivoire,[2.03,1.735,s*1.073],[1.88,.045,.02]);
        }
      }
      const faceX = y => 3.13-(y-1.73)*(.2/.67);
      const devant = (y,z,d=0)=>[faceX(y)+d,y,z];
      quad(noir,devant(1.81,-.97,.008),devant(1.81,.97,.008),devant(2.36,.97,.008),devant(2.36,-.97,.008),unit([1,.2/.67,0]));
      quad(vitre,devant(1.85,-.915,.012),devant(1.85,.915,.012),devant(2.32,.915,.012),devant(2.32,-.915,.012),unit([1,.2/.67,0]));
      if(!loin) {
        poutre(noir,devant(1.83,0,.026),devant(2.34,0,.026),.025,.014);
        for(const s of [-1,1]) {
          cylindre(noir,devant(1.81,s*.66,.028),devant(2.04,s*.39,.028),.009,.009,6);
          cylindre(noir,devant(1.99,s*.23,.03),devant(2.12,s*.63,.03),.012,.012,6);
        }
        boite(noir,[1.013,2.06,0],[.016,.45,1.14],.025);
        boite(vitre,[1.001,2.06,0],[.012,.37,1.04]);
      }

      const calandre=piece('cabine-calandre',7.375,C.noir);
      boite(calandre,[3.15,1.31,0],[.04,.47,1.06],.025);
      if(!loin) for(let i=0;i<7;i++) boite(alu,[3.174,1.13+i*.057,0],[.018,.013,.95]);
      const phares=piece('cabine-phares',16,C.lampe), clignotants=piece('signalisation-ambre',16,C.ambre);
      for(const s of [-1,1]) {
        cylindre(noir,[3.14,1.22,s*.80],[3.195,1.22,s*.80],.153,.153,loin?8:20);
        if(!loin) cylindre(poli,[3.196,1.22,s*.80],[3.208,1.22,s*.80],.129,.129,loin?8:20);
        lentille(phares,3.209,1.22,s*.80,.113,.020,loin?8:20);
        boite(clignotants,[3.155,1.52,s*.84],[.045,.085,.20],.015);
      }

      const retro=piece('retroviseurs-coques',7.375,C.noir), reflet=piece('retroviseurs-glaces',1.25,C.poli);
      for(const s of [-1,1]) {
        cylindre(retro,[2.73,1.82,s*1.05],[2.78,1.91,s*1.37],.017,.017,loin?4:8);
        if(!loin) cylindre(retro,[2.76,2.26,s*1.05],[2.78,2.15,s*1.37],.014,.014,8);
        boite(retro,[2.80,2.07,s*1.37],[.10,.35,.19],.036);
        boite(reflet,[2.744,2.07,s*1.37],[.012,.286,.143],.021);
      }

      // Quatre roues visibles ; jumelage arrière détaillé seulement au niveau proche.
      const profil = loin ? [[-.10,.28],[-.145,.49],[.145,.49],[.10,.28]] :
        [[-.11,.28],[-.15,.39],[-.13,.46],[-.085,.49],[-.035,.49],[-.026,.482],
          [.026,.482],[.035,.49],[.085,.49],[.13,.46],[.15,.39],[.11,.28]];
      for(const x of [2.02,-1.62]) for(const s of [-1,1]) {
        const z=s*(x>0?.99:1.10);
        tour(gomme,x,.49,z,profil,loin?8:24,true);
        if(!loin) {
          const sillons=piece('pneus-rainures',7.25,C.noir), pas=TAU/24;
          // Traits géométriques posés sur les facettes du roulement, sans dépasser le rayon.
          for(let k=0;k<24;k++) for(const cote of [-1,1]) {
            const milieu=(k+.5)*pas, normal=[Math.cos(milieu),Math.sin(milieu),0];
            const surface=(fraction,zz)=>{
              const a=(k+fraction)*pas, r=.49*Math.cos(pas/2)/Math.cos(a-milieu);
              return add([x+r*Math.cos(a),.49+r*Math.sin(a),z+zz],mul(normal,.00002));
            };
            quad(sillons,surface(.22,cote*.040),surface(.35,cote*.040),
              surface(.57,cote*.083),surface(.44,cote*.083),normal);
          }
        }
        if(!loin && x<0) tour(gomme,x,.49,s*.78,profil,24,true);
        const ext=z+s*.145;
        if(loin) cylindre(jantes,[x,.49,ext-s*.05],[x,.49,ext+s*.012],.28,.28,8);
        else {
          const jp=[[-.05,.14],[-.055,.255],[-.015,.285],[.016,.285],[.02,.244],[.003,.14]];
          const jprofil=s>0?jp:jp.map(([zz,r])=>[-zz,r]).reverse();
          tour(jantes,x,.49,ext,jprofil,20,false);
          cylindre(metal,[x,.49,ext-s*.04],[x,.49,ext+s*.024],.14,.12,16);
          cylindre(alu,[x,.49,ext+s*.025],[x,.49,ext+s*.045],.096,.096,16);
          for(let k=0;k<6;k++) {
            const a=k*TAU/6, xx=x+.18*Math.cos(a), yy=.49+.18*Math.sin(a);
            cylindre(poli,[xx,yy,ext+s*.008],[xx,yy,ext+s*.035],.023,.023,6);
          }
        }
      }

      // Plateau porteur et extrémité abaissée pour les rampes.
      prisme(plateau,[[-3.25,1.03],[.92,1.03],[.92,1.24],[-2.65,1.24],[-3.25,1.165]],-1.17,1.17,loin?0:.015);
      const rails=piece('plateau-bordures',17,C.chassis);
      for(const s of [-1,1]) {
        boite(rails,[-.855,1.26,s*1.15],[3.59,.09,.07],.013);
        prisme(rails,[[-3.18,1.14875],[-2.65,1.215],[-2.65,1.305],[-3.18,1.23875]],s*1.15-.035,s*1.15+.035);
        boite(metal,[-1.64,1.10,s*1.20],[1.30,.10,.25],.025);
        boite(noir,[-2.29,.49,s*1.10],[.055,.61,.41]);
        boite(alu,[-.34,.66,s*.96],[1.12,.48,.30],.033);
        if(!loin) {
          boite(noir,[-.34,.69,s*1.114],[1.02,.35,.008]);
          boite(plateau,[-.34,.69,s*1.124],[.99,.32,.014],.014);
          boite(poli,[-.34,.77,s*1.143],[.18,.03,.021]);
          for(const x of [-2.97,-2.36,-.84,-.10,.56]) {
            boite(noir,[x,1.304+Math.min(0,x+2.65)*.125,s*1.08],[.14,.008,.035]);
            cylindre(alu,[x-.06,1.31+Math.min(0,x+2.65)*.125,s*1.105],[x+.06,1.31+Math.min(0,x+2.65)*.125,s*1.105],.012,.012,6);
          }
        }
      }
      // Les deux rails de chargement sont visibles sur toute la longueur utile.
      for(const s of [-1,1]) {
        boite(alu,[-1.15,1.251,s*.67],[3.00,.018,.34]);
        prisme(alu,[[-3.13,1.182],[-2.65,1.242],[-2.65,1.26],[-3.13,1.20]],s*.67-.17,s*.67+.17);
        if(!loin) for(let k=0;k<20;k++) {
          const x=-3.03+k*.17;
          boite(rails,[x,1.264+Math.min(0,x+2.65)*.125,s*.67],[.016,.008,.27]);
        }
      }
      boite(metal,[-3.13,.86,0],[.19,.15,2.17]);
      const feux=piece('signalisation-rouge',16,C.feu);
      if(!loin) {
        const avertissement=piece('signalisation-chevron',18.125,C.jaune);
        for(let i=0;i<11;i++) {
          const z=-.64+i*.115;
          quad(avertissement,[-3.226,.80,z],[-3.226,.80,z+.055],
            [-3.226,.92,z+.12],[-3.226,.92,z+.065],[-1,0,0]);
        }
      }
      for(const s of [-1,1]) {
        boite(noir,[-3.238,1.02,s*.91],[.022,.15,.37]);
        boite(feux,[-3.2375,1.02,s*.99],[.025,.11,.14]);
        boite(clignotants,[-3.2375,1.02,s*.82],[.025,.11,.13]);
      }

      // Grue compacte à bras replié : fût, pivot, flèche, vérin et crochet suspendu.
      const debutGrue = new Map(pieces.map(p => [p, p.tri.length]));
      boite(metal,[.43,1.18,0],[.69,.21,.76],.03);
      cylindre(grue,[.43,1.24,0],[.43,1.91,0],.18,.16,loin?8:20);
      const pivot=[.43,1.89,0], coude=[-.27,2.67,0], bout=[-1.87,2.23,0];
      poutre(grue,pivot,coude,.27,.25,.018);
      poutre(grue,coude,[-1.45,2.35,0],.25,.24,.018);
      poutre(metal,[-1.25,2.405,0],bout,.17,.15,.012);
      for(const a of [pivot,coude]) cylindre(alu,[a[0],a[1],-.18],[a[0],a[1],.18],.08,.08,loin?6:16);
      cylindre(hydraulique,[.52,1.41,.22],[.058,2.1228,.22],.07,.07,loin?6:12);
      cylindre(poli,[.058,2.1228,.22],[-.18,2.49,.22],.035,.035,loin?6:12);
      cylindre(metal,bout,[-1.87,1.64,0],.014,.014,loin?4:8);
      // Crochet continu, fermé aux deux bouts, pointe effilée et normales analytiques.
      const crochet=piece('grue-crochet',1.125,C.alu), crochetN=loin?4:12, sectionN=loin?4:6;
      const centreCrochet=u=>[-1.87+.10*Math.cos(PI*.5+u*PI*1.6),1.54+.10*Math.sin(PI*.5+u*PI*1.6),0];
      function anneauCrochet(u,phi) {
        const a=PI*.5+u*PI*1.6, r=.026*(1-.55*u**4);
        const radial=[Math.cos(a)*Math.cos(phi),Math.sin(a)*Math.cos(phi),Math.sin(phi)];
        const tangent=[-Math.sin(a),Math.cos(a),0];
        const pente=.026*.55*4*u**3/(PI*1.6*(.10+r*Math.cos(phi)));
        return {p:add(centreCrochet(u),mul(radial,r)),n:unit(add(radial,mul(tangent,pente)))};
      }
      for(let i=0;i<crochetN;i++) for(let j=0;j<sectionN;j++) {
        const a=anneauCrochet(i/crochetN,j*TAU/sectionN),b=anneauCrochet(i/crochetN,(j+1)*TAU/sectionN);
        const c=anneauCrochet((i+1)/crochetN,(j+1)*TAU/sectionN),d=anneauCrochet((i+1)/crochetN,j*TAU/sectionN);
        quad(crochet,a.p,b.p,c.p,d.p,a.n,b.n,c.n,d.n);
      }
      for(let j=0;j<sectionN;j++) {
        triangle(crochet,centreCrochet(0),anneauCrochet(0,j*TAU/sectionN).p,
          anneauCrochet(0,(j+1)*TAU/sectionN).p,[1,0,0]);
        triangle(crochet,centreCrochet(1),anneauCrochet(1,j*TAU/sectionN).p,
          anneauCrochet(1,(j+1)*TAU/sectionN).p,[-Math.sin(PI*2.1),Math.cos(PI*2.1),0]);
      }
      if(!loin) {
        const tuyau=piece('grue-flexibles',7.25,C.noir);
        const route=[[.52,1.25,-.19],[.59,1.75,-.19],[.39,2.00,-.19],[-.28,2.79,-.19],[-.48,2.64,-.19],[-1.56,2.31,-.14]];
        for(let i=1;i<route.length;i++) cylindre(tuyau,route[i-1],route[i],.018,.018,8);
        boite(hydraulique,[.40,1.36,-.46],[.38,.22,.21],.025);
        for(let i=0;i<3;i++) cylindre(poli,[.27+i*.105,1.47,-.50],[.27+i*.105,1.64,-.54],.012,.012,6);
        for(const s of [-1,1]) {
          boite(grue,[.57,1.02,s*.67],[.28,.17,1.10]);
          cylindre(hydraulique,[.57,.82,s*1.04],[.57,.99,s*1.04],.065,.065,10);
          boite(metal,[.57,.79,s*1.04],[.24,.06,.22]);
        }
      }

      // Dégagement de 5 cm au-dessus des pneus ; la grue suit le plateau relevé.
      for(const p of pieces) for(let i=debutGrue.get(p)||0;i<p.tri.length;i++) {
        for(let j=0;j<3;j++) p.tri[i][j][1] += .16;
      }

      // Gyrophares indépendants sur embase et deux feux de travail orientés plateau.
      const gyro=piece('gyrophare-ambre',16,C.ambre), gyrosocle=piece('gyrophare-embases',7.375,C.noir);
      boite(alu,[1.69,2.57,0],[.27,.065,1.83],.018);
      for(const s of [-1,1]) {
        if(!loin) cylindre(gyrosocle,[1.69,2.59,s*.72],[1.69,2.66,s*.72],.13,.13,16);
        cylindre(gyro,[1.69,2.60,s*.72],[1.69,2.85,s*.72],.125,.075,loin?6:20);
        
        if(!loin) {
          boite(gyrosocle,[1.01,2.30,s*.75],[.10,.18,.21],.025);
          boite(phares,[.95,2.30,s*.75],[.015,.13,.16]);
        }
      }
      return pieces.filter(p => p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
