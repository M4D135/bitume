/* BITUME — paillote du circuit de corail, géométrie seule en mètres.
 * Emprise totale, toiture et escalier compris : x = ±3, z = ±2,5.
 * Sol y = 0 ; devant +x ; plancher à 0,92 m. Couleurs déjà linéaires.
 * niveau 0 : palmes individuelles, bois chanfreiné, cordages et cages.
 * niveau 1 : mêmes appuis et silhouette, fibres et menuiserie regroupées.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const lerp = (a, b, t) => a + (b - a) * t;
  function bruit(i) {
    let n = (i + 0x61c88647) | 0;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  /* Lissage par sommet et groupe de surface : pas de normale commune entre
   * une face de coupe et l'écorce, ni entre les deux faces d'un tissu. */
  function maillage(piece, v, faces) {
    const sommes = new Map();
    for (let k = 0; k < faces.length; k++) {
      const f = faces[k], n = cross(sub(v[f[1]], v[f[0]]), sub(v[f[2]], v[f[0]]));
      const nf = unit(n);
      for (let j = 0; j < 3; j++) {
        const cle = f[j] + ':' + (f[3] || 0);
        const a=sub(v[f[(j+1)%3]],v[f[j]]),b=sub(v[f[(j+2)%3]],v[f[j]]);
        const angle=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        sommes.set(cle, add(sommes.get(cle) || [0, 0, 0], mul(nf,angle)));
      }
    }
    for (let k = 0; k < faces.length; k++) {
      const f = faces[k], ns = f.slice(0, 3).map(i => unit(sommes.get(i + ':' + (f[3] || 0))));
      (f[4] || piece).tri.push([v[f[0]].slice(), v[f[1]].slice(), v[f[2]].slice(), ...ns]);
    }
  }

  function tube(piece, centres, rayons, cotes, axeFixe) {
    const v = [], f = [], m = centres.length;
    for (let k = 0; k < m; k++) {
      const axe=axeFixe||unit(sub(centres[Math.min(m-1,k+1)],centres[Math.max(0,k-1)]));
      const u=unit(cross(axe,Math.abs(axe[1])<.9?[0,1,0]:[1,0,0])),w=cross(axe,u);
      for (let j = 0; j < cotes; j++) {
        const a = 2 * PI * j / cotes, r = Array.isArray(rayons) ? rayons[k] : rayons;
        v.push(add(centres[k], add(mul(u, r * Math.cos(a)), mul(w, r * Math.sin(a)))));
      }
    }
    for (let k = 0; k < m - 1; k++) for (let j = 0; j < cotes; j++) {
      const a = k * cotes + j, b = k * cotes + (j + 1) % cotes, c = b + cotes, d = a + cotes;
      f.push([a, b, c], [a, c, d]);
    }
    v.push(centres[0].slice(), centres[m - 1].slice());
    for (let j = 0; j < cotes; j++) {
      f.push([m * cotes, (j + 1) % cotes, j, 1]);
      f.push([m * cotes + 1, (m - 1) * cotes + j, (m - 1) * cotes + (j + 1) % cotes, 2]);
    }
    maillage(piece, v, f);
  }

  function boite(piece, centre, taille, chanfrein) {
    const [x, y, z] = centre, [lx, ly, lz] = taille.map(t => t / 2);
    if (!chanfrein) {
      const v = [[x-lx,y-ly,z-lz],[x+lx,y-ly,z-lz],[x+lx,y+ly,z-lz],[x-lx,y+ly,z-lz],
        [x-lx,y-ly,z+lz],[x+lx,y-ly,z+lz],[x+lx,y+ly,z+lz],[x-lx,y+ly,z+lz]];
      const quads = [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
      maillage(piece, v, quads.flatMap((q, i) => [[q[0],q[1],q[2],i],[q[0],q[2],q[3],i]]));
      return;
    }
    const e = Math.min(chanfrein, lx / 4, ly / 3, lz / 4), v = [], f = [];
    const contour = (a, b) => [[-a+e,-b],[-a,-b+e],[-a,b-e],[-a+e,b],[a-e,b],[a,b-e],[a,-b+e],[a-e,-b]];
    for (const [h, retrait] of [[-ly,0],[ly-e,0],[ly,e]])
      for (const [xx, zz] of contour(lx-retrait,lz-retrait)) v.push([x+xx,y+h,z+zz]);
    for (let k = 0; k < 2; k++) for (let j = 0; j < 8; j++) {
      const a=k*8+j,b=k*8+(j+1)%8,c=b+8,d=a+8;
      f.push([a,b,c,2+j],[a,c,d,2+j]);
    }
    for (let j = 1; j < 7; j++) f.push([0,j+1,j,20],[16,16+j,17+j,21]);
    maillage(piece,v,f);
  }

  /* Une surface tournée vers +y devient une coque fermée, même pour le hamac.
   * Les bordures sont extraites du maillage : aucune feuille à face unique. */
  function coque(piece, sommets, triangles, epaisseur) {
    const v = sommets.map(p => p.slice()), n = v.length, faces = [], bord = new Map();
    for (const p of sommets) v.push([p[0], p[1] - (typeof epaisseur==='function'?epaisseur(p):epaisseur), p[2]]);
    for (const triangle of triangles) {
      const t = triangle.slice();
      if (cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]))[1] < 0) [t[1],t[2]]=[t[2],t[1]];
      faces.push([t[0],t[1],t[2],0,t[4]], [t[0]+n,t[2]+n,t[1]+n,1,t[4]]);
      for (let j = 0; j < 3; j++) {
        const a=t[j],b=t[(j+1)%3],cle=Math.min(a,b)+':'+Math.max(a,b);
        if (bord.has(cle)) bord.delete(cle); else bord.set(cle,[a,b]);
      }
    }
    let g = 2;
    for (const [a,b] of bord.values()) {
      faces.push([a,a+n,b+n,g],[a,b+n,b,g]); g++;
    }
    maillage(piece,v,faces);
  }

  function tetra(piece, v) {
    const c = mul(v.reduce(add,[0,0,0]),.25);
    const f = [[0,1,2],[0,3,1],[1,3,2],[2,3,0]];
    for (let i=0;i<4;i++) {
      const t=f[i];
      if(dot(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])),sub(v[t[0]],c))<0) [t[1],t[2]]=[t[2],t[1]];
      t[3]=i;
    }
    maillage(piece,v,f);
  }

  B.poste['paillote'] = {
    creer(options) {
      const loin = !!options && options.niveau === 1, pieces = [];
      function piece(nom, mat, couleur) {
        const p = { nom:'poste-paillote-'+nom, tri:[], mat, couleur, groupe:'paillote' };
        pieces.push(p); return p;
      }
      const pilotis = [piece('pilotis-bois',7,[.19,.115,.060]),piece('pilotis-patine',7,[.235,.169,.103])];
      const charpente = piece('charpente-bois',7,[.235,.145,.075]);
      const planches = [piece('plancher-miel',7,[.29,.205,.125]),piece('plancher-grise',7,[.32,.257,.177]),piece('plancher-use',7,[.245,.174,.109])];
      const fibres = piece('assemblages-fibres',7,[.105,.065,.033]);
      const cordes = piece('cordages-chanvre',29.125,[.38,.29,.166]);
      const palmes = [piece('palmes-ombre',7,[.225,.158,.073]),piece('palmes-paille',7,[.39,.292,.143]),
        piece('palmes-dorees',7,[.345,.245,.112]),piece('palmes-patine',7,[.285,.229,.136])];
      const ecru = piece('hamac-ecru',29.125,[.66,.606,.466]);
      const bleu = piece('hamac-bandes',29.125,[.061,.193,.198]);
      const metal = piece('lanternes-cadres',17,[.065,.044,.024]);
      const ambre = piece('lanternes-abat-jour',29.125,[.69,.365,.105]);

      // Six appuis continus, avec leurs bouts horizontaux exactement au sol.
      for (let ix=0;ix<3;ix++) for (let iz=0;iz<2;iz++) {
        const x=(ix-1)*2.18,z=iz?1.67:-1.67,centres=[],rayons=[];
        const n=loin?1:4;
        for(let k=0;k<=n;k++) {
          const t=k/n,bosse=Math.sin(PI*t)*.018;
          centres.push([x+bosse*Math.sin(ix*3+iz),3.17*t,z+bosse*Math.cos(ix+iz*2)]);
          rayons.push(lerp(.112,.086,t));
        }
        tube(pilotis[(ix+iz)%2],centres,rayons,loin?4:9,[0,1,0]);
      }
      for(const z of [-1.67,1.67]) {
        boite(charpente,[0,3.10,z],[4.60,.16,.17],0);
        boite(charpente,[0,.74,z],[4.72,.18,.16],0);
      }
      for(const x of [-2.18,2.18]) boite(charpente,[x,3.10,0],[.17,.16,3.54],0);
      for(const x of (loin?[-2.18,0,2.18]:[-2.18,-1.09,0,1.09,2.18]))
        boite(charpente,[x,.75,0],[.12,.14,3.76],0);
      // Contreventements sous sablière ; la façade +x reste ouverte.
      for(const x of (loin?[-2.18]:[-2.18,2.18])) for(const z of [-1.67,1.67])
        tube(charpente,[[x,2.42,z],[x,3.03,z-Math.sign(z)*.52]],.055,loin?3:6);
      for(const x of [-1,1]) for(const z of [-1,1])
        tube(charpente,[[x*.88,4.00,0],[x*2.83,2.75,z*2.31]],.065,loin?3:6);
      tube(charpente,[[-1.10,4.00,0],[1.10,4.00,0]],.085,loin?3:8);

      // Planches distinctes, joints ouverts et marches à nez arrondi.
      const nbPlanches=loin?6:22,largeur=3.76/nbPlanches;
      for(let j=0;j<nbPlanches;j++) {
        const z=-1.88+(j+.5)*largeur;
        boite(planches[j%3],[0,.86,z],[4.72,.12,largeur-.012],loin?0:.008);
        if(!loin) for(let k=0;k<3;k++) {
          const x=-1.94+bruit(j*19+k)*3.88,zz=z+(bruit(j*23+k+55)-.5)*largeur*.65;
          tetra(fibres,[[x-.14,.9206,zz],[x+.24,.9204,zz+.002],[x+.075,.9205,zz+.005],[x+.03,.918,zz+.002]]);
        }
      }
      for(let k=0;k<3;k++) {
        const y=.23*(k+1),x=2.82-.16*k;
        boite(planches[k],[x,y-(k?.05:.115),0],[.32,k?.10:.23,1.22],loin?0:.008);
      }
      for(const z of [-.49,.49]) tube(charpente,[[2.86,.13,z],[2.28,.81,z]],.065,loin?3:6);

      const toitY=(x,z)=>{
        const t=Math.max(Math.abs(z)/2.5,Math.max(0,Math.abs(x)-.95)/2.05);
        return 4.23-1.30*t-.035*t*t*(.5+.5*Math.sin(2.7*x+.4)*Math.cos(3.1*z));
      };
      // Toit à quatre pentes : noyau épais, aminci sous les mèches de rive.
      const rv=[],rf=[],indices=new Map();
      function sommet(x,z) {
        if(Math.abs(x)>2.9||Math.abs(z)>2.4){x*=.93;z*=.93;}
        const key=x.toFixed(7)+','+z.toFixed(7);
        if(!indices.has(key)){indices.set(key,rv.length);rv.push([x,toitY(x,z),z]);}
        return indices.get(key);
      }
      const nl=loin?5:18,ne=loin?3:12;
      for(const s of [-1,1]) {
        for(let i=0;i<nl;i++) {
          const a=sommet(lerp(-.95,.95,i/nl),0),b=sommet(lerp(-.95,.95,(i+1)/nl),0);
          const c=sommet(lerp(-3,3,(i+1)/nl),s*2.5),d=sommet(lerp(-3,3,i/nl),s*2.5);
          const p=loin?palmes[2]:palmes[0];
          rf.push([a,b,c,0,p],[a,c,d,0,p]);
        }
        const pointe=sommet(s*.95,0);
        for(let i=0;i<ne;i++) {
          const a=sommet(s*3,lerp(-2.5,2.5,i/ne)),b=sommet(s*3,lerp(-2.5,2.5,(i+1)/ne));
          rf.push([pointe,a,b,0,loin?palmes[2]:palmes[0]]);
        }
      }
      coque(palmes[0],rv,rf,p=>Math.abs(p[0])>2||Math.abs(p[2])>2
        ?.035+.035*bruit(Math.floor((p[0]+3)*73+(p[2]+2.5)*127)):.22);

      function surPente(face,q,t) {
        return face<2 ? [lerp(-1,1,q)*lerp(.95,3,t),0,(face?1:-1)*2.5*t]
          : [(face===2?-1:1)*lerp(.95,3,t),0,lerp(-1,1,q)*2.5*t];
      }
      if(!loin) {
        function palme(face,q,debut,fin,largeur,biais,id) {
          const dessin=[[-largeur,0],[largeur,0],[biais,1],[biais*.4,.47]];
          const verts=dessin.map(([dx,dt],i)=>{
            const t=lerp(debut,fin,dt),qq=Math.max(.001,Math.min(.999,q+dx)),p=surPente(face,qq,t);
            p[1]=toitY(p[0],p[2])+.024+.046*bruit(id+53)+(i===3?.018+.024*bruit(id+67):0);
            return p;
          });
          tetra(palmes[1+Math.floor(bruit(id+117)*3)],verts);
        }
        for(let face=0;face<4;face++) for(let rang=0;rang<6;rang++) {
          const n=face<2?24+rang*6:8+rang*3,t0=.01+rang*.16;
          for(let j=0;j<n;j++) {
            const id=face*1000+rang*100+j,q=(j+.5+.7*(bruit(id+7)-.5)+(rang%2?.25:-.25))/n;
            const debut=Math.max(.006,t0+.11*(bruit(id+13)-.25)),fin=Math.min(1,debut+.20+.16*bruit(id));
            palme(face,q,debut,fin,(.50+.22*bruit(id+29))/n,.8*(bruit(id+41)-.5)/n,id);
          }
        }
        // Brins courts croisés entre les lits : aucun alignement de tuiles.
        for(let face=0;face<4;face++) for(let j=0;j<(face<2?40:24);j++) {
          const id=6000+face*100+j,q=.035+.93*bruit(id),t=.10+.72*bruit(id+23);
          palme(face,q,t,Math.min(1,t+.12+.10*bruit(id+37)),.008+.006*bruit(id+19),.022*(bruit(id+59)-.5),id);
        }
      }
      // Mèches séparées en rive : silhouettes brisées, pas de jupe rectangulaire.
      for(let face=0;face<4;face++) {
        const n=loin?(face<2?9:7):(face<2?48:40);
        for(let j=0;j<n;j++) {
          const q=(j+.5)/n,id=face*173+j,ta=.92+.04*bruit(id+11),tb=1;
          const largeur=(loin?.20:.40)+.09*bruit(id+37);
          const bout=q+.55*(bruit(id+61)-.5)/n;
          const a=surPente(face,q-largeur/n,ta),b=surPente(face,q+largeur/n,ta),c=surPente(face,bout,tb),d=surPente(face,bout,.996);
          a[1]=toitY(a[0],a[2])+.02;b[1]=toitY(b[0],b[2])+.02;
          c[1]=toitY(c[0],c[2])-(loin?.12:.20)-(loin?.09:.16)*bruit(id+31);d[1]=c[1]+.025;
          tetra(palmes[1+j%3],[a,b,c,d]);
        }
      }
      if(loin) tube(palmes[2],[[-1.13,4.24,0],[1.13,4.24,0]],.105,4);
      else {
        tube(palmes[2],[[-1.2,4.20,0],[-.9,4.24,.006],[-.4,4.23,-.008],
          [.1,4.245,.007],[.6,4.235,0],[1.2,4.19,-.006]],[.075,.102,.10,.106,.10,.07],8);
        // Faisceaux repliés par-dessus le faîtage, avec leurs bouts libres.
        for(let i=0;i<13;i++)for(const s of [-1,1]) {
          const x=-1.08+i*.18,id=8100+i*13+s,biais=.05*(bruit(id)-.5),h=4.35+.015*bruit(id+9);
          tetra(palmes[1+i%3],[[x-.12,h,0],[x+.12,h,0],
            [x+biais,toitY(x,s*.29)+.05,s*.29],[x,4.34+.012*bruit(id+21),s*.08]]);
        }
      }

      // Hamac creusé en double courbure, attaches en éventail sur les vrais poteaux.
      const hv=[],hf=[],longueur=loin?4:12,travers=loin?4:6;
      function hamac(t,v) {
        const largeur=.29+.71*(1-t*t);
        return [1.50+.40*t*t+.42*v*largeur,
          1.24+.66*t*t+.14*v*v*largeur+.013*Math.sin(3*PI*t)*Math.sin(PI*v),1.20*t];
      }
      for(let i=0;i<=longueur;i++)for(let j=0;j<=travers;j++)hv.push(hamac(lerp(-1,1,i/longueur),lerp(-1,1,j/travers)));
      for(let i=0;i<longueur;i++)for(let j=0;j<travers;j++) {
        const a=i*(travers+1)+j,b=a+1,c=b+travers+1,d=a+travers+1;
        const p=j===0||j===travers-1?bleu:ecru;
        hf.push([a,b,c,0,p],[a,c,d,0,p]);
      }
      coque(ecru,hv,hf,.008);
      for(const s of [-1,1]) {
        const ancrage=[2.18,2.30,s*1.67],n=loin?2:5;
        for(let j=0;j<n;j++) tube(cordes,[ancrage,hamac(s,lerp(-1,1,j/(n-1)))],.009,loin?3:5);
      }
      if(!loin) {
        for(const v of [-1,1]) {
          const pts=[];for(let i=0;i<=12;i++)pts.push(hamac(lerp(-1,1,i/12),v));
          tube(cordes,pts,.009,4);
        }
        // Ligatures verticales autour des assemblages (spires continues).
        for(const x of [-2.18,2.18])for(const z of [-1.67,1.67])for(let k=0;k<2;k++) {
          const pts=[];for(let j=0;j<=10;j++) {
            const a=j*2*PI/10;
            pts.push([x+.119*Math.cos(a),2.93+k*.025+.012*j/10,z+.119*Math.sin(a)]);
          }
          // Une hélice a deux extrémités distinctes ; section triangulaire fine.
          tube(cordes,pts,.008,3);
        }
      }

      // Deux lanternes à abat-jour ambré, avec capot et fil de suspension.
      for(const z of [-1.16,1.16]) {
        const x=2.14;
        tube(ambre,[[x,2.30,z],[x,2.47,z],[x,2.65,z]],[.073,.133,.080],loin?4:10);
        tube(metal,[[x,2.64,z],[x,2.75,z]],[.155,.035],loin?4:10);
        tube(cordes,[[x,2.75,z],[x,3.08,z]],.008,loin?3:5);
        if(!loin) {
          for(let i=0;i<6;i++) {
            const a=2*PI*i/6;
            tube(metal,[[x+.08*Math.cos(a),2.30,z+.08*Math.sin(a)],
              [x+.141*Math.cos(a),2.47,z+.141*Math.sin(a)],
              [x+.088*Math.cos(a),2.65,z+.088*Math.sin(a)]],.008,4);
          }
          for(const y of [2.32,2.63]) {
            const pts=[];for(let j=0;j<=12;j++){const a=j*2*PI/12;pts.push([x+.096*Math.cos(a),y+.004*j/12,z+.096*Math.sin(a)]);}
            tube(metal,pts,.009,3);
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
