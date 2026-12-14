(function(B){'use strict';B.poste=B.poste||{};
  // Parcelle tangentielle de carrosserie : x vers l'avant, z vers la droite.
  // Unités SI (m, s, m/s, rad). Une inclinaison positive monte vers +x.
  // rayon = empreinte de la calotte; volume = 2,8 * rayon^3 (angle de contact
  // voisin de 102°). etirement = rapport grand/petit axe à aire constante.
  // Le rendu peut utiliser angle (depuis +x vers +z), asymetrie, hauteur
  // et trainee (longueur de la queue capillaire derrière le centre, en m).
  const L=.40, W=.26, RMAX=.0075, CELL=.032, NX=Math.ceil(L/CELL), NZ=Math.ceil(W/CELL);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  const volume=r=>2.8*r*r*r;
  function graineEntiere(g){
    if(Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function hasard(e){
    e.graine=(e.graine+0x6d2b79f5)>>>0;
    let t=Math.imul(e.graine^(e.graine>>>15),1|e.graine);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function taille(e,i){
    const r=Math.cbrt(e.volume[i]/2.8);
    e.rayon[i]=r;
    e.hauteur[i]=r*(1.17-.31*(e.etirement[i]-1));
  }
  function forme(e,i,h){
    const vitesse=Math.hypot(e.vx[i],e.vz[i]);
    const cible=1+Math.min(.95,3.8*vitesse+22*e.rayon[i]);
    const f=1-Math.exp(-h*(vitesse>.012?13:7));
    e.etirement[i]+=(cible-e.etirement[i])*f;
    const queue=Math.min(.022,Math.max(0,vitesse-.008)*.061)*(0.55+.45*Math.min(1,e.rayon[i]/.002));
    e.trainee[i]+=(queue-e.trainee[i])*f;
    const asym=clamp(e.irregularite[i]+.16*Math.min(1,vitesse/.16),-.24,.24);
    e.asymetrie[i]+=(asym-e.asymetrie[i])*f;
    if(vitesse>.004){
      const a=Math.atan2(e.vz[i],e.vx[i]);
      const delta=Math.atan2(Math.sin(a-e.angle[i]),Math.cos(a-e.angle[i]));
      e.angle[i]+=delta*f;
      if(e.angle[i]>Math.PI)e.angle[i]-=2*Math.PI;
      if(e.angle[i]<-Math.PI)e.angle[i]+=2*Math.PI;
    }
    e.hauteur[i]=e.rayon[i]*(1.17-.31*(e.etirement[i]-1));
  }
  function naissance(e,i,initiale){
    const u=hasard(e), v=hasard(e), t=hasard(e);
    // Mélange d'impacts isolés et de petites concentrations, sans grille.
    let x=L*u,z=W*(v-.5);
    if(t<.25){
      x=clamp(x*.48+.10+.025*Math.sin(z*29),.001,L-.001);
      z=clamp(z*.65-.015+.012*Math.sin(x*41),-W/2+.001,W/2-.001);
    }
    const q=hasard(e);
    const r=initiale?(.00038+.00345*q*q*q):(.00036+.00205*q*q*q);
    e.x[i]=e.ancienX[i]=x;e.z[i]=e.ancienZ[i]=z;
    e.vx[i]=e.vz[i]=0;e.volume[i]=volume(r);
    e.etirement[i]=1+.065*hasard(e);e.angle[i]=(hasard(e)*2-1)*Math.PI;
    e.irregularite[i]=e.asymetrie[i]=(hasard(e)*2-1)*.19;e.trainee[i]=0;e.ancrage[i]=.75+2.25*hasard(e)**2;
    e.croissance[i]=.55+.9*hasard(e);e.attente[i]=0;e.mobile[i]=0;
    taille(e,i);e.actif[i]=1;e.nombreActifs++;e.eauRecue+=e.volume[i];
  }
  function creer(n,graine){
    n=clamp(Math.floor(fini(n,512)),0,8192);
    const e={n,longueur:L,largeur:W,graine:graineEntiere(graine),temps:0,
      nombreActifs:0,fusions:0,sorties:0,eauRecue:0,eauEvacuee:0,
      x:new Float32Array(n),z:new Float32Array(n),vx:new Float32Array(n),vz:new Float32Array(n),
      rayon:new Float32Array(n),hauteur:new Float32Array(n),volume:new Float64Array(n),
      etirement:new Float32Array(n),angle:new Float32Array(n),asymetrie:new Float32Array(n),
      trainee:new Float32Array(n),irregularite:new Float32Array(n),
      actif:new Uint8Array(n),mobile:new Uint8Array(n),ancrage:new Float32Array(n),
      croissance:new Float32Array(n),attente:new Float32Array(n),
      ancienX:new Float32Array(n),ancienZ:new Float32Array(n),
      tete:new Int32Array(NX*NZ),suivant:new Int32Array(n)};
    for(let i=0;i<n;i++)naissance(e,i,true);
    return e;
  }
  function retirer(e,i,sortie){
    if(sortie){e.eauEvacuee+=e.volume[i];e.sorties++;}
    e.volume[i]=e.rayon[i]=e.hauteur[i]=e.trainee[i]=0;e.vx[i]=e.vz[i]=0;
    e.actif[i]=e.mobile[i]=0;e.nombreActifs--;
    e.attente[i]=.24+1.4*hasard(e);
  }
  function limiterVolume(e,i){
    const plafond=volume(RMAX);
    if(e.volume[i]>plafond){e.eauEvacuee+=e.volume[i]-plafond;e.volume[i]=plafond;}
  }
  function celluleX(x){return clamp(Math.floor(x/CELL),0,NX-1);}
  function celluleZ(z){return clamp(Math.floor((z+W/2)/CELL),0,NZ-1);}
  function fusion(e,i,j){
    const vi=e.volume[i],vj=e.volume[j],total=vi+vj,k=vj/total;
    // Barycentre et quantité de mouvement pondérés par le volume, sans saut
    // vers le centre de la plus petite goutte. La fusion libère l'ancrage.
    e.x[i]+=(e.x[j]-e.x[i])*k;e.z[i]+=(e.z[j]-e.z[i])*k;
    e.ancienX[i]+=(e.ancienX[j]-e.ancienX[i])*k;
    e.ancienZ[i]+=(e.ancienZ[j]-e.ancienZ[i])*k;
    e.vx[i]+=(e.vx[j]-e.vx[i])*k;e.vz[i]+=(e.vz[j]-e.vz[i])*k;
    e.ancrage[i]=Math.min(e.ancrage[i],e.ancrage[j]);
    e.irregularite[i]=e.asymetrie[i]=clamp(e.asymetrie[i]*(1-k)+e.asymetrie[j]*k+.11*(k-.5),-.24,.24);
    e.trainee[i]=Math.max(e.trainee[i],e.trainee[j]);
    e.etirement[i]=Math.min(1.95,Math.max(e.etirement[i],e.etirement[j],1.22));
    e.volume[i]=total;e.mobile[i]=1;e.fusions++;
    limiterVolume(e,i);taille(e,i);retirer(e,j,false);
  }
  function sousPas(e,h,ax,az){
    e.tete.fill(-1);
    const force=Math.hypot(ax,az);
    for(let i=0;i<e.n;i++){
      if(!e.actif[i]){
        e.attente[i]-=h;
        if(e.attente[i]<=0)naissance(e,i,false);else continue;
      }
      let r=e.rayon[i];
      // Pluie captée sur l'empreinte et le film avoisinant : flux proportionnel
      // à la surface, légèrement modulé par la position et la microtexture.
      const ajout=8.4*r*r*.000052*e.croissance[i]*h;
      e.volume[i]+=ajout;e.eauRecue+=ajout;limiterVolume(e,i);taille(e,i);r=e.rayon[i];
      e.ancienX[i]=e.x[i];e.ancienZ[i]=e.z[i];
      const seuil=2.1*e.ancrage[i]*(.00165/r)**2;
      const frein=seuil*(e.mobile[i] ? .55 : 1);
      let tx=0,tz=0;
      if(force>frein){
        const mob=(.018+16*r)*(1-frein/force);
        tx=ax*mob;tz=az*mob;
        const vit=Math.hypot(tx,tz);
        if(vit>.55){tx*=.55/vit;tz*=.55/vit;}
        e.mobile[i]=1;
      }
      const f=1-Math.exp(-h*(e.mobile[i] ? 15 : 22));
      e.vx[i]+=(tx-e.vx[i])*f;e.vz[i]+=(tz-e.vz[i])*f;
      if(force<=frein&&Math.hypot(e.vx[i],e.vz[i])<.0005){e.mobile[i]=0;e.vx[i]=e.vz[i]=0;}
      e.x[i]+=e.vx[i]*h;e.z[i]+=e.vz[i]*h;forme(e,i,h);
      if(e.x[i]<0||e.x[i]>L||Math.abs(e.z[i])>W/2){
        e.x[i]=clamp(e.x[i],0,L-1e-8);e.z[i]=clamp(e.z[i],-W/2+1e-8,W/2-1e-8);retirer(e,i,true);continue;
      }
      const c=celluleZ(e.z[i])*NX+celluleX(e.x[i]);
      e.suivant[i]=e.tete[c];e.tete[c]=i;
    }
    // Grille intrusive réutilisée; collision balayée des centres pour ne pas
    // traverser une petite perle entre deux pas. Cellule > deux empreintes
    // maximales + déplacement relatif sur un sous-pas à 120 Hz.
    for(let i=0;i<e.n;i++){
      if(!e.actif[i])continue;
      const cx=celluleX(e.x[i]),cz=celluleZ(e.z[i]);
      for(let z=Math.max(0,cz-1);z<=Math.min(NZ-1,cz+1);z++){
        for(let x=Math.max(0,cx-1);x<=Math.min(NX-1,cx+1);x++){
          for(let j=e.tete[z*NX+x];j>=0;j=e.suivant[j]){
            if(j<=i||!e.actif[j])continue;
            const dx=e.x[i]-e.x[j],dz=e.z[i]-e.z[j];
            const rr=e.rayon[i]*(1+.22*(e.etirement[i]-1))+e.rayon[j]*(1+.22*(e.etirement[j]-1));
            // Rejet large avant la distance au segment balayé.
            if(Math.abs(dx)>rr+.0092||Math.abs(dz)>rr+.0092)continue;
            const px=e.ancienX[i]-e.ancienX[j],pz=e.ancienZ[i]-e.ancienZ[j];
            const ux=dx-px,uz=dz-pz,d2=ux*ux+uz*uz;
            const t=d2>1e-18?clamp(-(px*ux+pz*uz)/d2,0,1):1;
            const sx=px+t*ux,sz=pz+t*uz;
            if(sx*sx+sz*sz<=rr*rr)fusion(e,i,j);
          }
        }
      }
    }
    e.temps+=h;
  }
  function avancer(e,dt,vitesse,inclinaison){
    // Une suspension d'onglet n'injecte pas plusieurs secondes de pluie.
    dt=clamp(fini(dt,0),0,.25);if(dt===0)return e;
    const v=clamp(fini(vitesse,0),-100,100);
    let tangage=0,roulis=0;
    if(typeof inclinaison==='number')tangage=fini(inclinaison,0);
    else if(inclinaison){
      tangage=fini(inclinaison.tangage,fini(inclinaison[0],0));
      roulis=fini(inclinaison.roulis,fini(inclinaison[1],0));
    }
    tangage=clamp(tangage,-Math.PI/2,Math.PI/2);roulis=clamp(roulis,-Math.PI/2,Math.PI/2);
    const ax=-9.81*Math.sin(tangage)-.0018*v*Math.abs(v),az=-9.81*Math.sin(roulis);
    const pas=Math.ceil(dt*120),h=dt/pas;
    for(let p=0;p<pas;p++)sousPas(e,h,ax,az);
    return e;
  }
  B.poste['gouttes-vernis-b']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
