(function(B){'use strict';B.poste=B.poste||{};
  // Champ de réfraction local, en mètres. Origine au dos du bloc moteur,
  // x négatif vers l'arrière, y vers le haut, z vers la droite.
  // Aucune fumée : seul le déplacement de l'image du fond est fourni.
  const TAU = 2*Math.PI;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const unite = v => Number.isFinite(v) ? borne(v, 0, 1) : 0;
  function doux(v) { v = borne(v, 0, 1); return v*v*(3-2*v); }
  function intensite(charge, chaleur) {
    // chaleur normalisée : 0 froid, 1 moteur chaud ; charge : 0 à 1.
    return doux((unite(chaleur)-.08)/.72)*(.14+.86*unite(charge));
  }
  function graineEntiere(g) {
    if (Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 154;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    let s = graineEntiere(o.graine);
    function hasard() {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    }
    const nb = o.niveau===1 ? 2 : 4;
    const colonnes = new Float64Array(nb*5);
    for (let i=0;i<nb;i++) {
      const j=i*5;
      colonnes[j]=((i+.5)/nb-.5)*.62+(hasard()-.5)*.065;
      colonnes[j+1]=.043+.040*hasard()+(nb===2?.050:0);
      colonnes[j+2]=hasard()*TAU;
      colonnes[j+3]=.75+.50*hasard();
      colonnes[j+4]=.72+.28*hasard();
    }
    // Sortie fournie par l'appelant : [dz,dy,poids] à partir de indice.
    // dz et dy sont les déplacements de l'arrière-plan, pas des particules.
    // Le poids 0..1 sert au masque de réfraction, sans multiplier une
    // deuxième fois les déplacements. Aucune allocation après creer().
    function echantillonner(x,y,z,temps,charge,chaleur,sortie,indice=0) {
      if (!sortie || !Number.isInteger(indice) || indice<0 || indice+2>=sortie.length) return sortie;
      const force=intensite(charge,chaleur);
      let dz=0, dy=0, poids=0;
      if (force>0 && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) &&
          Number.isFinite(temps) && x<0 && x> -1.5 && y>0 && y<1.4 && Math.abs(z)<.95) {
        const recul=-x, h=y/1.4;
        const enveloppe=force*doux(recul/.12)*doux((1.5-recul)/.55)*doux(y/.07)*doux((1.4-y)/.55);
        // Période commune longue et exacte (1024 s), sans saut de phase.
        const t=(temps%1024)*TAU/1024;
        for (let i=0;i<colonnes.length;i+=5) {
          const phase=colonnes[i+2], vitesse=colonnes[i+3];
          const a=phase+y*13*vitesse-recul*3-t*720;
          const b=phase*1.7+y*31+recul*8-t*1279;
          const centre=colonnes[i]*(1+.30*h)+.035*h*Math.sin(a)+.045*recul*Math.sin(phase*.85+y*11+recul*4-t*639);
          const largeur=colonnes[i+1]+.052*h+.026*recul;
          const q=(z-centre)/largeur;
          const pulsation=.84+.16*Math.sin(phase*3+y*7-recul*6-t*271);
          const masque=doux(1-Math.abs(q)/2.05)*colonnes[i+4]*pulsation;
          const c=phase*2.3+y*53+recul*11-t*2141;
          const vague=Math.sin(a+q*2.7)+.33*Math.sin(b-q*3.1)+.13*Math.sin(c+q*4.4);
          const ondulation=Math.cos(b+q*1.9)+.25*Math.sin(a*2-q*2)+.12*Math.cos(c-q*2.2);
          dz+=masque*vague;
          dy+=masque*ondulation;
          poids+=masque*(1-poids);
        }
        const bord=doux((.95-Math.abs(z))/.15)*(1-.24*h);
        poids=borne(poids,0,1)*enveloppe*bord;
        dz=dz/(1+.38*Math.abs(dz))*.011*enveloppe*bord;
        dy=dy/(1+.38*Math.abs(dy))*.0036*enveloppe*bord;
      }
      sortie[indice]=dz; sortie[indice+1]=dy; sortie[indice+2]=poids;
      return sortie;
    }
    return Object.freeze({echantillonner,intensite});
  }
  B.poste['reflux-chaleur']={creer,intensite};
})(globalThis.BITUME=globalThis.BITUME||{});
