// Adaptation des impulsions de src/echappement.js aux quatre sorties Metal.
// Dans la trame, 5 valeurs pour le dernier son puis 4 x 8 pour les flammes.
(function(B){
  'use strict';
  const P=B.echappement, TAILLE=5+4*8;
  if(P.SORTIES.length!==4)throw Error('Nombre de sorties d’échappement incompatible');
  // Comme le compteur de chocs, ce numéro survit au changement de course.
  let numero=0;

  function sortie(E,k,o,t,table,a){
    // Même choix que flammeSortie : langue la plus vive et dernière bouffée
    // encore en vol. Leurs impulsions peuvent se chevaucher.
    const debut=(4*k+o)*P.IMPULSIONS;
    let j=-1,b=-1,valeur=.004,env=0;
    for(let i=debut;i<debut+P.IMPULSIONS;i++){
      const age=t-E.impT0[i];
      if(age<0)continue;
      const e=P.enveloppe(age,E.impVie[i]),v=e*E.impForce[i];
      if(v>valeur){j=i;valeur=v;env=e;}
      if(E.impBouffee[i]>0 && age<P.VIE_BOUFFEE && (b<0 || E.impT0[i]>E.impT0[b]))b=i;
    }
    if(j>=0){
      const ph=E.impRoulis[j],vit=E.vitesse[k];
      const sc=1+.16*Math.sin(t*97+ph*3)+.10*Math.sin(t*171+ph*7);
      table[a]=Math.min(1,valeur);
      table[a+1]=E.impLong[j]*(.35+.65*env)*sc*Math.min(1.45,1+vit/120);
      table[a+2]=E.impLarge[j]*(.55+.45*env)*(1.12-.12*sc);
      table[a+3]=E.impTeinte[j];
      table[a+5]=t-E.impT0[j];
      table[a+6]=E.impLacet[j];
      table[a+7]=E.impTangage[j]-.22*(1-Math.min(1,vit/25));
    }
    if(b>=0){
      table[a+4]=E.impBouffee[b];
      table[a+5]=t-E.impT0[b];
    }
  }

  function pas(E,co,ordre,table,base){
    const file=E.son,avant=file.n,t=co.horloge;
    // Toujours décider dans l'ordre de la simulation (graine et identifiant
    // inchangés). Le réordonnancement de l'invité n'intervient qu'à la sortie.
    P.pas(E,co.voitures,t);
    for(let n=Math.max(avant,file.n-file.taille);n<file.n;n++){
      const ev=file.liste[n%file.taille];
      const a=base+TAILLE*ordre.indexOf(ev.voiture);
      table[a]=++numero;
      table[a+1]=P.GENRES.indexOf(ev.genre);
      table[a+2]=ev.force;
      table[a+3]=ev.variante;
      table[a+4]=ev.hauteur;
    }
    for(let i=0;i<ordre.length;i++){
      const k=ordre[i],a=base+TAILLE*i+5;
      // Ne pas effacer l'impulsion sonore entre deux lectures du mixeur.
      table.fill(0,a,a+32);
      if(t<E.finCar[k])for(let o=0;o<4;o++)sortie(E,k,o,t,table,a+8*o);
    }
  }
  B.potsMetal={TAILLE,pas};
})(globalThis.BITUME);
