(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  function entier(v,repli){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return repli;
  }
  function alea(g){
    let s=g>>>0;
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function borne(v,a,b){return Math.max(a,Math.min(b,v));}
  // Réponse impulsionnelle de la ligne : attaque arrondie, gaz sous pression,
  // modes des collecteurs et décroissance naturelle. Deux voix séparées.
  function tuyau(taux,accord,secondaire){
    const n=Math.ceil(taux*(secondaire?.072:.056)),a=new Float32Array(n);
    for(let i=0;i<n;i++){
      const t=i/taux,u=t/(n/taux),fin=(1-u*u)**2;
      const attaque=1-Math.exp(-t*(secondaire?440:1750));
      const grave=Math.exp(-t*(secondaire?32:61))*Math.sin(TAU*(secondaire?49:87)*accord*t);
      const corps=.57*Math.exp(-t*82)*Math.sin(TAU*154*accord*t+.35);
      const tube=.37*Math.exp(-t*137)*Math.sin(TAU*241*accord*t+.7);
      const claquement=.39*borne((taux*.45-610*accord)/300,0,1)*Math.exp(-t*390)*Math.sin(TAU*610*accord*t);
      const grain=.20*borne((taux*.45-1350*accord)/600,0,1)*Math.exp(-t*580)*Math.sin(TAU*1350*accord*t+.4);
      a[i]=attaque*fin*(grave+corps+tube+claquement+grain);
    }
    return a;
  }
  // Addition fractionnaire sur un anneau : même les queues franchissant la
  // fin du tampon sont conservées. Pas de fondu qui étoufferait le moteur.
  function poser(a,onde,pos,amp){
    const n=a.length,b=Math.floor(pos),f=pos-b;
    let k=((b%n)+n)%n,prec=0;
    const direct=amp*(1-f),retard=amp*f;
    for(let i=0;i<onde.length;i++){
      const v=onde[i];a[k]+=v*direct+prec*retard;prec=v;
      if(++k===n)k=0;
    }
    a[k]+=prec*retard;
  }
  B.poste['moteur-ralenti-c']={creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)?Math.round(borne(o.taux,1000,192000)):48000;
    const force=Number.isFinite(o.force)?borne(o.force,0,1):.75;
    const variante=entier(o.variante,0),graine=entier(o.graine,533)^Math.imul(variante,0x9e3779b1);
    const n=taux*4,gauche=new Float32Array(n),droite=new Float32Array(n);
    if(force===0)return {gauche,droite};
    const r=alea(graine),accord=.94+.12*r(),phase=r()*TAU;
    const a=tuyau(taux,accord,false),b=tuyau(taux,accord*.965,false),g=tuyau(taux,accord*.94,true);
    const cylindres=[1,.85,1.08,.93,.91,1.02];
    // 52 cycles complets à quatre temps en 4 s : 1560 tr/min en moyenne,
    // 312 combustions. L'ordre des bancs et les écarts sont cycliques.
    for(let i=0;i<312;i++){
      const p=TAU*i/312,c=i%6,bank=i%2;
      const err=.0065*Math.sin(3*p+phase)+.0030*Math.sin(7*p-.7)+.00085*(r()-.5);
      const pos=taux*(4*i/312+err+[0,.0007,-.0005,.0011,-.0007,.0002][c]);
      const souffle=.82+.20*Math.sin(5*p+phase)+.085*Math.sin(11*p-.6);
      const amp=cylindres[c]*souffle*(.83+.34*r());
      if(bank){poser(droite,b,pos,amp);poser(gauche,b,pos+taux*.00075,.62*amp);}
      else{poser(gauche,a,pos,amp);poser(droite,a,pos+taux*.00092,.62*amp);}
      // Imbrûlés intermittents dans la ligne : bulles courtes, pas des coups
      // de feu. Le régime reste présent pendant leurs recouvrements.
      if(r()<.06+.14*(1+Math.sin(9*p+phase))){
        const q=pos+taux*(.003+.010*r()),v=(.16+.60*r())*(.6+.4*force);
        poser(gauche,g,q,v*(bank?.65:1));poser(droite,g,q+taux*.0012,v*(bank?1:.65));
      }
    }
    // Bruit de gaz filtré et vibrations mécaniques. Deux tours du même
    // générateur : le premier établit l'état périodique des filtres.
    const lent=1-Math.exp(-TAU*85/taux),milieu=1-Math.exp(-TAU*390/taux),rapide=1-Math.exp(-TAU*Math.min(3600,taux*.42)/taux);
    let l=0,m=0,h=0,st=0;
    for(let tour=0;tour<2;tour++){
      const bruit=alea(graine^0xa164ab23);
      for(let i=0;i<n;i++){
        const w=2*bruit()-1,v=2*bruit()-1;
        l+=lent*(w-l);m+=milieu*(w-m);h+=rapide*(w-h);st+=milieu*(v-st);
        if(tour===1){
          const p=TAU*i/n;
          const vib=.085*Math.sin(104*p+phase)+.035*Math.sin(208*p+.4)+.022*Math.sin(416*p+.9);
          const gaz=(.065+.025*Math.sin(13*p+phase))*(h-m)+.18*(m-l)+.08*l;
          const largeur=.075*st;
          gauche[i]+=vib+gaz+largeur;droite[i]+=vib+gaz-largeur;
        }
      }
    }
    // Compression douce de l'échappement puis retrait de la moyenne et
    // calibration commune : image stéréo stable, jamais de saturation dure.
    let sg=0,sd=0,peak=0;
    for(let i=0;i<n;i++){
      const x=gauche[i],y=droite[i];
      gauche[i]=x/(1+.38*Math.abs(x));droite[i]=y/(1+.38*Math.abs(y));
      sg+=gauche[i];sd+=droite[i];
    }
    sg/=n;sd/=n;
    for(let i=0;i<n;i++){
      gauche[i]-=sg;droite[i]-=sd;
      peak=Math.max(peak,Math.abs(gauche[i]),Math.abs(droite[i]));
    }
    const gain=(.42+.45*force)/Math.max(peak,1e-8)*Math.min(1,force*4);
    for(let i=0;i<n;i++){gauche[i]*=gain;droite[i]*=gain;}
    // Choisit un point de lecture à pente faible dans les deux canaux.
    // La rotation ne modifie aucun échantillon et conserve la périodicité.
    let coupe=0,cout=Infinity;
    for(let i=1;i<Math.min(n-1,Math.ceil(taux*.08));i++){
      const dg=gauche[i]-gauche[i-1],dd=droite[i]-droite[i-1];
      const c=dg*dg+dd*dd+.25*((gauche[i+1]-gauche[i])**2+(droite[i+1]-droite[i])**2);
      if(c<cout){cout=c;coupe=i;}
    }
    for(const canal of [gauche,droite]){
      canal.subarray(0,coupe).reverse();canal.subarray(coupe).reverse();canal.reverse();
    }
    return {gauche,droite};
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
