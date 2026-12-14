(function(B){'use strict';B.poste=B.poste||{};
  // Directions monde (x avant, y haut, z droite), RGB linéaire [0,1].
  // Brume d'aérosols, lumière rasante et stratocumulus sans texture ni couture.
  const sat = x => Math.max(0, Math.min(1, x));
  const lerp = (a,b,t) => a+(b-a)*t;
  function doux(a,b,x) { const t=sat((x-a)/(b-a)); return t*t*(3-2*t); }
  function quint(t) { return t*t*t*(t*(t*6-15)+10); }
  function grain(x,z) {
    let h=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^0x3c6ef372;
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    return ((h^(h>>>16))>>>0)/4294967295;
  }
  function bruit(x,z) {
    const i=Math.floor(x), j=Math.floor(z), u=quint(x-i), v=quint(z-j);
    return lerp(lerp(grain(i,j),grain(i+1,j),u),
      lerp(grain(i,j+1),grain(i+1,j+1),u),v);
  }
  // Normalisation robuste, même pour les vecteurs non unitaires très grands.
  const fini=x=>typeof x==='number'&&Number.isFinite(x)?x:0;
  function couleur(direction,soleil,couverture,sortie) {
    let x=fini(direction&&direction[0]), y=fini(direction&&direction[1]), z=fini(direction&&direction[2]);
    let m=Math.max(Math.abs(x),Math.abs(y),Math.abs(z));
    if(m>0) { x/=m; y/=m; z/=m; m=1/Math.sqrt(x*x+y*y+z*z); x*=m; y*=m; z*=m; }
    else { x=1; y=0; z=0; }
    let sx=fini(soleil&&soleil[0]), sy=fini(soleil&&soleil[1]), sz=fini(soleil&&soleil[2]);
    m=Math.max(Math.abs(sx),Math.abs(sy),Math.abs(sz));
    if(m>0) { sx/=m; sy/=m; sz/=m; m=1/Math.sqrt(sx*sx+sy*sy+sz*sz); sx*=m; sy*=m; sz*=m; }
    else { sx=.985; sy=.173; sz=0; m=1/Math.hypot(sx,sy); sx*=m; sy*=m; }
    const c=typeof couverture==='number'&&Number.isFinite(couverture)?sat(couverture):.45;
    const h=sat(y), mu=Math.max(-1,Math.min(1,x*sx+y*sy+z*sz));
    const haut=1-Math.pow(1-h,2.1), horizon=Math.exp(-h*7.0);
    const bas=1-doux(.06,.68,sy), nuit=doux(-.27,-.015,sy);
    const az=Math.pow(sat((mu+1)*.5),3.4), aur=Math.exp(-7*(1-mu));
    // La lumière circumsolaire blanchit le miel, l'autre côté reste terreux.
    let r=lerp(.50,.105,haut)+horizon*az*.19+aur*.31;
    let v=lerp(.275,.093,haut)+horizon*az*.17+aur*.29;
    let b=lerp(.112,.088,haut)+horizon*az*.12+aur*.25;
    r+=bas*horizon*.055; v-=bas*horizon*.018; b-=bas*horizon*.013;
    // Projection cartésienne sur une couche basse : pas de joint d'azimut,
    // pas de singularité à l'horizon. La brume masque le plan très lointain.
    if(c>0 && y>0 && y<.67) {
      const p=1/(h+.17), u=x*p*3.0+12.3, w=z*p*3.0-7.8;
      const a=u+.66*(bruit(u*.65+4,w*.65)-.5), d=w+.66*(bruit(u*.65,w*.65+8)-.5);
      const base=bruit(a,d), detail=bruit(a*4.11-7,d*4.11+5);
      const n=.47*base+.27*bruit(a*2.03+13,d*2.03-9)+
        .16*detail+.07*bruit(a*8.15+1,d*8.15-3)+.03*bruit(a*16.3-7,d*16.3+12);
      const seuil=lerp(.78,.28,c), ep=doux(seuil-.065,seuil+.13,n);
      const bande=doux(.012,.065,h)*(1-doux(.34,.67,h));
      const alpha=ep*bande*doux(0,.15,c)*.89;
      // Bord éclairé, coeur chargé de poussière humide ; contraste sans noir.
      const amont=bruit(a+sx*.16,d+sz*.16);
      const ecl=sat(.43+(base-amont)*1.8+.40*az-.24*ep+.20*(detail-.5));
      const lisiere=aur*(1-ep)*.30, lointain=.32*Math.exp(-h*12);
      const cr=lerp(lerp(.11,.88,ecl)+lisiere,r,lointain);
      const cv=lerp(lerp(.085,.62,ecl)+lisiere*.81,v,lointain);
      const cb=lerp(lerp(.068,.36,ecl)+lisiere*.58,b,lointain);
      r=lerp(r,cr,alpha); v=lerp(v,cv,alpha); b=lerp(b,cb,alpha);
    }
    // Voile humide de la couverture, discret au-dessus des nuages.
    const voile=c*.12*(1-horizon); r=lerp(r,.19,voile); v=lerp(v,.17,voile); b=lerp(b,.15,voile);
    // Prolongement continu sous l'horizon ; le terrain doit l'occulter.
    const sol=doux(0,.28,-y);
    r=lerp(r,.075,sol); v=lerp(v,.060,sol); b=lerp(b,.046,sol);
    // Le quatrième argument facultatif évite toute allocation en boucle.
    const out=sortie||[0,0,0];
    out[0]=sat(lerp(.025,r,nuit)); out[1]=sat(lerp(.027,v,nuit)); out[2]=sat(lerp(.032,b,nuit));
    return out;
  }
  // Chaque instance possède un tampon indépendant, à consommer avant le prochain appel.
  function creer() {
    const rgb=[0,0,0];
    return {couleur(direction,soleil,couverture){return couleur(direction,soleil,couverture,rgb);}};
  }
  B.poste['ciel-couchant-d']={couleur,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
