(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos, exp=Math.exp, min=Math.min, max=Math.max, abs=Math.abs;
  const clamp=(x,a,b)=>max(a,min(b,x));
  function seed(x){
    if(typeof x==='number'&&Number.isFinite(x)) return x>>>0;
    if(typeof x==='string'){
      let h=2166136261;
      for(let i=0;i<x.length;i++) h=Math.imul(h^x.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 535;
  }
  function lisse(x){x=clamp(x,0,1);return x*x*(3-2*x);}
  // Un événement est sec au départ, puis résonne ; son attaque reste finie.
  function impulsion(t,attaque,decroissance){
    return t>0?min(1,t/attaque)*exp(-t/decroissance):0;
  }
  B.poste['passage-rapport-c']={
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const taux=Number.isFinite(o.taux)?Math.round(clamp(o.taux,8000,192000)):48000;
      const n=Math.round(.6*taux), gauche=new Float32Array(n),droite=new Float32Array(n);
      const force=Number.isFinite(o.force)?clamp(o.force,0,1):1;
      let s=(seed(o.graine)^Math.imul(seed(o.variante),0x9e3779b1))>>>0;
      function bruit(){s=(s+0x6d2b79f5)>>>0;let x=Math.imul(s^(s>>>15),1|s);x^=x+Math.imul(x^(x>>>7),61|x);return ((x^(x>>>14))>>>0)/2147483648-1;}
      // V6 quatre temps : trois combustions par tour, deux bancs légèrement déphasés.
      const avant=460+25*bruit(), apres=avant*(.755+.035*bruit());
      const coupure=.102+.009*bruit(), verrou=coupure+.048+.009*bruit();
      const pop=verrou+.028+.006*bruit(), reprise=verrou+.062;
      const dt=1/taux, fin=(n-1)*dt, aBas=1-exp(-TAU*240*dt), aHaut=1-exp(-TAU*2200*dt), aAir=1-exp(-TAU*4800*dt);
      const aDC=1-exp(-TAU*14*dt), retard=Math.max(1,Math.round(taux*.0017));
      const mem=new Float32Array(retard);
      let phase=TAU*bruit(), turbo=TAU*bruit(), bas=0,haut=0,air=0,dcG=0,dcD=0;
      let sommeG=0,sommeD=0, j=0;
      for(let i=0;i<n;i++){
        const t=i*dt;
        const chute=lisse((t-coupure)/.055), charge=1-.91*lisse((t-coupure)/.013)+.91*lisse((t-reprise)/.067);
        const f=avant+(apres-avant)*chute+42*lisse((t-reprise)/.35);
        phase+=TAU*f*dt;
        if(phase>2*TAU)phase-=2*TAU;
        // Harmoniques obtenues par récurrence, pas de dents de scie aliasées.
        const u=sin(phase),v=cos(phase),h2=2*u*v,h3=2*v*h2-u,h4=2*v*h3-h2,h5=2*v*h4-h3,h6=2*v*h5-h4;
        const blanc=bruit(), autre=bruit();
        bas+=aBas*(blanc-bas);haut+=aHaut*(blanc-haut);air+=aAir*(autre-air);
        const grain=haut-bas, siffle=air-bas*.35;
        turbo+=TAU*(1750+470*charge-220*chute)*dt;
        if(turbo>TAU)turbo-=TAU;
        const banc=sin(.5*phase);
        const bloc=(.225*u+.132*h2+.084*h3+.053*h4+.032*h5+.016*h6+.052*banc+.026*banc*h2)
          *(.16+.84*charge)*(1+.065*sin(TAU*23*t)+.06*bas);
        const souffle=(.082*grain+.009*sin(turbo)+.020*siffle)*(.45+.55*charge);
        const c=t-coupure;
        const debrayage=c>0&&c<.09?impulsion(c,.0015,.010)*(.14*grain+.07*sin(TAU*530*c)):0;
        // Jeu des crabots : deux chocs rapprochés, modes métalliques non harmoniques.
        const k=t-verrou, k2=k-.011;
        const boite=(k>0&&k<.095?impulsion(k,.00065,.014)*(.30*sin(TAU*1070*k)+.26*grain+.18*sin(TAU*2137*k))
          +impulsion(k,.0004,.0028)*(.26*(blanc-haut)+.12*sin(TAU*2960*k)):0)
          +(k2>0&&k2<.065?impulsion(k2,.0007,.009)*(.20*sin(TAU*734*k2)+.23*grain):0);
        // Détonation irrégulière : surpression grave, texture et résonance du tube.
        const p=t-pop, echo=p-.018;
        const bang=(p>0&&p<.18?impulsion(p,.0008,.027)*(.53*sin(TAU*(126*p-180*p*p))+.22*bas+.34*grain)
          +impulsion(p,.00045,.005)*(.31*(blanc-haut)+.13*sin(TAU*610*p)):0)
          +(echo>0&&echo<.11?impulsion(echo,.0015,.016)*(.15*sin(TAU*290*echo)+.15*grain):0);
        const rr=t-reprise;
        const repriseM=rr>0&&rr<.24?impulsion(rr,.008,.035)*(.10*h2+.07*grain+.075*sin(TAU*74*rr)):0;
        const mono=bloc+souffle+debrayage+repriseM;
        const diff=mem[j];mem[j]=bang+.42*boite;if(++j===retard)j=0;
        const lateral=.021*cos(.5*phase)*(.18+.82*charge)+.020*siffle;
        let g=mono+.97*boite+.68*bang+.18*diff+lateral;
        let d=mono+.69*boite+.95*bang+.22*diff-lateral;
        dcG+=aDC*(g-dcG);dcD+=aDC*(d-dcD);g-=dcG;d-=dcD;
        const bord=lisse(t/.012)*lisse((fin-t)/.032);
        gauche[i]=g*bord;droite[i]=d*bord;sommeG+=gauche[i];sommeD+=droite[i];
      }
      // Annulation exacte de la moyenne avec une fenêtre qui préserve les bords.
      const aire=n%2?n-1:n*(n-2)/(n-1);
      const moyenneG=sommeG/aire, moyenneD=sommeD/aire;
      let crete=0;
      for(let i=0;i<n;i++){
        const w=2*(1-abs(2*i/(n-1)-1));
        gauche[i]-=moyenneG*w;droite[i]-=moyenneD*w;
        crete=max(crete,abs(gauche[i]),abs(droite[i]));
      }
      const gain=force*min(1,.86/max(crete,1e-12));
      for(let i=0;i<n;i++){gauche[i]*=gain;droite[i]*=gain;}
      return {gauche,droite};
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
