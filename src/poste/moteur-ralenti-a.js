(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, DUREE=4;
  function entier(v,defaut){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return defaut;
  }
  function tirage(g){
    let s=g>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Réponse impulsionnelle d'une tubulure : front de pression, résonances
  // graves du collecteur et modes plus courts de l'échappement métallique.
  function pot(taux,banc,retard){
    const n=Math.ceil(taux*(retard?.073:.086)), a=new Float32Array(n);
    const f=banc?[79,137,248,438,811]:[71,128,223,397,739];
    const poids=retard?[.75,.41,.25,.13,.055]:[.59,.48,.38,.26,.13];
    const amort=[.043,.026,.016,.010,.0055];
    for(let i=0;i<n;i++){
      const t=i/taux, u=i/(n-1);
      let x=0;
      for(let j=0;j<f.length;j++)x+=poids[j]*Math.exp(-t/amort[j])*Math.sin(TAU*f[j]*t);
      x+=(retard?.16:.40)*(Math.exp(-t/.0031)-Math.exp(-t/.00047));
      // Attaque de pression sans marche et extinction douce avant la fin.
      a[i]=x*(1-Math.exp(-t/.00024))*(1-u*u)*(1-u*u);
    }
    return a;
  }
  // Dépôt circulaire avec retard fractionnaire : les échappements de la
  // dernière explosion se poursuivent réellement au début de la boucle.
  function deposer(g,d,onde,position,volume,pan){
    const n=g.length, debut=Math.floor(position), frac=position-debut;
    let i=((debut%n)+n)%n, prec=0;
    const vg=volume*(1-pan),vd=volume*(1+pan);
    for(let k=0;k<=onde.length;k++){
      const actuel=k<onde.length?onde[k]:0;
      const x=actuel*(1-frac)+prec*frac;
      g[i]+=vg*x;d[i]+=vd*x;prec=actuel;
      if(++i===n)i=0;
    }
  }
  B.poste['moteur-ralenti-a']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)&&o.taux>0?Math.max(4000,Math.min(192000,Math.round(o.taux))):48000;
    const force=Number.isFinite(o.force)?Math.max(0,Math.min(1,o.force)):1;
    const n=taux*DUREE,gauche=new Float32Array(n),droite=new Float32Array(n);
    if(!force)return {gauche,droite};
    const graine=entier(o.graine,46)^Math.imul(entier(o.variante,0),0x9e3779b1);
    const r=tirage(graine), bruit=tirage(graine^0x51c4ad83);
    const pots=[pot(taux,0,false),pot(taux,1,false)];
    const renvois=[pot(taux,0,true),pot(taux,1,true)];
    // 44 cycles de 720 degrés en quatre secondes : 1320 tr/min, 264
    // combustions. Deux bancs de trois cylindres, pas de métronome parfait.
    const cycles=43+Math.floor(r()*3), tirs=cycles*6;
    const phase=r()*TAU, phase2=r()*TAU, phase3=r()*TAU;
    const avance=[-.0012,.0007,-.0004,.0011,-.0008,.0006];
    const cylindres=[1,.85,1.07,.91,.98,.89];
    for(let k=0;k<tirs;k++){
      const b=k%2, c=k%6, t=k*DUREE/tirs;
      const p=TAU*t/DUREE;
      const inst=t+.010*Math.sin(2*p+phase)+.0035*Math.sin(5*p+phase2)+avance[c]+.0024*(r()-.5);
      const charge=.79+.15*Math.sin(3*p+phase3)+.10*Math.sin(7*p+phase2);
      const volume=cylindres[c]*charge*(.67+.55*r());
      deposer(gauche,droite,pots[b],inst*taux,volume,b?.17:-.17);
      // Imbrûlés occasionnels, petits renvois mous dans la ligne chaude ;
      // le risque augmente pendant les creux du ralenti.
      if(r()<.07+.45*Math.max(0,.82-charge)){
        const delai=.008+.026*r(), v=volume*(.16+.30*r());
        deposer(gauche,droite,renvois[b],(inst+delai)*taux,v,b?.23:-.23);
        if(charge<.74&&r()<.36)deposer(gauche,droite,renvois[1-b],(inst+delai+.013+.014*r())*taux,.35*v,b?-.18:.18);
      }
    }
    // Souffle des gaz à travers les turbines, et bruit de mécanique amorti.
    // Filtres cycliques : premier tour de chauffe, second tour audible,
    // avec exactement la même séquence de bruit (aucune couture artificielle).
    const seed=entier(graine,0)^0x4ab79d25;
    const a=1-Math.exp(-TAU*85/taux), b=1-Math.exp(-TAU*390/taux);
    const c=1-Math.exp(-TAU*1700/taux), e=1-Math.exp(-TAU*3700/taux);
    let bas=0,mil=0,haut=0,air=0,lateral=0,large=0;
    const pas=TAU/n, decal=bruit()*TAU;
    const ordreTurbo=Math.min(94,Math.floor(taux*.43*DUREE/cycles));
    for(let tour=0;tour<2;tour++){
      const noise=tirage(seed);
      for(let i=0;i<n;i++){
        const x=2*noise()-1,y=2*noise()-1;
        bas+=a*(x-bas);mil+=b*(x-mil);haut+=c*(x-haut);air+=e*(x-air);
        lateral+=c*(y-lateral);large+=b*(y-large);
        if(tour===0)continue;
        const p=i*pas;
        const q=cycles*(p-TAU/DUREE*(.010*Math.sin(2*p+phase)+.0035*Math.sin(5*p+phase2)));
        const respiration=.68+.25*Math.sin(3*p+phase3)+.07*Math.sin(7*p+phase2);
        const pulsation=.78+.22*Math.sin(6*q+.6);
        const mecanique=.065*Math.sin(2*q)+.035*Math.sin(4*q+.5)+.022*Math.sin(12*q+.3);
        const souffle=respiration*(.48*(mil-bas)+pulsation*(.23*(haut-mil)+.11*(air-haut)));
        const turbine=.012*Math.sin(ordreTurbo*cycles*p+.4*Math.sin(2*p+decal));
        const stereo=.075*(lateral-large);
        gauche[i]+=mecanique+souffle+turbine+stereo;
        droite[i]+=mecanique+souffle+turbine-stereo;
      }
    }
    // Suppression de la moyenne et gain commun aux deux canaux.
    let mg=0,md=0;
    for(let i=0;i<n;i++){mg+=gauche[i];md+=droite[i];}
    mg/=n;md/=n;
    let pic=0;
    for(let i=0;i<n;i++)pic=Math.max(pic,Math.abs(gauche[i]-mg),Math.abs(droite[i]-md));
    const gain=.78*force/Math.max(pic,1e-12);
    for(let i=0;i<n;i++){gauche[i]=(gauche[i]-mg)*gain;droite[i]=(droite[i]-md)*gain;}
    return {gauche,droite};
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
