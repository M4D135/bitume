(function(B){'use strict';B.poste=B.poste||{};
  // Nappes volumétriques : position = entrée de lumière, direction = propagation
  // (opposée à sunDirection), longueur et largeur (diamètre maximal) en mètres.
  // Le moteur applique un profil transversal doux et un fondu aux extrémités.
  const VIDE = Object.freeze({});
  const N = 14, MAILLE = 44, DEMI = MAILLE * .5, TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const nombre = (x, d) => Number.isFinite(x) ? x : d;
  function lisse(a, b, x) {
    const t = clamp((x-a)/(b-a), 0, 1);
    return t*t*(3-2*t);
  }
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0; i<g.length; i++) h = Math.imul(h ^ g.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function tirage(g, i) {
    let x = (g ^ Math.imul(i+1, 0x9e3779b1)) >>> 0;
    x = Math.imul(x ^ x>>>16, 0x21f0aaad);
    x = Math.imul(x ^ x>>>15, 0x735a2d97);
    return ((x ^ x>>>15) >>> 0) / 4294967296;
  }
  function creer() {
    // Une instance par vue. Le résultat est emprunté jusqu'au prochain calcul.
    // Toutes les allocations (y compris les deux vecteurs par nappe) sont ici.
    const nappes = [], donnees = new Float64Array(N*8);
    for (let i=0; i<N; i++) nappes.push({position:[0,0,0],direction:[0,-1,0],longueur:0,largeur:0,opacite:0});
    let precedent = -1;
    function preparer(g) {
      // Sept ouvertures irrégulières de la canopée, chacune avec un cœur et
      // une fuite adjacente. Le rang de luminosité reste stable dans le temps.
      for (let i=0; i<N; i++) {
        const k=i>>1, j=i*8, fuite=i&1, q=k*17;
        const x=(k%3+.16+.63*tirage(g,q))*MAILLE/3;
        const z=(Math.floor(k/3)+.19+.57*tirage(g,q+1))*MAILLE/3;
        const a=TAU*tirage(g,q+2), ecart=1.35+2.8*tirage(g,q+3);
        donnees[j]=x+fuite*ecart*Math.cos(a);
        donnees[j+1]=z+fuite*ecart*Math.sin(a);
        donnees[j+2]=7.8+5.4*tirage(g,q+4)+fuite*(tirage(g,q+5)-.5)*2;
        donnees[j+3]=fuite ? .42+1.05*tirage(g,q+7) : 1.15+1.95*tirage(g,q+6);
        donnees[j+4]=fuite?.020+.027*tirage(g,q+8):.060+.065*tirage(g,q+9);
        const phase=TAU*tirage(g,q+10+fuite);
        donnees[j+5]=Math.cos(phase); donnees[j+6]=Math.sin(phase);
        donnees[j+7]=.6+1.6*tirage(g,q+12+fuite);
      }
      precedent=g;
    }
    function calculer(o) {
      o=o||VIDE;
      const s=o.soleil, c=o.camera, p=c&&(c.pos||c.position||c);
      let sx=nombre(s&& (s[0]??s.x), .68), sy=nombre(s&&(s[1]??s.y), .34), sz=nombre(s&&(s[2]??s.z), -.65);
      let m=Math.max(Math.abs(sx),Math.abs(sy),Math.abs(sz));
      if (!(m>0)) {sx=.68;sy=.34;sz=-.65;m=.68;}
      sx/=m; sy/=m; sz/=m;
      const inv=1/Math.sqrt(sx*sx+sy*sy+sz*sz);
      sx*=inv;sy*=inv;sz*=inv;
      const cx=clamp(nombre(p&&(p[0]??p.x),0),-1e9,1e9), cz=clamp(nombre(p&&(p[2]??p.z),0),-1e9,1e9);
      const sol=clamp(nombre(c&&c.sol,0),-1e6,1e6);
      const cy=clamp(nombre(p&&(p[1]??p.y),sol+1.35),-1e6,1e6);
      let fx=1, fz=0;
      if(c&&Number.isFinite(c.yaw)) {fx=Math.sin(c.yaw);fz=-Math.cos(c.yaw);}
      const centreX=cx+fx*20+sx*17, centreZ=cz+fz*20+sz*17;
      const jour=lisse(.025,.19,sy)*(1-.68*lisse(.58,.93,sy));
      const g=graineEntiere(o.graine);
      if(g!==precedent) preparer(g);
      const t=nombre(o.temps,0)*.17, ct=Math.cos(t), st=Math.sin(t);
      for(let i=0;i<N;i++) {
        const j=i*8, n=nappes[i];
        // Recyclage spatial : au changement de maille l'opacité est déjà nulle.
        const dx=donnees[j]-centreX, dz=donnees[j+1]-centreZ;
        const x=dx-MAILLE*Math.round(dx/MAILLE), z=dz-MAILLE*Math.round(dz/MAILLE);
        const fondu=(1-lisse(DEMI-7,DEMI,Math.abs(x)))*(1-lisse(DEMI-7,DEMI,Math.abs(z)));
        const h=donnees[j+2], pied=donnees[j+7];
        const longueur=Math.min(46,(h-pied)/Math.max(.09,sy));
        const battement=ct*donnees[j+6]+st*donnees[j+5];
        // Le pied est ancré dans le décor ; le sommet suit seulement le soleil.
        n.position[0]=centreX+x+sx*longueur;
        n.position[1]=sol+h;
        n.position[2]=centreZ+z+sz*longueur;
        n.direction[0]=-sx;n.direction[1]=-sy;n.direction[2]=-sz;
        n.longueur=longueur;
        n.largeur=donnees[j+3]*(1+.045*battement);
        // Diffusion vers l’avant : le contre-jour est plus lumineux que les côtés.
        const mx=n.position[0]-cx-sx*longueur*.5, my=n.position[1]-cy-sy*longueur*.5;
        const mz=n.position[2]-cz-sz*longueur*.5;
        const dist2=mx*mx+my*my+mz*mz+1e-8, produit=mx*sx+my*sy+mz*sz;
        // Cosinus carré : une seule division, pas de racine ni d’exponentielle par nappe.
        const cos2=produit>0?produit*produit/dist2:0;
        const diffusion=.16+.84*lisse(.0256,.8281,cos2);
        const proche=lisse(64,324,dist2);
        n.opacite=donnees[j+4]*jour*fondu*diffusion*proche*(.94+.06*battement);
      }
      return nappes;
    }
    return {calculer};
  }
  const defaut=creer();
  B.poste['rayons-soleil-e']={creer,calculer:defaut.calculer};
})(globalThis.BITUME=globalThis.BITUME||{});
