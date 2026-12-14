(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const sin=Math.sin, exp=Math.exp, cos=Math.cos, min=Math.min, max=Math.max, abs=Math.abs;
  const clamp=(x,a,b)=>max(a,min(b,x));
  function entier(x,defaut){
    if(typeof x==='number'&&Number.isFinite(x))return x>>>0;
    if(typeof x==='string'){
      let h=2166136261;
      for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);
      return h>>>0;
    }
    return defaut;
  }
  // Enveloppe bornée, à pente nulle aux deux extrémités : aucun clic.
  function enveloppe(t,duree,attaque,relache){
    if(t<=0||t>=duree)return 0;
    const u=min(1,t/attaque,(duree-t)/relache);
    return .5-.5*cos(Math.PI*u);
  }
  B.poste['son-modal-close']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=typeof o.taux==='number'&&Number.isFinite(o.taux)&&o.taux>0
      ?clamp(Math.round(o.taux),8000,192000):48000;
    const force=typeof o.force==='number'&&Number.isFinite(o.force)?clamp(o.force,0,1):.8;
    const n=Math.round(taux*.25), gauche=new Float32Array(n), droite=new Float32Array(n);
    if(!force)return {gauche,droite};
    let etat=entier(o.graine,125);
    function tirage(){
      etat=(etat+0x6d2b79f5)>>>0;
      let t=Math.imul(etat^(etat>>>15),1|etat);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    }
    // La seconde note monte d'une tierce majeure tempérée, avec recouvrement.
    const variante=entier(o.variante,0)%3;
    const f0=[440,466.163761518,415.30469758][variante];
    const f1=f0*1.2599210498948732;
    const phase0=(tirage()-.5)*.24,phase1=(tirage()-.5)*.24;
    const brillant=.16+.045*tirage(), pan=.07+.025*tirage();
    const fin=(n-1)/taux, depart=.078;
    let sommeG=0,sommeD=0;
    for(let i=1;i<n-1;i++){
      const t=i/taux, u=t-depart;
      const e0=enveloppe(t,.139,.007,.030);
      const e1=enveloppe(u,fin-depart,.007,.030);
      const a=TAU*f0*t+phase0,b=TAU*f1*u+phase1;
      // Harmoniques courtes, corps sinusoïdal chaud. Aucun délai ni réverbération.
      const v0=e0?e0*exp(-t*7)*(sin(a)+brillant*exp(-t*23)*sin(2*a)+.035*exp(-t*32)*sin(3*a)):0;
      const v1=e1?e1*exp(-u*4.5)*(sin(b)+brillant*exp(-u*23)*sin(2*b)+.035*exp(-u*32)*sin(3*b)):0;
      gauche[i]=force*.40*((1+pan)*.90*v0+(1-pan)*v1);
      droite[i]=force*.40*((1-pan)*.90*v0+(1+pan)*v1);
      sommeG+=gauche[i];sommeD+=droite[i];
    }
    // Retrait de la composante continue par une fenêtre douce, sans toucher aux bords.
    const dcG=2*sommeG/(n-1),dcD=2*sommeD/(n-1);
    let crete=0;
    for(let i=1;i<n-1;i++){
      const w=.5-.5*cos(TAU*i/(n-1));
      gauche[i]-=dcG*w;droite[i]-=dcD*w;
      crete=max(crete,abs(gauche[i]),abs(droite[i]));
    }
    if(crete>.86){const gain=.86/crete;for(let i=1;i<n-1;i++){gauche[i]*=gain;droite[i]*=gain;}}
    return {gauche,droite};
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
