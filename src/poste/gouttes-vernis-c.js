(function(B){'use strict';B.poste=B.poste||{};
  // Patch tangent de carrosserie : x avant, z droite, y hauteur au-dessus du vernis.
  // Domaine 1,20 x 0,60 m, centré. Toutes les longueurs en mètres, vitesse en m/s,
  // dt en secondes. Inclinaison en radians : positive = descente vers -x ;
  // [tangage, roulis] accepte aussi une descente vers +z.
  // Une calotte aplatie, une empreinte elliptique et une traîne orientée :
  // aucun éclat peint dans les données, le relief doit réfracter la scène.
  const X=.60,Z=.30,C=.0125,NX=96,NZ=48,H=1/120,RMAX=.0055;
  const TAU=2*Math.PI;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fin=(v,d=0)=>Number.isFinite(v)?v:d;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function rand(e){
    e.graine=(e.graine+0x6d2b79f5)>>>0;
    let t=Math.imul(e.graine^(e.graine>>>15),1|e.graine);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  // volume est le volume réel d'une calotte circulaire, angle de contact nominal
  // ~62 degrés (h/r=.60). Déformation à volume constant par affinité du plan.
  const K=Math.PI*.60*(3+.60*.60)/6;
  function forme(e,i){
    const r=Math.cbrt(e.volume[i]/K),v=Math.hypot(e.vx[i],e.vz[i]);
    const a=1+Math.min(1.35,v*2.7);
    e.rayon[i]=r;
    e.longueur[i]=2*r*a;
    e.largeur[i]=2*r/a;
    e.hauteur[i]=.60*r;
    e.trainee[i]=Math.min(.040,Math.max(0,v-.045)*.065+r*(a-1));
    // Film résiduel, effilé vers l’arrière : dimensions au raccord de la calotte.
    e.hauteurTrainee[i]=e.trainee[i]>0?Math.min(.00038,.19*r):0;
    e.largeurTrainee[i]=e.trainee[i]>0?1.18*r/a:0;
    if(v>.0001)e.angle[i]=Math.atan2(e.vz[i],e.vx[i]);
  }
  function naitre(e,i,initial){
    e.x[i]=(rand(e)*2-1)*(X-.006);
    e.z[i]=(rand(e)*2-1)*(Z-.006);
    const q=rand(e),r=initial?.00048+.0031*q*q:.00048+.00105*q*q;
    e.volume[i]=K*r*r*r;
    // Hystérésis locale de l'angle de contact et alimentation irrégulière.
    e.adhesion[i]=.65+.80*rand(e);
    e.apport[i]=(.07+.28*rand(e))*1e-9;
    e.vx[i]=e.vz[i]=0;e.angle[i]=rand(e)*TAU;
    e.attente[i]=0;e.actif[i]=1;forme(e,i);
  }
  function creer(n,graine){
    n=clamp(Math.floor(fin(n,320)),0,8192);
    const e={n,graine:seed(graine),temps:0,reste:0,fusions:0,pertes:0,
      tete:new Int32Array(NX*NZ),suivant:new Int32Array(n),actif:new Uint8Array(n)};
    for(const nom of ['x','z','rayon','hauteur','longueur','largeur','angle','trainee',
      'vx','vz','volume','adhesion','apport','attente','hauteurTrainee','largeurTrainee'])e[nom]=new Float32Array(n);
    for(let i=0;i<n;i++)naitre(e,i,true);
    return e;
  }
  function eteindre(e,i){
    e.actif[i]=0;e.volume[i]=e.rayon[i]=e.hauteur[i]=e.longueur[i]=e.largeur[i]=e.trainee[i]=0;
    e.hauteurTrainee[i]=e.largeurTrainee[i]=0;
    e.vx[i]=e.vz[i]=0;e.attente[i]=.18+1.15*rand(e);
  }
  function celluleX(x){return clamp(Math.floor((x+X)/C),0,NX-1);}
  function celluleZ(z){return clamp(Math.floor((z+Z)/C),0,NZ-1);}
  function pas(e,vent,gx,gz){
    e.temps+=H;
    e.tete.fill(-1);
    const n=e.n;
    for(let i=0;i<n;i++){
      if(!e.actif[i]){
        e.attente[i]-=H;
        if(e.attente[i]<=0)naitre(e,i,false);
        else continue;
      }
      e.volume[i]+=e.apport[i]*H;
      const r=Math.cbrt(e.volume[i]/K);
      // Traînée de l'air dans la couche limite, gravité et seuil capillaire ~1/r².
      const fx=gx-vent*vent*.38*r,fz=gz;
      const f=Math.hypot(fx,fz),v=Math.hypot(e.vx[i],e.vz[i]);
      const seuil=3.1e-6*e.adhesion[i]/(r*r)*(v>.008?.55:1);
      const surplus=f>seuil?1-seuil/f:0;
      const frein=Math.exp(-H*(12+10/(1+1000*r)));
      e.vx[i]=clamp(e.vx[i]*frein+fx*surplus*H,-1.7,1.7);
      e.vz[i]=clamp(e.vz[i]*frein+fz*surplus*H,-1.7,1.7);
      if(!surplus&&v<.001)e.vx[i]=e.vz[i]=0;
      e.x[i]+=e.vx[i]*H;e.z[i]+=e.vz[i]*H;
      if(r>RMAX||Math.abs(e.x[i])>X||Math.abs(e.z[i])>Z){
        e.pertes++;eteindre(e,i);continue;
      }
      forme(e,i);
      const c=celluleX(e.x[i])+NX*celluleZ(e.z[i]);
      e.suivant[i]=e.tete[c];e.tete[c]=i;
    }
    // Recherche locale, jamais de liste temporaire. Test du rayon de contact
    // dans l'axe de chaque empreinte allongée, pas de fusion avec la traîne fine.
    for(let i=0;i<n;i++){
      if(!e.actif[i])continue;
      const cx=celluleX(e.x[i]),cz=celluleZ(e.z[i]);
      const portee=Math.ceil((e.longueur[i]*.5+2.35*RMAX)/C);
      for(let iz=Math.max(0,cz-portee);iz<=Math.min(NZ-1,cz+portee);iz++){
        for(let ix=Math.max(0,cx-portee);ix<=Math.min(NX-1,cx+portee);ix++){
          for(let j=e.tete[ix+NX*iz];j>=0;j=e.suivant[j]){
            if(j<=i||!e.actif[j]||!e.actif[i])continue;
            const dx=e.x[j]-e.x[i],dz=e.z[j]-e.z[i],d2=dx*dx+dz*dz;
            const max=(e.longueur[i]+e.longueur[j])*.5;
            if(d2>=max*max)continue;
            const d=Math.sqrt(d2),ux=d?dx/d:1,uz=d?dz/d:0;
            const ai=ux*Math.cos(e.angle[i])+uz*Math.sin(e.angle[i]);
            const aj=ux*Math.cos(e.angle[j])+uz*Math.sin(e.angle[j]);
            const bi=2/e.longueur[i],ci=2/e.largeur[i];
            const bj=2/e.longueur[j],cj=2/e.largeur[j];
            const ri=1/Math.sqrt(ai*ai*bi*bi+Math.max(0,1-ai*ai)*ci*ci);
            const rj=1/Math.sqrt(aj*aj*bj*bj+Math.max(0,1-aj*aj)*cj*cj);
            if(d>ri+rj)continue;
            const vi=e.volume[i],vj=e.volume[j],total=vi+vj,w=vj/total;
            e.x[i]+=dx*w;e.z[i]+=dz*w;
            e.vx[i]+=(e.vx[j]-e.vx[i])*w;e.vz[i]+=(e.vz[j]-e.vz[i])*w;
            e.volume[i]=total;e.apport[i]=Math.max(e.apport[i],e.apport[j]);
            e.adhesion[i]=Math.min(e.adhesion[i],e.adhesion[j]);
            eteindre(e,j);e.fusions++;
            if(total>K*RMAX**3){e.pertes++;eteindre(e,i);}
            else forme(e,i);
          }
        }
      }
    }
  }
  function avancer(e,dt,vitesse,inclinaison){
    const v=clamp(Math.abs(fin(vitesse)),0,120);
    const tang=clamp(fin(typeof inclinaison==='number'?inclinaison:inclinaison?.[0]),-Math.PI/2,Math.PI/2);
    const roul=clamp(fin(inclinaison?.[1]),-Math.PI/2,Math.PI/2);
    const gx=-9.81*Math.sin(tang),gz=9.81*Math.sin(roul)*Math.cos(tang);
    // Sous-pas fixes, pause longue bornée à 250 ms ; aucune allocation ici.
    e.reste+=clamp(fin(dt),0,.25);
    while(e.reste+1e-12>=H){e.reste-=H;pas(e,v,gx,gz);}
    if(e.reste<0)e.reste=0;
    return e;
  }
  B.poste['gouttes-vernis-c']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
