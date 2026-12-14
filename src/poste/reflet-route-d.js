(function(B){'use strict';B.poste=B.poste||{};
  // Enrobé ancien : x dans le sens du roulage, z transversal, en mètres.
  // mouille, film et rugosite sont des coefficients linéaires dans [0,1].
  // film = continuité optique de l'eau (pas une profondeur en mètres).
  const borne = t => t < 0 ? 0 : t > 1 ? 1 : t;
  const lisse = t => { t = borne(t); return t*t*(3-2*t); };
  const coord = t => Number.isFinite(t) ? Math.max(-1e8,Math.min(1e8,t)) : 0;
  const humidite = t => Number.isFinite(t) ? borne(t) : 0;
  const mix = (a,b,t) => a+(b-a)*t;

  function h(i,j,s) {
    let n = Math.imul(i,0x1b873593)^Math.imul(j,0x85ebca6b)^s;
    n = Math.imul(n^(n>>>16),0x7feb352d);
    n = Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967295;
  }
  // Bruit de valeur C1, sans tables, sans sinus périodiques ni allocations.
  function bruit(x,z,s) {
    const i=Math.floor(x), j=Math.floor(z);
    let u=x-i,v=z-j;
    u=u*u*(3-2*u); v=v*v*(3-2*v);
    return mix(mix(h(i,j,s),h(i+1,j,s),u),
               mix(h(i,j+1,s),h(i+1,j+1,s),u),v);
  }
  function grain(x,z) { return bruit(x*35.7+z*13.9,z*39.4-x*15.3,0x3e91); }
  function eau(x,z,m,g) {
    // Ornières longitudinales discrètes, déformées par des réparations et
    // des poches de drainage ; la trame ne suit aucune voie peinte fixe.
    const nappe=bruit(x*.23,z*.43,0x8195);
    const reprise=bruit(x*.73,z*1.17,0x4ab3);
    const trace=bruit(x*.31+.55*reprise,z*3.65+1.75*nappe,0x638d);
    const eclats=bruit(x*2.9+z*.83,z*5.2-x*.43,0x95c1);
    const retention=.32*nappe+.20*reprise+.28*trace+.20*eclats;
    const couverture=lisse((m-(.68-.72*retention))/.43);
    const drainage=.04+.96*lisse((retention-.29)/.29);
    // Les cuvettes profondes noient les gravillons ; ailleurs les sommets
    // émergent et morcellent le reflet. g élevé représente les microcreux.
    const affleurement=1-lisse((retention-.50)/.25);
    const micro=1-(.12+.27*affleurement)*(1-lisse((g-.10)/.75));
    return couverture*drainage*micro*(.55+.45*m);
  }
  function film(x,z,mouille) {
    const m=humidite(mouille);
    if(m===0)return 0;
    x=coord(x); z=coord(z);
    return eau(x,z,m,grain(x,z));
  }
  function rugosite(x,z,mouille) {
    const m=humidite(mouille);
    x=coord(x); z=coord(z);
    const g=grain(x,z);
    const sec=.70+.19*(1-g);
    if(m===0)return sec;
    const f=eau(x,z,m,g);
    // Les aspérités dépassent même sous le film. La poussière humide
    // assombrit sans transformer toutes les reprises en miroir parfait.
    return mix(sec-.07*m,.085+.17*(1-g)*(1-.65*f),f);
  }
  B.poste['reflet-route-d']={rugosite,film};
})(globalThis.BITUME=globalThis.BITUME||{});
