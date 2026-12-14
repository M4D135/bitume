(function(B){'use strict';B.poste=B.poste||{};
  // Temps en secondes depuis la rupture, surchauffe normalisée 0..1.
  // Repère local de la fuite (x avant, y haut, z droite), vent en m/s.
  // evaluer réécrit exclusivement les tampons de sortie, jamais les graines.
  // Chaque élément est un volume de vapeur elliptique à bords doux :
  // demi-largeur, demi-longueur, axe unitaire, RGB linéaire et opacité.
  const TAU=2*Math.PI;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d=0)=>Number.isFinite(v)?v:d;
  function lisse(a,b,x){const t=borne((x-a)/(b-a),0,1);return t*t*(3-2*t);}
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hasard(n){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;}
  function pression(temps,surchauffe){
    const t=fini(temps,-1),h=borne(fini(surchauffe),0,1);
    return t<0||t>=5.2?0:h*Math.exp(-t/1.48)*(1-lisse(3.8,5.2,t));
  }
  // Masque optique procédural, sans texture. u transverse, v longitudinal,
  // tous deux dans [-1,1]. Multipliquer par l'opacité du volume.
  function densite(u,v,phase){
    if(!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>=1||Math.abs(v)>=1)return 0;
    const p=fini(phase)%TAU,r=u*u+v*v;
    if(r>=1)return 0;
    const bord=1-r;
    const tourbillon=.79+.13*Math.sin(7*u+4*v+p)+.08*Math.sin(12*v-6*u-2*p);
    return bord*bord*tourbillon;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},g=graineEntiere(o.graine);
    const niveau=o.niveau===2?2:o.niveau===1?1:0;
    const capacite=niveau===2?48:niveau===1?112:224;
    const naissances=new Float64Array(capacite),parametres=new Float64Array(capacite*6);
    for(let i=0;i<capacite;i++){
      // Débit initial élevé, puis espacement progressif des bouffées.
      const k=i*6,cle=g^Math.imul(i+1,0x9e3779b1);
      const f=(i+.55*hasard(cle))/capacite;
      naissances[i]=-1.62*Math.log(1-f*(1-Math.exp(-4.95/1.62)));
      for(let j=0;j<6;j++)parametres[k+j]=hasard(cle^Math.imul(j+1,0x85ebca6b));
    }
    const sortie={nombre:0,pression:0,capacite,positions:new Float32Array(capacite*3),
      axes:new Float32Array(capacite*3),tailles:new Float32Array(capacite*2),
      couleurs:new Float32Array(capacite*3),opacites:new Float32Array(capacite),phases:new Float32Array(capacite)};
    return {niveau,capacite,naissances,parametres,sortie};
  }
  // Efface aussi les queues : aucun ancien échantillon ne survit à un retour temporel.
  function terminer(s){
    const n=s.nombre;
    s.positions.fill(0,n*3);s.axes.fill(0,n*3);s.couleurs.fill(0,n*3);
    s.tailles.fill(0,n*2);s.opacites.fill(0,n);s.phases.fill(0,n);
    return s;
  }
  function evaluer(etat,temps,surchauffe,ventX=0,ventZ=0){
    const s=etat.sortie,t=fini(temps,-1),h=borne(fini(surchauffe),0,1);
    s.nombre=0;s.pression=pression(t,h);
    if(t<0||t>=7.4||h<=0)return terminer(s);
    const wx=borne(fini(ventX),-8,8),wz=borne(fini(ventZ),-8,8);
    const n=etat.capacite,p=etat.parametres;
    for(let i=0;i<n;i++){
      const naissance=etat.naissances[i],age=t-naissance;
      if(age<=0)break;
      const k=i*6,q=pression(naissance,h),duree=1.15+.62*p[k+2]+.42*q;
      if(age>=duree||q<=0)continue;
      const u=age/duree,phase=p[k]*TAU,rad=Math.sqrt(p[k+1]);
      const epais=Math.sqrt(q),mince=1-epais;
      const vitesse=.22+1.66*q,frein=1-Math.exp(-2.2*age);
      const tour=.65+1.4*p[k+3],ang=phase+tour*age;
      const divergence=(.008+.25*epais)*rad*(1-Math.exp(-1.9*age));
      const derive=.105*(age-frein/2.2);
      const lacet=(.013+.070*epais)*frein,onde=5.1*age+2.6*naissance;
      const branche=p[k+5]<.48?-1:1;
      const px=.26*vitesse*frein+.10*age+divergence*Math.cos(ang)+lacet*Math.sin(onde)+wx*derive;
      const py=.66*vitesse*frein+.20*age+.15*epais*rad*Math.sin(phase)*frein;
      const pz=divergence*Math.sin(ang)+branche*lacet*Math.cos(.74*onde)+wz*derive;
      // Direction tangentielle au filet, avec dérive et enroulement.
      const dv=(.008+.25*epais)*rad*1.9*Math.exp(-1.9*age),df=2.2*Math.exp(-2.2*age);
      const dl=(.013+.070*epais)*df;
      const ax=.26*vitesse*df+.10+dl*Math.sin(onde)+5.1*lacet*Math.cos(onde)+dv*Math.cos(ang)-divergence*tour*Math.sin(ang)+wx*.105*frein;
      const ay=.66*vitesse*df+.20+.15*epais*rad*Math.sin(phase)*df;
      const az=branche*(dl*Math.cos(.74*onde)-3.774*lacet*Math.sin(.74*onde))+dv*Math.sin(ang)+divergence*tour*Math.cos(ang)+wz*.105*frein;
      const inv=1/Math.hypot(ax,ay,az);
      const largeur=(.012+.055*q+.12*q*lisse(0,.95,u))*(.75+.5*p[k+4]);
      const longueur=largeur*(1.15+3.45*mince+.42*u);
      const enveloppe=lisse(0,.075,age)*(1-lisse(.25,1,u));
      // Compensation de densité quand le niveau de détail change.
      const alpha=1-Math.pow(1-borne((.085+.35*epais)*enveloppe*h*lisse(0,.025,q),0,.8),224/n);
      if(alpha<=0)continue;
      const j=s.nombre++,b=j*3,c=j*2;
      s.positions[b]=px;s.positions[b+1]=py;s.positions[b+2]=pz;
      s.axes[b]=ax*inv;s.axes[b+1]=ay*inv;s.axes[b+2]=az*inv;
      s.tailles[c]=largeur;s.tailles[c+1]=longueur;
      const blanc=.82+.17*p[k+5];
      s.couleurs[b]=blanc*.985;s.couleurs[b+1]=blanc*.995;s.couleurs[b+2]=blanc;
      s.opacites[j]=alpha;s.phases[j]=phase+age*1.2;
    }
    return terminer(s);
  }
  B.poste['eau-radiateur']={creer,pression,evaluer,densite};
})(globalThis.BITUME=globalThis.BITUME||{});
