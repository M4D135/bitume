(function(B){'use strict';
  B.poste=B.poste||{};
  // Mission 0231. Mètres, secondes, y haut. État exclusivement fourni par
  // l'appelant; aucune allocation dans les transitions après creer().
  // Les grains actifs occupent [0,nombre); les cellules avec masse>0 sont
  // les dépôts. Positions/hauteurs mondiales; couleur RGB linéaire.
  const DIAMETRE=.001, RAYON=DIAMETRE/2, G=9.81, PAS=.10, K=3.2;
  const MAX_MASSE=4096, LIMITE=1e7;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d=0)=>Number.isFinite(v)?v:d;
  function entier(v,d,a,b){return clamp(Math.floor(fini(v,d)),a,b);}
  function graine(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){
      let h=2166136261;
      for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 231;
  }
  function alea(e){
    let t=e.tirage=(e.tirage+0x6d2b79f5)>>>0;
    t=Math.imul(t^(t>>>15),1|t); t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function creer(o){
    o=o&&typeof o==='object'?o:{};
    const n=entier(o.capacite,2048,1,16384);
    const groupes=2**Math.ceil(Math.log2(entier(o.cellules,8192,4,65536)/4));
    const c=groupes*4, s=graine(o.graine);
    return {capacite:n, nombre:0, diametre:DIAMETRE, pas:PAS,
      graine:s,tirage:s, masque:groupes-1, horloge:0,
      positions:new Float64Array(n*3),vitesses:new Float64Array(n*3),
      sol:new Float64Array(n),teinte:new Float32Array(n),
      // teinte interpole ces deux couleurs; pas de grossissement physique.
      couleurClaire:new Float32Array([.48,.33,.18]),
      couleurSombre:new Float32Array([.22,.14,.07]),
      celluleX:new Int32Array(c),celluleZ:new Int32Array(c),
      hauteur:new Float64Array(c),masse:new Float32Array(c),
      visite:new Uint32Array(c),reste:new Float64Array(4),
      resteRejeu:new Float64Array(4),precedent:new Float64Array(12),
      contact:new Uint8Array(4),deposes:0,rejoues:0,perdus:0};
  }
  function valide(x,y,z){return Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&Math.abs(x)<=LIMITE&&Math.abs(y)<=LIMITE&&Math.abs(z)<=LIMITE;}
  // Table spatiale à quatre voies, coordonnées signées exactes. Quand une
  // voie doit être recyclée, la moins récemment touchée est évincée.
  function caseSol(e,ix,iz,inserer){
    let h=Math.imul(ix,0x9e3779b1)^Math.imul(iz,0x85ebca77);
    h=Math.imul(h^(h>>>16),0x7feb352d); h^=h>>>15;
    const debut=(h&e.masque)*4;
    let libre=-1,ancien=debut,age=-1;
    for(let i=debut;i<debut+4;i++){
      if(e.masse[i]>0){
        if(e.celluleX[i]===ix&&e.celluleZ[i]===iz)return i;
        const a=(e.horloge-e.visite[i])>>>0;
        if(a>age){ancien=i;age=a;}
      }else if(libre<0)libre=i;
    }
    if(!inserer)return -1;
    const i=libre<0?ancien:libre;
    e.perdus+=e.masse[i]; e.masse[i]=0;
    e.celluleX[i]=ix;e.celluleZ[i]=iz;
    return i;
  }
  function deposer(e,x,y,z){
    const i=caseSol(e,Math.floor(x/PAS),Math.floor(z/PAS),true);
    const m=e.masse[i];
    if(m<MAX_MASSE){
      e.hauteur[i]=m?e.hauteur[i]+(y-e.hauteur[i])/(m+1):y;
      e.masse[i]=m+1;e.deposes++;
    }else e.perdus++;
    e.visite[i]=e.horloge=(e.horloge+1)>>>0;
  }
  function densite(e,x,z){
    if(!valide(x,0,z))return 0;
    const i=caseSol(e,Math.floor(x/PAS),Math.floor(z/PAS),false);
    return i<0?0:e.masse[i];
  }
  // Échantillonnage continu de la couche, aux centres des cellules. La
  // masse représente des grains visuels; l'opacité ne change pas leur cote.
  function opacite(e,x,z,y=0){
    if(!valide(x,y,z))return 0;
    const u=x/PAS-.5,v=z/PAS-.5,ix=Math.floor(u),iz=Math.floor(v);
    const fx=u-ix,fz=v-iz;let m=0;
    for(let k=0;k<4;k++){
      const a=k&1,b=k>>1,i=caseSol(e,ix+a,iz+b,false);
      if(i>=0&&Math.abs(e.hauteur[i]-y)<.045)
        m+=e.masse[i]*(a?fx:1-fx)*(b?fz:1-fz);
    }
    return .72*(-Math.expm1(-m/22));
  }
  function grain(e,x,y,z,dx,dz,vitesse,glisse,cote){
    if(e.nombre>=e.capacite)return false;
    const i=e.nombre++, j=i*3, t=alea(e);
    // Éventail arrière asymétrique. Le coeur est plus dense que ses bords.
    const angle=(alea(e)+alea(e)-1)*(.42+.50*glisse)+cote*.25;
    const v=(.8+Math.min(vitesse,45)*(.10+.11*glisse))*(.48+.85*t);
    const ar=-Math.cos(angle)*v, lat=Math.sin(angle)*v;
    const decal=(alea(e)-.5)*.16;
    e.positions[j]=x-dz*decal; e.positions[j+1]=y+.012+alea(e)*.032;
    e.positions[j+2]=z+dx*decal;
    e.vitesses[j]=dx*ar-dz*lat;
    e.vitesses[j+1]=.35+(.95+.75*glisse)*alea(e);
    e.vitesses[j+2]=dz*ar+dx*lat;
    e.sol[i]=y; e.teinte[i]=alea(e);
    return true;
  }
  function direction(dx,dz){return Math.hypot(dx,dz);}
  // Rejoue exclusivement du sable déjà déposé. Un grain repris consomme
  // exactement une unité du dépôt; une saturation ne détruit pas de sable.
  // rayon de contact 0,14 m, roue 0..3. Renvoie le nombre de grains repris.
  function rejouer(e,roue,dt,x,y,z,dx,dz,vitesse,glisse){
    if(!Number.isInteger(roue)||roue<0||roue>3||!valide(x,y,z))return 0;
    dt=clamp(fini(dt),0,.25); vitesse=clamp(fini(vitesse),0,100);
    glisse=clamp(fini(glisse),0,1);
    const norme=direction(dx,dz);
    if(!dt||vitesse<.1||!Number.isFinite(norme)||norme<1e-8)return 0;
    dx/=norme;dz/=norme;
    const quota=e.resteRejeu[roue]+dt*Math.min(1200,vitesse*(10+25*glisse));
    let demande=Math.floor(quota),n=0; e.resteRejeu[roue]=quota-demande;
    if(!demande)return 0;
    const ix=Math.floor(x/PAS),iz=Math.floor(z/PAS), cote=roue%2?1:-1;
    // Ne prélève pas un dépôt d'un autre étage ni hors de l'empreinte.
    for(let k=0;k<9&&demande&&e.nombre<e.capacite;k++){
      const cx=ix+(k%3)-1,cz=iz+Math.floor(k/3)-1;
      const px=(cx+.5)*PAS,pz=(cz+.5)*PAS;
      if((px-x)**2+(pz-z)**2>.145**2)continue;
      const i=caseSol(e,cx,cz,false);
      if(i<0||Math.abs(e.hauteur[i]-y)>.045)continue;
      while(demande&&e.masse[i]>=1&&e.nombre<e.capacite){
        if(!grain(e,px,y,pz,dx,dz,vitesse,glisse,cote))break;
        e.masse[i]--;e.rejoues++;n++;demande--;
      }
      e.visite[i]=e.horloge=(e.horloge+1)>>>0;
    }
    return n;
  }
  // Un appel par roue et image. sable=0 pour l'asphalte propre : seul le
  // dépôt historique peut repartir. dx,dz désigne l'avant de la roue.
  function emettre(e,roue,dt,x,y,z,dx,dz,vitesse,glisse,sable=1){
    if(!Number.isInteger(roue)||roue<0||roue>3||!valide(x,y,z))return 0;
    dt=clamp(fini(dt),0,.25);vitesse=clamp(fini(vitesse),0,100);
    glisse=clamp(fini(glisse),0,1);sable=clamp(fini(sable),0,1);
    const norme=direction(dx,dz);
    if(!dt||vitesse<.1||!Number.isFinite(norme)||norme<1e-8){e.contact[roue]=0;return 0;}
    dx/=norme;dz/=norme;
    const j=roue*3,p=e.precedent;
    let ax=x,ay=y,az=z,etapes=1;
    if(e.contact[roue]){
      const d=Math.hypot(x-p[j],z-p[j+2]);
      // Balayage entre deux poses réelles, sans traverser une téléportation.
      if(d<=vitesse*dt*1.6+.2&&Math.abs(y-p[j+1])<=.3+d*.4){
        ax=p[j];ay=p[j+1];az=p[j+2];etapes=Math.max(1,Math.ceil(d/.08));
      }
    }
    p[j]=x;p[j+1]=y;p[j+2]=z;e.contact[roue]=1;
    let n=0;const pas=dt/etapes,cote=roue%2?1:-1;
    const taux=sable*Math.min(1500,vitesse*(12+48*glisse));
    for(let k=0;k<etapes;k++){
      const t=(k+.5)/etapes,px=ax+(x-ax)*t,py=ay+(y-ay)*t,pz=az+(z-az)*t;
      n+=rejouer(e,roue,pas,px,py,pz,dx,dz,vitesse,glisse);
      const quota=e.reste[roue]+pas*taux,demande=Math.floor(quota);
      e.reste[roue]=quota-demande;
      for(let i=0;i<demande&&grain(e,px,py,pz,dx,dz,vitesse,glisse,cote);i++)n++;
    }
    return n;
  }
  // Traînée horizontale intégrée analytiquement; impact résolu au temps
  // exact, indépendamment du pas. Pas de rebond artificiel de la poussière.
  function avancer(e,dt){
    dt=clamp(fini(dt),0,.25);if(!dt)return e.nombre;
    let i=0;
    while(i<e.nombre){
      const j=i*3, p=e.positions,v=e.vitesses;
      const h=Math.max(0,p[j+1]-e.sol[i]-RAYON),vy=v[j+1];
      const racine=Math.sqrt(vy*vy+2*G*h);
      const impact=vy>=0?(vy+racine)/G:(h===0?0:2*h/(racine-vy));
      const t=Math.min(dt,impact), f=-Math.expm1(-K*t)/K;
      p[j]+=v[j]*f;p[j+2]+=v[j+2]*f;
      if(impact<=dt){
        deposer(e,p[j],e.sol[i],p[j+2]);
        const fin=--e.nombre,k=fin*3;
        if(i!==fin){
          p[j]=p[k];p[j+1]=p[k+1];p[j+2]=p[k+2];
          v[j]=v[k];v[j+1]=v[k+1];v[j+2]=v[k+2];
          e.sol[i]=e.sol[fin];e.teinte[i]=e.teinte[fin];
        }
      }else{
        p[j+1]+=vy*t-.5*G*t*t;v[j+1]=vy-G*t;
        const a=Math.exp(-K*t);v[j]*=a;v[j+2]*=a;i++;
      }
    }
    return e.nombre;
  }
  function reinitialiser(e){
    e.nombre=0;e.tirage=e.graine;e.horloge=0;
    e.deposes=0;e.rejoues=0;e.perdus=0;
    e.positions.fill(0);e.vitesses.fill(0);e.sol.fill(0);e.teinte.fill(0);
    e.celluleX.fill(0);e.celluleZ.fill(0);e.hauteur.fill(0);
    e.masse.fill(0);e.visite.fill(0);e.reste.fill(0);e.resteRejeu.fill(0);
    e.precedent.fill(0);e.contact.fill(0);
    return e;
  }
  B.poste['trahee-sable']={creer,emettre,avancer,densite,opacite,rejouer,reinitialiser};
})(globalThis.BITUME=globalThis.BITUME||{});
