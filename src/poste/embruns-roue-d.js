(function(B){'use strict';
  B.poste=B.poste||{};
  // Repère local du contact pneu/route, en mètres, x avant, y haut, z droite.
  // vitesse signée en m/s, mouille dans [0,1], dt en secondes.
  // Un même indice désigne une particule dans tous les tableaux :
  // type 0 = libre, 1 = goutte, 2 = brouillard ; taille = rayon en mètres.
  // opacite est une couverture (non prémultipliée), salissure une fraction
  // de poussière d'enrobé entraînée par l'eau, de 0 à 1.
  const PAS=1/120, TAU=2*Math.PI;
  const borne=(v,a,b)=>v<a?a:v>b?b:v;
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  function semence(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 622;
  }
  function alea(e){
    let t=e.rng=(e.rng+0x6d2b79f5)>>>0;
    t=Math.imul(t^(t>>>15),1|t);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function creer(n,graine){
    n=borne(Math.floor(fini(n,512)),0,16384);
    const f=()=>new Float32Array(n);
    return {n,rng:semence(graine),reste:0,credit:0,phase:0,curseur:0,
      actifs:0,emis:0,x:f(),y:f(),z:f(),vx:f(),vy:f(),vz:f(),
      age:f(),duree:f(),taille:f(),opacite:f(),salissure:f(),
      rayonInitial:f(),remous:f(),expansion:f(),type:new Uint8Array(n)};
  }
  function emettre(e,i,v,m,rafale){
    const u=Math.abs(v),sens=v<0?-1:1;
    const voie=alea(e),s=(Math.floor(voie*5)*.4-.8)+(alea(e)-.5)*.36;
    const epaule=Math.abs(s);
    // Les rainures du pneu laissent des sillons d'eau, les épaules ouvrent le cône.
    const rainure=alea(e), taille=.00045+.0026*Math.pow(alea(e),2.6);
    const jet=(.34+.29*m)*u;
    e.type[i]=1; e.age[i]=0; e.duree[i]=.22+.25*alea(e);
    e.x[i]=-sens*(.11+.12*alea(e));
    e.y[i]=.026+.22*Math.pow(alea(e),1.9);
    e.z[i]=.105*s+.012*(rainure-.5);
    e.vx[i]=-sens*(jet*(.56+.44*alea(e))+.22);
    e.vy[i]=.3+Math.min(9.2,u*(.085+.24*alea(e)))*(1-.36*epaule)*rafale;
    e.vz[i]=s*(.30+u*(.045+.10*alea(e)))+(alea(e)-.5)*.24;
    e.rayonInitial[i]=e.taille[i]=taille;
    e.salissure[i]=borne((.07+.38*alea(e))*(1-.45*m)+.12*epaule,0,1);
    e.remous[i]=alea(e)*TAU; e.expansion[i]=0;
    e.opacite[i]=(.36+.43*alea(e))*(.55+.45*m);
    e.emis++;
  }
  function brumiser(e,i,impact,u){
    e.type[i]=2; e.age[i]=0; e.duree[i]=.37+.53*alea(e);
    e.rayonInitial[i]=e.taille[i]=.024+.033*alea(e);
    e.expansion[i]=.125+.0032*u;
    e.vx[i]*=.52; e.vz[i]*=.55;
    e.vy[i]=impact?.20+.30*alea(e):Math.max(.15,e.vy[i]*.23);
    e.y[i]=Math.max(.012,e.y[i]);
    e.opacite[i]=.045+.045*alea(e);
  }
  function pas(e,v,m){
    const n=e.n,u=Math.abs(v),sens=v<0?-1:1;
    const air=-sens*u*.20;
    // Pulsation des pavés de gomme, discrète, jamais un émetteur périodique binaire.
    e.phase=(e.phase+PAS*(7+u*.36))%TAU;
    const rafale=1+.14*Math.sin(e.phase)+.06*Math.sin(e.phase*3);
    let actifs=0;
    for(let i=0;i<n;i++){
      const type=e.type[i]; if(!type)continue;
      let a=e.age[i]+PAS;
      e.age[i]=a;
      if(type===1){
        const frein=PAS*(2.5+.0014/e.rayonInitial[i]);
        e.vx[i]+=(air-e.vx[i])*frein;
        e.vy[i]-=(9.81+e.vy[i]*frein/PAS)*PAS;
        e.vz[i]*=1-frein;
        e.x[i]+=e.vx[i]*PAS; e.y[i]+=e.vy[i]*PAS; e.z[i]+=e.vz[i]*PAS;
        const fraction=a/e.duree[i];
        e.taille[i]=e.rayonInitial[i]*(1-.20*borne(fraction,0,1));
        e.opacite[i]*=.994;
        if(e.y[i]<=.008){
          // Une partie de l'eau retourne au film, seule la fraction fine rebondit.
          if(e.rayonInitial[i]<.00165&&alea(e)<.64)brumiser(e,i,true,u);
          else {e.y[i]=.008;e.type[i]=0;e.opacite[i]=0;continue;}
        }else if(a>=e.duree[i]|| (fraction>.23&&e.rayonInitial[i]<.00110)){
          brumiser(e,i,false,u);
        }
      }else{
        const f=borne(a/e.duree[i],0,1);
        if(f>=1){e.type[i]=0;e.opacite[i]=0;continue;}
        const onde=e.remous[i]+a*9;
        e.vx[i]+=(air-e.vx[i])*PAS*1.65;
        e.vy[i]+=(.14+.26*Math.sin(onde)-e.vy[i])*PAS*3.2;
        e.vz[i]+=(.72*Math.sin(onde*.71)-e.vz[i])*PAS*1.9;
        e.x[i]+=e.vx[i]*PAS;e.y[i]=Math.max(.014,e.y[i]+e.vy[i]*PAS);e.z[i]+=e.vz[i]*PAS;
        e.taille[i]=e.rayonInitial[i]+f*e.expansion[i];
        // En se dilatant le nuage perd son contraste ; aucune coupure opaque.
        e.opacite[i]=(.057-.019*e.salissure[i])*(1-f)*(1-f)*Math.min(1,f*9+.5);
      }
      actifs++;
    }
    // Réserve fixe : pas de création de tableau, pas d'écrasement d'une goutte visible.
    const flux=m*Math.min(1,u/28)*Math.min(1,u/2);
    e.credit+=n*PAS*flux*1.18*rafale;
    let demandes=Math.floor(e.credit);
    e.credit-=demandes;
    if(demandes>n-actifs)demandes=n-actifs;
    for(let essais=0;demandes>0&&essais<n;essais++){
      const i=e.curseur;
      e.curseur=(i+1===n)?0:i+1;
      if(e.type[i])continue;
      emettre(e,i,v,m,rafale);demandes--;actifs++;
    }
    e.actifs=actifs;
  }
  function avancer(etat,dt,vitesse,mouille){
    const e=etat;
    const v=borne(fini(vitesse,0),-100,100),m=borne(fini(mouille,0),0,1);
    // Pas fixe indépendant du rafraîchissement. Rattrapage limité à 250 ms.
    e.reste+=borne(fini(dt,0),0,.25);
    let n=Math.floor((e.reste+1e-10)/PAS);
    e.reste=Math.max(0,e.reste-n*PAS);
    while(n-->0)pas(e,v,m);
    return e;
  }
  B.poste['embruns-roue-d']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
