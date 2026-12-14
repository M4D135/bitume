(function(B){'use strict';B.poste=B.poste||{};
  // Brume en espace monde (mètres, secondes), y relatif au sol local.
  // Deux nappes de condensation et un voile plus haute, sans carte ni état.
  const clamp = v => Math.max(0, Math.min(1, v));
  const lisse = v => v*v*(3-2*v);
  const seuil = (a,b,v) => lisse(clamp((v-a)/(b-a)));
  const mix = (a,b,t) => a+(b-a)*t;
  const fini = v => Number.isFinite(v) ? v : 0;
  function hash(x,y,z){
    let h = Math.imul(x,0x632be5ab)^Math.imul(y,0x85157af5)^Math.imul(z,0x9e3779b1);
    h = Math.imul(h^(h>>>16),0x7feb352d);
    h = Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967295;
  }
  // Bruit de valeur tridimensionnel C1 : aucune couture aux cellules.
  function bruit(x,y,z){
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
    const u=lisse(x-i),v=lisse(y-j),w=lisse(z-k);
    const a=mix(hash(i,j,k),hash(i+1,j,k),u);
    const b=mix(hash(i,j+1,k),hash(i+1,j+1,k),u);
    const c=mix(hash(i,j,k+1),hash(i+1,j,k+1),u);
    const d=mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u);
    return mix(mix(a,b,v),mix(c,d,v),w);
  }
  function densite(x,y,z,temps){
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||y<0||y>=4) return 0;
    const t=fini(temps);
    // Advection lente, sans pulsation globale, le détail suit la nappe.
    const X=x-.26*t,Z=z-.095*t;
    if(!Number.isFinite(X)||!Number.isFinite(Z)) return 0;
    const relief=bruit(X*.054,3.8,Z*.074);
    const ride=bruit(X*.098+12,1.3,Z*.19-3);
    const poche=bruit(X*.083+9,y*.31+1,Z*.115-8+(ride-.5)*.8);
    const pli=bruit(X*.17+4,y*.63+7,Z*.29+12);
    const grain=bruit(X*.51-5,y*1.35+2,Z*.73+3);
    const sol=.16+.62*relief+.32*(ride-.5);
    const ep=.21+.31*poche;
    const h=(y-sol)/ep;
    const bas=Math.exp(-h*h*.72);
    const haut=.80+1.10*relief+.49*(ride-.5);
    const q=(y-haut)/(.40+.24*poche);
    const ruban=Math.exp(-q*q*1.1);
    const masse=seuil(.28,.78,.62*poche+.38*pli);
    const effile=seuil(.30,.87,.56*pli+.30*grain+.14*ride);
    const voile=(1-seuil(.55,3.8,y))*(.004+.022*relief);
    const bord=seuil(0,.12,y)*(1-seuil(2.4,4,y));
    return clamp(bord*(voile+bas*(.021+.26*masse)*(.73+.27*grain)+ruban*.10*effile));
  }
  // Profondeur = distance traversée en mètres. Soleil = éclairement local
  // normalisé (0 sous les arbres, 1 au soleil). Un vecteur solaire xyz est
  // aussi accepté : sa composante verticale normalisée sert de repli.
  // Palette immuable préparée au chargement : aucun objet créé par appel.
  const ND=128, NS=64, palette=[];
  for(let d=0;d<=ND;d++){
    const p=d/ND;
    for(let s=0;s<=NS;s++){
      const l=lisse(s/NS);
      palette.push(Object.freeze([
        mix(mix(.148,.32,p),mix(.72,.60,p),l),
        mix(mix(.126,.27,p),mix(.42,.43,p),l),
        mix(mix(.097,.205,p),mix(.15,.26,p),l)
      ]));
    }
  }
  Object.freeze(palette);
  function couleur(profondeur,soleil){
    const p=1-Math.exp(-Math.max(0,fini(profondeur))*.035);
    let s=fini(soleil);
    if(soleil===true) s=1;
    else if(soleil&&typeof soleil==='object'){
      const x=fini(soleil[0]),y=fini(soleil[1]),z=fini(soleil[2]);
      const n=Math.hypot(x,y,z);
      s=n>0?clamp(.24+1.35*y/n):0;
    }
    return palette[Math.round(p*ND)*(NS+1)+Math.round(clamp(s)*NS)];
  }
  B.poste['brume-sousbois-c']={densite,couleur};
})(globalThis.BITUME=globalThis.BITUME||{});
