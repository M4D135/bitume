/* BITUME — Autodrome des Alizés, sur la côte caribéenne. Toutes les cotes sont en mètres. */
(function (B) {
  'use strict';
  const theme = {
    atmosphere: { skyTop:[.10,.44,.74], skyBottom:[.78,.91,.93], fog:[.66,.84,.86],
      // C1 : hauteur 20°, azimut FERRO 310° ; le soleil éclaire la droite de biais.
      sunDirection:[-.719846310393,.342020143326,-.604022773555], sunColor:[1.32,1.21,1.02], ambient:[.36,.40,.41],
      fogDensity:.0007, wind:.52, biome:'ovale' },
    herbe:[.23,.38,.16], herbeClaire:[.46,.57,.25], terre:[.44,.38,.22], sable:[.88,.80,.62], eau:-4, alizes:true,
    roche:[.42,.42,.40], relief:5, echelle:360, essence:null, densite:0, marge:680
  };
  const acier=[.14,.24,.25], corail=[.84,.34,.21], ivoire=[.90,.85,.67];
  const verre=[.22,.45,.52], toiture=[.13,.53,.52], beton=[.73,.72,.63];

  // Les extrémités suivent les limites latérales de la conduite, autour de
  // l’anneau. Un joint recouvert de 7 cm ferme les coins entre deux segments.
  function mur(milieu, longueur, rot, haut, droite, s) {
    function pose(h,d) { return milieu.map((v,k)=>v+haut[k]*h+droite[k]*d); }
    const corps = {shape:'box', p:pose(.49,.22), s:[longueur+.14,1.12,.44],
      r:rot, mat:22, color:beton, ovaleForges:'mur-exterieur'};
    B.decor.marquerSolide(corps,'glissiere');
    const bande = {shape:'box', p:pose(.82,-.008), s:[longueur+.04,.18,.018],
      r:rot, mat:24, color:Math.floor(s/24)%2 ? corail : ivoire};
    return [corps,bande];
  }

  // L'axe de la plage s'ouvre dans le prolongement de la grande ligne droite :
  // à l'approche du premier virage, l'horizon marin est devant le pilote.
  function littoral(c,niveau) {
    const a=c.cap[0]+.43, nx=Math.cos(a), nz=Math.sin(a), tx=nz, tz=-nx;
    let ring=-Infinity;
    for (let i=0;i<c.n;i++) ring=Math.max(ring,c.x[i]*nx+c.z[i]*nz);
    const rive=u=>ring+79+9*Math.sin(u/92)+4*Math.cos(u/43);
    const distance=(x,z)=>x*nx+z*nz-rive(x*tx+z*tz);
    function relief(x,z,h) {
      const d=distance(x,z);
      if (d<=-39) return h;
      const t=Math.min(1,(d+39)/26), raccord=t*t*(3-2*t);
      return h+(niveau-Math.min(11,d*.105)-h)*raccord;
    }
    function eau(nappe,sommet,finir) {
      // La même courbe définit l'altitude zéro de la plage et le front d'écume.
      // Chaque rangée porte son pigment interpolé et ses propres indices.
      const bandes=[[-12,[.57,.82,.74]],[-1.3,[.73,.89,.82]],[.8,[.83,.94,.87]],
        [3.7,[.33,.79,.69]],[11,[.17,.73,.65]],[42,[.07,.62,.65]],
        [110,[.035,.44,.56]],[350,[.027,.32,.50]],[3400,[.024,.27,.46]]];
      const u0=-(c.longueur+2200), u1=-u0, segments=Math.ceil((u1-u0)/33);
      const n=nappe((segments+1)*bandes.length);
      for (let j=0;j<=segments;j++) {
        const u=u0+(u1-u0)*j/segments;
        for (let k=0;k<bandes.length;k++) {
          const [v,col]=bandes[k], p=rive(u)+v;
          const i=sommet(n,[tx*u+nx*p,niveau,tz*u+nz*p],[0,1,0],12,col);
          if (j&&k) { const g=i-bandes.length; n.i.push(g-1,g,i,i,g-1+bandes.length,g-1); }
        }
      }
      const mesh=finir(n);
      mesh.vertexTint='smooth';
      Object.defineProperty(mesh,'surfaceType',{value:'eau'});
      return mesh;
    }
    return {distance,relief,eau,niveauEauA:(x,z)=>distance(x,z)>=0 ? niveau : undefined};
  }

  function planGradins(c) {
    const candidats=[], tribunes=[], nombre=Math.ceil(c.longueur/48), pas=c.longueur/nombre;
    for (let k=0;k<nombre;k++) {
      const i=Math.round((k+.5)*pas/c.pas)%c.n, f=B.decor.cadre(c,i);
      const courbe=Math.abs(f.k)>1/250, recul=(c.limiteD?.[i] || c.limite)+4.2;
      const t={s:f.s,x:f.x,z:f.z,y:B.decor.hauteurRoute(f,c.largeur/2,c.largeur/2)-.20,
        a:f.a,cote:1,recul,longueur:pas*(courbe ? .60 : .74),marches:courbe?4:6,profondeur:1.04,haut:.44,
        toitAlizes:k%3===0?corail:k%3===1?toiture:ivoire, couvertAlizes:k%3!==1};
      candidats.push({f,t,disponible:true}); tribunes.push(t);
    }
    return {candidats,gradins:{tribunes,stands:[],enceinte:{debut:0,fin:c.longueur}}};
  }

  function asseoir(gradins,terrain) {
    for (const t of gradins.tribunes) {
      const ca=Math.cos(t.a),sa=Math.sin(t.a);
      let bas=Infinity,haut=-Infinity;
      for (const u of [-t.longueur/2,0,t.longueur/2]) for (const d of [t.recul,t.recul+t.profondeur*t.marches]) {
        const y=terrain.sol(t.x+ca*u-sa*d,t.z+sa*u+ca*d);
        bas=Math.min(bas,y); haut=Math.max(haut,y);
      }
      t.y=haut+.04;
      t.socle=t.y-bas+.14;
    }
  }

  // Modèles partagés par les palmiers et le sous-bois tropical du circuit.
  // Les mêmes fonctions servent au décor de l'ovale (variante 0, géométrie historique
  // inchangée) et aux parcelles forestières du corail (src/forets.js), qui demandent
  // les trois niveaux de couronne (2 riche, 1 simple, 0 mince pour jeunesses et lointain)
  // et les trois variantes de phase. Lot arbres-suite2 du 9 décembre 2026.
  function palmierGeometrie() {
    return { palmes, stipe, arbuste };
  }

  function clamp05(v) {
    return Math.max(-0.5, Math.min(0.5, v));
  }

  function pt(x, y, z) {
    return [clamp05(x), clamp05(y), clamp05(z)];
  }

  function tri(faces, a, b, c, doubleSided = false) {
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2];
    const bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const m = Math.hypot(nx, ny, nz);
    if (!(m > 1e-8)) return;
    const n = [nx / m, ny / m, nz / m];
    faces.push([a, b, c, n, n, n]);
    if (doubleSided) {
      const d = [-n[0], -n[1], -n[2]];
      faces.push([c, b, a, d, d, d]);
    }
  }

  function quad(faces, a, b, c, d, doubleSided = false) {
    tri(faces, a, b, c, doubleSided);
    tri(faces, a, c, d, doubleSided);
  }

  function palmes(niveau, variante = 0) {
    const faces = [];
    const detail = niveau === 2;
    const nbFrondes = niveau === 0 ? 6 : 11;
    // Contour constant (David, 12/12/2026) : le lointain (niveau 1) garde les neuf paires de folioles du proche,
    // à la même place et de même portée ; chacune n'y garde que sa pointe et son bord extérieur.
    const nbPaires = niveau === 0 ? 2 : 9;
    const rachisSegs = niveau === 0 ? 1 : detail ? 6 : 3;

    for (let j = 0; j < nbFrondes; j++) {
      const age = nbFrondes > 1 ? j / (nbFrondes - 1) : 0;
      const angle = j * 2.39996 + .18 * Math.sin(j * 3.17 + variante * .7) + variante * 2.094;
      const co = Math.cos(angle);
      const si = Math.sin(angle);
      const portee = .12 + .31 * Math.sqrt(age) + .022 * Math.sin(j * 1.8 + variante * 1.3);
      const levee = .43 * (1 - age) ** 2;
      const chute = .06 + .34 * age + .05 * Math.sin(j * 2.4 + variante * 1.1);
      const arcH = .10 + .14 * Math.sin(age * Math.PI);
      const derive = .044 * Math.sin(j * 1.6 + variante * .9);

      function pos(t, lat, offY = 0) {
        const d = t * portee;
        const y = .015 + t * levee + Math.sin(t * Math.PI) * arcH - t * t * chute + offY;
        lat += derive * t * t;
        return pt(d * co - lat * si, y, d * si + lat * co);
      }

      for (let s = 0; s < rachisSegs; s++) {
        const t0 = s / rachisSegs;
        const t1 = (s + 1) / rachisSegs;
        const w0 = (detail ? 0.014 : 0.018) * (1 - t0 * 0.75);
        const w1 = (detail ? 0.014 : 0.018) * (1 - t1 * 0.75);
        quad(
          faces,
          pos(t0, -w0, 0),
          pos(t0, w0, 0),
          pos(t1, w1, 0),
          pos(t1, -w1, 0),
          true
        );
      }

      for (let k = 0; k < nbPaires; k++) {
        const t = 0.12 + (k / nbPaires) * 0.84;
        const env = Math.sin(Math.PI * ((k + 0.5) / nbPaires));
        const len = (niveau === 0 ? 0.13 : 0.14) * (0.35 + 0.65 * env);
        const halfW = (niveau === 0 ? 0.022 : 0.014) * (0.45 + 0.55 * env);
        const dt = 0.028;

        for (const sens of [-1, 1]) {
          const baseA = pos(t, sens * 0.004, 0);
          const baseB = pos(Math.min(1, t + dt), sens * 0.004, 0);
          const balayage = .04 + .085 * (1 - age) + .03 * Math.sin(j + k + variante * .6);
          const tip = pos(Math.min(1, t + balayage), sens * len, -len * (.36 + .36 * age));
          if (detail) {
            const bord = pos(t, sens * len * .40, -halfW - len * .08);
            const pli = pos(Math.min(1, t + dt * 1.2), sens * len * .52, halfW * .6);
            tri(faces, baseA, bord, pli, true);
            tri(faces, baseA, pli, baseB, true);
            tri(faces, bord, tip, pli, true);
          } else if (niveau === 1) {
            const bord = pos(t, sens * len * .40, -halfW - len * .08);
            tri(faces, bord, tip, baseB, true);
          } else {
            tri(faces, baseA, tip, baseB, true);
          }
        }
      }
    }
    return faces;
  }

  function stipe(detail, variante = 0) {
    const faces = [];
    const anneaux = detail ? 14 : 6;
    const cotes = detail ? 10 : 6;
    const rBase = 0.46;
    const rHaut = 0.27;

    function rayon(i) {
      const t = i / anneaux;
      const base = rBase * (1 - t) + rHaut * t;
      const bourrelet = detail ? (((i + variante) % 2 === 0 ? .032 : -.022) * (1 - t * .45)) : 0;
      return base + bourrelet;
    }

    for (let i = 0; i < anneaux; i++) {
      const y0 = -0.5 + (i / anneaux);
      const y1 = -0.5 + ((i + 1) / anneaux);
      const r0 = rayon(i);
      const r1 = rayon(i + 1);

      for (let c = 0; c < cotes; c++) {
        const a0 = (c / cotes) * Math.PI * 2;
        const a1 = ((c + 1) / cotes) * Math.PI * 2;
        const arc0 = (.085 + .02 * variante) * Math.sin(Math.PI * (y0 + .5));
        const arc1 = (.085 + .02 * variante) * Math.sin(Math.PI * (y1 + .5));
        const p00 = pt(arc0 + Math.cos(a0) * r0, y0, Math.sin(a0) * r0);
        const p10 = pt(arc0 + Math.cos(a1) * r0, y0, Math.sin(a1) * r0);
        const p11 = pt(arc1 + Math.cos(a1) * r1, y1, Math.sin(a1) * r1);
        const p01 = pt(arc1 + Math.cos(a0) * r1, y1, Math.sin(a0) * r1);
        quad(faces, p00, p01, p11, p10, false);
      }
    }
    return faces;
  }

  function arbuste(detail, variante = 0) {
    const faces = [];
    // Contour constant (David, 12/12/2026) : le lointain garde les neuf rameaux, leurs tiges et leurs feuilles
    // extrêmes au même endroit que le proche ; seules les feuilles intérieures disparaissent au loin.
    const nbRameaux = 9;

    for (let r = 0; r < nbRameaux; r++) {
      const a = r * 2.39996 + variante * .83;
      const co = Math.cos(a);
      const si = Math.sin(a);
      const incl = 0.16 + ((r + variante) % 3) * 0.11;
      const h = 0.34 + ((r + variante) % 3) * 0.14;
      const w = 0.016;

      const b0 = pt(-w * si, -0.48, w * co);
      const b1 = pt(w * si, -0.48, -w * co);
      const t1 = pt(incl * co + w * 0.4 * si, -0.48 + h, incl * si - w * 0.4 * co);
      const t0 = pt(incl * co - w * 0.4 * si, -0.48 + h, incl * si + w * 0.4 * co);
      quad(faces, b0, b1, t1, t0, true);

      const nbFeuilles = 6;
      for (let f = 0; f < nbFeuilles; f++) {
        const frac = 0.35 + (f / nbFeuilles) * 0.65;
        const fa = a + (f % 2 === 0 ? 1 : -1) * (0.7 + f * 0.25);
        const fco = Math.cos(fa);
        const fsi = Math.sin(fa);
        const cx = incl * frac * co;
        const cy = -0.48 + h * frac;
        const cz = incl * frac * si;
        const flen = 0.15;
        const fw = 0.065;

        const pBase = pt(cx, cy, cz);
        const pG = pt(cx + flen * 0.45 * fco - fw * fsi, cy + 0.04, cz + flen * 0.45 * fsi + fw * fco);
        const pD = pt(cx + flen * 0.45 * fco + fw * fsi, cy + 0.04, cz + flen * 0.45 * fsi - fw * fco);
        const pTip = pt(cx + flen * fco, cy - 0.02, cz + flen * fsi);

        // Au loin, chaque feuille garde sa pointe et ses deux bords : seul le talon, collé à la tige, disparaît.
        if (detail) { tri(faces, pBase, pG, pTip, true); tri(faces, pBase, pTip, pD, true); }
        else tri(faces, pG, pTip, pD, true);
      }
    }
    return faces;
  }

  // Formes historiques de l'ovale : variante 0, géométrie identique au bit près à la
  // veille du lot. Idempotent : les parcelles du corail (src/forets.js) l'appellent
  // aussi pour garantir la présence du sous-bois.
  function palmierFormes() {
    const R = globalThis.FRender;
    if (!R?.forme || R.shared?.shapes?.has('alizes-palmes')) return;
    R.forme('alizes-palmes', palmes(2));
    R.forme('alizes-palmes-loin', palmes(1));
    R.forme('alizes-stipe', stipe(true));
    R.forme('alizes-stipe-loin', stipe(false));
    R.forme('alizes-arbuste', arbuste(true));
    R.forme('alizes-arbuste-loin', arbuste(false));
  }
  palmierFormes();
  function poser(c, terrain, lim, interroger, ajouter, gradins) {
    const f=B.decor.cadre(c,0), rot=[0,-f.a,0], marqueurs=[];
    let cx=0, cz=0;
    for (let i=0; i<c.n; i++) { cx+=c.x[i]; cz+=c.z[i]; }
    cx/=c.n; cz/=c.n;
    const plan=(u,v)=>[cx+f.t[0]*u+f.r[0]*v,cz+f.t[2]*u+f.r[2]*v];

    // L’atelier et le poste partagent la pelouse intérieure avec les boxes centraux.
    // La vérification inclut toute l'emprise et toutes les branches du tour.
    function site(u,v,demiL,demiP,nom) {
      const [x,z]=plan(u,v), rayon=Math.hypot(demiL,demiP), garde=c.largeur/2+26+rayon;
      const axe=interroger(x,z,garde,true);
      if (axe.i>=0 && axe.d<=garde) return null;
      let bas=Infinity,haut=-Infinity;
      for (const a of [-demiL,demiL]) for (const b of [-demiP,demiP]) {
        const [px,pz]=plan(u+a,v+b), y=terrain.sol(px,pz);
        bas=Math.min(bas,y); haut=Math.max(haut,y);
      }
      const sol=haut+.12, objets=[], loin=[];
      function element(shape,a,h,b,taille,mat,color,distant=true,rotation=rot) {
        const [px,pz]=plan(u+a,v+b);
        const o={shape,p:[px,sol+h,pz],s:taille,r:rotation,mat,color};
        objets.push(o);
        if (distant) loin.push(o);
        return o;
      }
      const pied=bas-.28;
      element('box',0,(pied-sol)/2,0,[demiL*2,sol-pied,demiP*2],22,beton).masqueHerbier=true;
      return {element, terminer(h) {
        ajouter(objets,loin,x,z);
        marqueurs.push({nom,type:'batiment',x,y:sol+h,z,rayon:70,hauteur:25});
      }};
    }

    const atelier=site(-52,16,14,7,'Atelier des Alizés');
    if (atelier) {
      const mettre=atelier.element;
      mettre('box',0,2.1,0,[26,4.2,12],22,[.88,.72,.46]);
      // Enfilade de petits boxes de préparation, éclairés par des sheds en tôle turquoise.
      for (let i=0;i<3;i++) {
        const x=-8.7+i*8.7;
        mettre('wedge',x,4.96,0,[8.7,1.60,12.5],24,toiture);
        mettre('box',x-4.36,5.04,0,[.10,1.22,11.8],0,verre);
        for (const z of [-3,0,3]) mettre('box',x-4.43,5.04,z,[.09,1.23,.12],0,acier,false);
      }
      for (const x of [-7,6]) {
        mettre('box',x,1.67,-6.03,[5.6,3.32,.12],24,acier);
        mettre('box',x,2.55,-6.11,[5.1,.55,.09],0,verre,false);
      }
      atelier.terminer(5.3);
    }

    // Au dos du vrai box de service, deux auvents ouverts abritent les places
    // de préparation. Leur premier poteau reste 13 m derrière sa limite réservée.
    const S=c.stands;
    if (S && S.cote<0) {
      const sf=B.decor.cadre(c,Math.round(S.sBox/c.pas));
      const d=S.dFond-22, a=-sf.a;
      for (const u of [-22,22]) {
        const x=sf.x+sf.t[0]*u+sf.r[0]*d, z=sf.z+sf.t[2]*u+sf.r[2]*d;
        let y=-Infinity, bas=Infinity;
        for (const k of [-12,0,12]) for (const l of [-4,4]) {
          const sol=terrain.sol(x+sf.t[0]*k+sf.r[0]*l,z+sf.t[2]*k+sf.r[2]*l);
          bas=Math.min(bas,sol); y=Math.max(y,sol);
        }
        const objets=[],loin=[], r=[0,a,0];
        function pose(k,l,h,s,color,mat=24) {
          const objet={shape:'box',p:[x+sf.t[0]*k+sf.r[0]*l,y+h,z+sf.t[2]*k+sf.r[2]*l],r,s,mat,color,masqueHerbier:true};
          objets.push(objet); return objet;
        }
        loin.push(pose(0,0,(bas-y)/2,[24,y-bas+.22,8],beton,22));
        const toit=pose(0,0,4.65,[25,.26,9],u<0?toiture:corail); loin.push(toit);
        for (const k of [-10.8,0,10.8]) for (const l of [-3.6,3.6]) {
          const pied=pose(k,l,2.32,[.30,4.65,.30],ivoire);
          if(k) loin.push(pied);
        }
        ajouter(objets,loin,x,z);
      }
    }

    const poste=site(36,-4,4.4,3.6,'Poste de chronométrage');
    if (poste) {
      const mettre=poste.element;
      for (const x of [-2.9,2.9]) for (const z of [-2.1,2.1])
        mettre('box',x,2.8,z,[.42,5.6,.42],24,corail);
      mettre('box',0,5.65,0,[7.8,.45,6.1],0,acier);
      mettre('box',0,6.35,0,[6.8,1.1,5.3],24,ivoire);
      mettre('box',0,7.56,0,[6.6,1.4,5.1],0,verre);
      for (const x of [-3.35,0,3.35]) for (const z of [-2.6,2.6])
        mettre('box',x,7.53,z,[.14,1.48,.13],0,acier,false);
      mettre('box',0,8.43,0,[7.8,.34,6.1],24,corail);
      poste.terminer(7.5);
    }

    // Mâts de stade fixes. La tôle arrière et la rampe restent lisibles de loin,
    // les quatre réflecteurs proches n'ajoutent aucune source dynamique.
    for (const fraction of [.125,.338,.69,.89]) {
      const i=Math.round(c.n*fraction)%c.n, a=B.decor.cadre(c,i);
      if (c.stands && a.s>=c.stands.debut-15 && a.s<=c.stands.fin+15) continue;
      const d=lim.D[i]+18, x=a.x+a.r[0]*d, z=a.z+a.r[2]*d, y=terrain.sol(x,z);
      const r=[0,-a.a,0], pied={shape:'box',p:[x,y+.05,z],s:[1.8,.55,1.8],r,mat:22,color:beton};
      const mat={shape:'cylinder',p:[x,y+6.6,z],s:[.45,13.2,.45],r,mat:0,color:acier};
      const rampe={shape:'box',p:[x,y+13.3,z],s:[4.8,1.05,.44],r,mat:24,color:acier};
      const silhouettes=[pied,mat,rampe], objets=silhouettes.slice();
      for (let k=0;k<4;k++) {
        const u=(k-1.5)*1.13;
        objets.push({shape:'bevel',p:[x+a.t[0]*u-a.r[0]*.25,y+13.30,z+a.t[2]*u-a.r[2]*.25],
          s:[.92,.74,.12],r,mat:0,color:[.83,.82,.71]});
      }
      ajouter(objets,silhouettes,x,z);
    }
    function troncPalmier(p,s,r,color) {
      // Même pied circulaire pour les réservations du sol et le passage des animaux.
      return {shape:'alizes-stipe',p,s,r,mat:26,color,masqueHerbier:'cylinder',
        empriseFaune:{shape:'cylinder',p,s,r,mat:26}};
    }
    for (let k=0;k<gradins.tribunes.length;k++) {
      const t=gradins.tribunes[k], cote=k%3===0?1:-1;
      const u=cote*(t.longueur/2+3.2), d=t.recul+(k%2?7.8:1.3);
      const ca=Math.cos(t.a),sa=Math.sin(t.a), x=t.x+ca*u-sa*d, z=t.z+sa*u+ca*d;
      const y=terrain.sol(x,z), h=7.6+(k%5)*.62, penche=.045+.024*(k%4);
      const vent=[Math.cos(t.a+.33)*penche,-Math.sin(t.a+.33)*penche];
      const p=[x+vent[0]*h*.5,y+h*.49,z+vent[1]*h*.5];
      const tronc=troncPalmier(p,[.38,h,.38],[vent[1],0,-vent[0]],[.48,.37,.24]);
      const feuillage={shape:'alizes-palmes',p:[x+vent[0]*h,y+h-.12,z+vent[1]*h],s:[8.3,4.1,8.3],
        r:[0,k*2.39996,0],mat:27,color:[.16+(k%3)*.025,.36,.16]};
      ajouter([tronc,feuillage],[{...tronc,shape:'alizes-stipe-loin'},{...feuillage,shape:'alizes-palmes-loin'}],x,z);
    }
    // Habillage côtier/infield léger : prairie verte, bosquets tropicaux, lagune/sable clair.
    const vertBosquet = [.11, .31, .09], vertClair = [.18, .42, .13], sableClair = [.82, .76, .58], eauLagune = [.18, .62, .68];
    function bosquet(u, v, r, graine) {
      const [x,z]=plan(u,v), garde=c.largeur/2+24+r, axe=interroger(x,z,garde,true);
      if (axe && axe.i>=0 && axe.d<=garde) return;
      let y=-Infinity;
      for (const a of [-r,r]) for (const b of [-r,r]) {
        const [px,pz]=plan(u+a,v+b), sol=terrain.sol(px,pz);
        if (Number.isFinite(sol)) y=Math.max(y,sol);
      }
      if (!Number.isFinite(y)) return;
      const objets=[], loin=[];
      const sable={shape:'box',p:[x,y+.02,z],s:[r*2.4,.04,r*2.4],r:[0,graine*2.39996,0],mat:24,color:sableClair,masqueHerbier:true};
      const eau={shape:'box',p:[x,y+.05,z],s:[r*1.4,.04,r*1.4],r:[0,graine*2.39996,0],mat:24,color:eauLagune,masqueHerbier:true};
      objets.push(sable,eau); loin.push(sable,eau);
      for (let k=0;k<3;k++) {
        const a=graine*2.39996+k*2.094, d=r*(.35+.25*((k+graine)%3)/2);
        const bx=x+Math.cos(a)*d, bz=z+Math.sin(a)*d;
        const tronc=troncPalmier([bx,y+.95,bz],[.24,1.9,.24],[0,a,0],[.46,.35,.22]);
        const feuillage={shape:'alizes-palmes',p:[bx,y+1.95,bz],s:[3.4,1.7,3.4],r:[0,a+graine,0],mat:27,color:k%2?vertClair:vertBosquet};
        objets.push(tronc,feuillage); loin.push({...tronc,shape:'alizes-stipe-loin'},{...feuillage,shape:'alizes-palmes-loin'});
      }
      for (let k=0;k<4;k++) {
        const a=graine*1.7+k*1.57, d=r*(.55+.2*((k+graine)%4)/3);
        const bx=x+Math.cos(a)*d, bz=z+Math.sin(a)*d;
        const arbuste={shape:'alizes-arbuste',p:[bx,y+.42,bz],s:[1.1,.72,1.1],r:[0,a,0],mat:27,color:k%2?vertClair:vertBosquet};
        objets.push(arbuste); loin.push({...arbuste,shape:'alizes-arbuste-loin'});
      }
      ajouter(objets,loin,x,z);
    }
    const positionsBosquets = [[-120,18],[-82,-42],[-38,76],[26,-18],[74,52],[118,-64]];
    for (let k=0;k<positionsBosquets.length;k++) {
      const [u,v]=positionsBosquets[k];
      bosquet(u,v,7+(k%3)*2,k);
    }
    try {
      const virages = B.virages?.planifier?.(c) || [];
      const deja = new Set(marqueurs.map(m=>m.nom));
      let ajoute = 0;
      for (const v of virages) {
        if (ajoute >= 4) break;
        const angle = Math.abs(v.angle) > 1 ? Math.abs(v.angle) * Math.PI / 180 : Math.abs(v.angle);
        if (!Number.isFinite(angle) || angle < .55) continue;
        if (!Number.isFinite(v.sommet)) continue;
        const q = B.circuit.echantillon(c, v.sommet);
        if (B.circuit.dansCouvert?.(c, v.sommet, 60)) continue;
        const nom = v.libelle || 'Virage des Alizés';
        if (deja.has(nom)) continue;
        deja.add(nom);
        marqueurs.push({nom, type:'virage', x:q.x, y:q.y+1.2, z:q.z, rayon:45, hauteur:12});
        ajoute++;
      }
    } catch (e) {}
    return {marqueurs};
  }
  B.ovaleForgesDecor={theme,mur,poser,planGradins,asseoir,littoral,palmierFormes,palmierGeometrie};
  // Les parcelles du corail (src/forets.js, chargé avant celui-ci) dessinent des palmiers
  // à partir de ces formes. L'index GPU des formes est figé à FRender.create : les
  // formes futaie-palmier-* doivent être enregistrées au chargement, pas au premier
  // semis. L'appel est idempotent ; construireEtapes le rappellera par sécurité.
  if (B.forets?.enregistrerPalmier) B.forets.enregistrerPalmier();
})(globalThis.BITUME=globalThis.BITUME||{});
