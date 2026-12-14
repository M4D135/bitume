(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const {min,max,abs,exp,sin,ceil,round,imul}=Math;
  const borne=(v,a,b)=>max(a,min(b,v));
  function cle(v,defaut){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return defaut;
  }
  function tirage(s){
    return ()=>{
      s=(s+0x6d2b79f5)|0;
      let t=imul(s^(s>>>15),1|s);
      t^=t+imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Réponse impulsionnelle courte : pression, silencieux, collecteur et souffle.
  // L'attaque est continue, les dernières millisecondes s'éteignent en douceur.
  function noyau(taux,r,indice){
    const n=ceil(.092*taux), a=new Float32Array(n);
    const f=1+.035*(r()-.5), p=.3*(r()-.5);
    const al=1-exp(-TAU*1250/taux), ab=1-exp(-TAU*160/taux);
    let haut=0, bas=0;
    for(let i=0;i<n;i++){
      const t=i/taux;
      haut+=al*(2*r()-1-haut);bas+=ab*(haut-bas);
      const attaque=1-exp(-t*2100);
      const fin=min(1,(n-i-1)/(.008*taux));
      const corps=exp(-t*34)*(.60*sin(TAU*58*f*t)+.28*sin(TAU*96*f*t+p));
      const tube=exp(-t*67)*(.43*sin(TAU*177*f*t)+.29*sin(TAU*287*f*t+.4)+.15*sin(TAU*421*f*t));
      const grain=exp(-t*115)*(.48*(haut-bas)+.085*sin(TAU*(680+indice*29)*t)+.045*sin(TAU*(1040+indice*43)*t));
      a[i]=attaque*fin*(corps+tube+grain);
    }
    return a;
  }
  // Une poche de gaz plus lente : double détente, beaucoup moins tonale.
  function gargouille(taux,r){
    const n=ceil(.064*taux), a=new Float32Array(n);
    const al=1-exp(-TAU*580/taux);let bruit=0;
    for(let i=0;i<n;i++){
      const t=i/taux; bruit+=al*(2*r()-1-bruit);
      const env=(1-exp(-t*630))*exp(-t*63)*min(1,(n-i-1)/(.007*taux));
      a[i]=env*(.67*sin(TAU*(95*t-350*t*t))+.37*sin(TAU*142*t)+.64*bruit);
    }
    return a;
  }
  function ajouter(dest,forme,debut,gain){
    const n=dest.length, m=forme.length, k=min(m,n-debut);
    for(let j=0;j<k;j++)dest[debut+j]+=gain*forme[j];
    for(let j=k;j<m;j++)dest[j-k]+=gain*forme[j];
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const taux=Number.isFinite(o.taux)?round(borne(o.taux,8000,192000)):48000;
    const force=Number.isFinite(o.force)?borne(o.force,0,1):1;
    const graine=cle(o.graine,440), variante=cle(o.variante,0);
    const r=tirage(graine^imul(variante,0x9e3779b1));
    const n=4*taux, gauche=new Float32Array(n),droite=new Float32Array(n);
    if(force===0)return {gauche,droite};
    const a=new Float32Array(n),b=new Float32Array(n);
    const texture=tirage(graine^imul(variante+1,0x85ebca6b));
    const formes=Array.from({length:8},(_,i)=>noyau(taux,texture,i));
    const retours=Array.from({length:3},()=>gargouille(taux,texture));
    // Un V6 quatre temps : trois combustions par tour, 68 à 74 tours en 4 s.
    // Nombre pair de tours = cycle moteur intégral au raccord.
    const tours=68+2*(variante%4), coups=3*tours;
    const phase=r()*TAU, phase2=r()*TAU;
    const cyl=[.98,.83,1.10,.91,1.04,.87];
    for(let k=0;k<coups;k++){
      const u=k/coups, angle=TAU*u;
      // Modulation de vitesse, oscillation du régulateur, dispersion individuelle.
      const t=4*u+.012*sin(3*angle+phase)+.006*sin(7*angle+phase2)
        +.0025*sin(13*angle+phase-phase2)+.0034*(r()-.5)+(k%2?.0008:-.0008);
      const pos=((round(t*taux)%n)+n)%n;
      const banque=k%2?b:a;
      const charge=cyl[k%6]*(.76+.38*r())*(1+.14*sin(5*angle+phase2));
      ajouter(banque,formes[(r()*8)|0],pos,charge);
      // Quelques combustions tardives et retours de pression irréguliers.
      if(r()<.19+.13*sin(2*angle+phase)){
        const retard=round((.008+.015*r())*taux);
        ajouter(banque,retours[(r()*3)|0],(pos+retard)%n,.25+.28*r());
      }
    }
    // Mélange acoustique des deux sorties, léger retard interaural.
    const retard=max(1,round(.0014*taux));
    let mg=0,md=0;
    for(let i=0;i<n;i++){
      const j=i<retard?i+n-retard:i-retard;
      gauche[i]=a[i]+.67*b[j];droite[i]=b[i]+.67*a[j];
      mg+=gauche[i];md+=droite[i];
    }
    mg/=n;md/=n;
    let pic=0;
    for(let i=0;i<n;i++){
      gauche[i]-=mg;droite[i]-=md;
      pic=max(pic,abs(gauche[i]),abs(droite[i]));
    }
    const gain=force*.82/max(pic,1e-12);
    for(let i=0;i<n;i++){gauche[i]*=gain;droite[i]*=gain;}
    return {gauche,droite};
  }
  B.poste['moteur-ralenti-b']={creer};
})(globalThis.BITUME=globalThis.BITUME||{});
