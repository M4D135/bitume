(function(B){'use strict';B.poste=B.poste||{};
  // Pixels logiques, origine au centre du panneau, x droite, y bas.
  // Inclinaisons en radians : rotation Y, puis X, projection orthographique.
  // Le rayon de flou 12 correspond à un noyau gaussien d'écart type 6 px.
  const FL=12, OP=.3, DEC=4, SIG=FL/2, PORTEE=5*SIG;
  const COULEUR=Object.freeze([.029,.026,.023]); // graphite chaud, RGB linéaire
  const NOEUDS=Object.freeze([-.9602898564975363,-.7966664774136267,-.5255324099163290,-.1834346424956498,.1834346424956498,.5255324099163290,.7966664774136267,.9602898564975363]);
  const POIDS=Object.freeze([.1012285362903763,.2223810344533745,.3137066458778873,.3626837833783620,.3626837833783620,.3137066458778873,.2223810344533745,.1012285362903763]);
  const nombre=(v,d)=>Number.isFinite(v)?v:d;
  const angle=v=>Math.max(-Math.PI*5/12,Math.min(Math.PI*5/12,nombre(v,0)));

  // Ecrit uniquement dans le tampon fourni par creer, sans allocation.
  // La silhouette suit les deux axes ; le vecteur d'ombre reste long de 4 px.
  function calculer(e,inclinaisonX=0,inclinaisonY=0){
    const ax=angle(inclinaisonX), ay=angle(inclinaisonY);
    const sx=Math.sin(ax), sy=Math.sin(ay);
    e.cosX=Math.cos(ax); e.cosY=Math.cos(ay); e.cisaillement=sx*sy;
    const dx=-sy, dy=1+.5*sx, norme=Math.hypot(dx,dy);
    e.decalageX=DEC*dx/norme; e.decalageY=DEC*dy/norme;
    e.demiLargeur=e.largeur*.5*e.cosY;
    e.demiHauteur=e.hauteur*.5*e.cosX+Math.abs(e.cisaillement)*e.largeur*.5;
    return e;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const largeur=Math.max(1,Math.min(1e6,nombre(o.largeur,200)));
    const hauteur=Math.max(1,Math.min(1e6,nombre(o.hauteur,120)));
    const rayon=Math.max(0,Math.min(largeur/2,hauteur/2,nombre(o.rayon,6)));
    return calculer({largeur,hauteur,rayon,flou:FL,opacite:OP,couleur:COULEUR,cosX:1,cosY:1,cisaillement:0,decalageX:0,decalageY:DEC,demiLargeur:0,demiHauteur:0},o.inclinaisonX,o.inclinaisonY);
  }

  // CDF de la normale standard (erreur absolue < 8e-8).
  function cdf(x){
    const t=1/(1+.2316419*Math.abs(x));
    const p=.3989422804014327*Math.exp(-.5*x*x)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
    return x>=0?1-p:p;
  }
  function integrer(e,x,y,a,b){
    if(b<=a)return 0;
    const hw=e.largeur/2,hh=e.hauteur/2,r=e.rayon;
    // En l'absence de cisaillement le coeur rectangulaire est analytique.
    if(e.cisaillement===0&&a>=-(hw-r)*e.cosY&&b<=(hw-r)*e.cosY){
      const h=hh*e.cosX;
      return (cdf((b-x)/SIG)-cdf((a-x)/SIG))*(cdf((y+h)/SIG)-cdf((y-h)/SIG));
    }
    let total=0;
    // Petits intervalles, notamment aux coins : pas de facettes ou de bandes.
    for(let debut=a;debut<b;){
      const fin=Math.min(b,debut+2*SIG),m=(debut+fin)*.5,h=(fin-debut)*.5;
      let somme=0;
      for(let i=0;i<8;i++){
        const p=m+h*NOEUDS[i],u=p/e.cosY,d=Math.max(0,Math.abs(u)-hw+r);
        const hauteur=(hh-r+Math.sqrt(Math.max(0,r*r-d*d)))*e.cosX;
        const milieu=e.cisaillement*u,t=(p-x)/SIG;
        const masse=cdf((y-milieu+hauteur)/SIG)-cdf((y-milieu-hauteur)/SIG);
        somme+=POIDS[i]*Math.exp(-.5*t*t)*masse;
      }
      total+=somme*h*.3989422804014327/SIG;
      debut=fin;
    }
    return total;
  }

  // Echantillon pur : alpha non prémultiplié, à composer en espace linéaire.
  // Convolution dans l'espace écran (pas dans les axes comprimés du panneau).
  // Le noyau est tronqué à cinq sigma ; l'erreur de queue est imperceptible.
  function echantillonner(e,x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return 0;
    x-=e.decalageX;y-=e.decalageY;
    const hw=e.demiLargeur;
    if(Math.abs(x)>hw+PORTEE||Math.abs(y)>e.demiHauteur+PORTEE)return 0;
    const a=Math.max(-hw,x-PORTEE),b=Math.min(hw,x+PORTEE);
    const coin=(e.largeur/2-e.rayon)*e.cosY;
    const c=Math.max(a,Math.min(b,-coin)),d=Math.max(c,Math.min(b,coin));
    const masse=integrer(e,x,y,a,c)+integrer(e,x,y,c,d)+integrer(e,x,y,d,b);
    return OP*Math.max(0,Math.min(1,masse));
  }
  B.poste['ombre-portee']={creer,calculer,echantillonner};
})(globalThis.BITUME=globalThis.BITUME||{});
