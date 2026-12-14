(function(B){'use strict';B.poste=B.poste||{};
  // Voile de condensation blanc, en RGB linéaire non prémultiplié.
  // Coordonnées locales en pixels : origine haut gauche, y vers le bas.
  // Toute sortie structurée est allouée par creer ou fournie par l'appelant.
  const BLANC = Object.freeze([1,1,1]);
  const borne = (x,a,b) => Math.min(b,Math.max(a,x));
  const fini = (x,d) => Number.isFinite(x) ? x : d;
  const lisse = x => x*x*(3-2*x);
  const mix = (a,b,t) => a+(b-a)*t;

  function graineEntiere(g) {
    if (Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function hachage(x,y,g) {
    let h=Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca77)^g;
    h=Math.imul(h^(h>>>16),0x7feb352d);
    h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967295;
  }
  // Bruit de valeur continu : pas de texture, de grille visible ni de hasard
  // temporel. Chaque octave possède son sel indépendant.
  function bruit(x,y,g) {
    const i=Math.floor(x), j=Math.floor(y);
    const u=lisse(x-i), v=lisse(y-j);
    return mix(mix(hachage(i,j,g),hachage(i+1,j,g),u),
      mix(hachage(i,j+1,g),hachage(i+1,j+1,g),u),v);
  }
  function creer(options) {
    const o=options&&typeof options==='object'?options:{};
    const g=graineEntiere(o.graine);
    return Object.freeze({largeur:borne(fini(o.largeur,320),1,16384),
      hauteur:borne(fini(o.hauteur,180),1,16384),graine:g,
      grain:borne(fini(o.grain,1),0,1),condensation:borne(fini(o.condensation,1),0,1),
      couleur:BLANC,echantillon:{opacite:0,couleur:BLANC}});
  }
  // v normalisé, 0 en haut, 1 en bas ; extrémités exactes.
  function gradient(v) { return .4*borne(fini(v,0),0,1); }

  function opacite(z,x,y) {
    // Hors du panneau, aucune couverture. Les coins arrondis éventuels restent
    // sous le masque de géométrie du panneau hôte.
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>z.largeur||y>z.hauteur) return 0;
    const v=y/z.hauteur, a=gradient(v);
    if(v===0||v===1||(!z.grain&&!z.condensation)) return a;
    const g=z.graine;
    // Nuages de buée déformés et étirés verticalement, puis microcristaux.
    const p=bruit(x/54,y/43,g^0x23a17c9d);
    const q=bruit(x/18+1.75*p,y/24,g^0x6cb3a89f);
    const masque=lisse(borne((.60*p+.40*q-.28)/.48,0,1));
    const fin=bruit((.8*x+.6*y)/1.8,(.8*y-.6*x)/1.8,g^0x68bc21eb);
    const micro=bruit((x-.3*y)/3.6,(y+.3*x)/4.7,g^0x514b2a1d);
    const cristaux=lisse(borne((fin-.70)/.25,0,1))*masque;
    const modulation=z.condensation*(.031*(masque-.5)+.011*cristaux)
      +z.grain*.024*(.7*fin+.3*micro-.5);
    // Enveloppe nulle aux extrémités : ni bord opaque en haut, ni variation
    // de la couverture de 40 % au bas. Le fond reste lisible partout.
    return borne(a+4*v*(1-v)*(.78+.22*v)*modulation,0,.4);
  }
  function echantillonner(z,x,y,sortie) {
    const s=sortie||z.echantillon;
    s.opacite=opacite(z,x,y);
    s.couleur=BLANC;
    return s;
  }
  B.poste['frost-gradient']={creer,gradient,opacite,echantillonner};
})(globalThis.BITUME=globalThis.BITUME||{});
