(function(B){'use strict';
  B.poste=B.poste||{};
  // Panneau de vernis : x avant, z droite, mètres, centré sur l'origine.
  // Les rayons sont équivalents en volume (r³) ; allongement = grand/petit axe.
  // angle en radians depuis +x vers +z ; trace = longueur humide derrière la perle.
  // vitesse en m/s, inclinaison en radians (positive : pente vers l'arrière).
  const X=.55,Z=.36,PAS=1/120,MAILLE=.018, NX=62,NZ=40, RMAX=.008;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  function semence(g){
    if(Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function tirage(e){
    e.graine=(e.graine+0x6d2b79f5)>>>0;
    let t=Math.imul(e.graine^(e.graine>>>15),1|e.graine);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  // Micro-rayures longitudinales, poussière près des raccords et zones polies.
  // Le champ reste fixe sur la tôle : ni scintillement ni bruit temporel.
  function usure(e,x,z){
    const p=e.phase;
    const raccord=Math.max(0,1-(Z-Math.abs(z))/.045);
    const voile=.5+.5*Math.sin(37*x+19*z+p)*Math.cos(29*z-8*x+p);
    const rayure=Math.pow(.5+.5*Math.sin(178*z+9*x+2*p+1.4*Math.sin(13*x+p)),12)*(.24+.76*Math.sin(17*x+p)**2);
    return clamp(.12+.32*voile+.32*rayure+.27*raccord,0,1);
  }
  function forme(e,i){
    const r=e.rayon[i], u=Math.hypot(e.vx[i],e.vz[i]);
    const a=1+.13*e.usure[i]+Math.min(1.65,u*4.8);
    e.allongement[i]=a;
    e.hauteur[i]=r*(.94-.22*e.usure[i])/Math.sqrt(a);
    e.asymetrie[i]=Math.min(.22,.035+.13*e.usure[i]+.16*u);
    if(u>.0003)e.angle[i]=Math.atan2(e.vz[i],e.vx[i]);
  }
  function naissance(e,i,initial){
    let x=(tirage(e)*2-1)*(X-.006),z=(tirage(e)*2-1)*(Z-.006);
    // Quelques sites de nucléation près des joints, pas de bandes uniformes.
    if(tirage(e)<.23)z=(tirage(e)<.5?-1:1)*(Z-.008-.044*tirage(e));
    if(tirage(e)<.30){
      const xx=(tirage(e)*2-1)*(X-.006),zz=(tirage(e)*2-1)*(Z-.006);
      if(usure(e,xx,zz)>usure(e,x,z)+.04){x=xx;z=zz;}
    }
    const u=tirage(e),v=tirage(e);
    const r=initial?(u<.50?.00035+.00105*v:u<.92?.0014+.00165*v:.00305+.00135*v):
      (u<.84?.00035+.0008*v:.00115+.0009*v);
    e.x[i]=x;e.z[i]=z;e.rayon[i]=r;
    e.vx[i]=0;e.vz[i]=0;e.angle[i]=(tirage(e)-.5)*.8;e.trace[i]=0;
    e.age[i]=0;e.attente[i]=0;e.usure[i]=usure(e,x,z);
    e.accroche[i]=.78+.44*tirage(e);
    forme(e,i);
  }
  function creer(n,graine){
    n=clamp(Math.floor(fini(n,1200)),0,8192);
    const e={n,graine:semence(graine),phase:0,reste:0,fusions:0,sorties:0,
      x:new Float32Array(n),z:new Float32Array(n),rayon:new Float32Array(n),
      hauteur:new Float32Array(n),allongement:new Float32Array(n),angle:new Float32Array(n),asymetrie:new Float32Array(n),
      vx:new Float32Array(n),vz:new Float32Array(n),trace:new Float32Array(n),
      usure:new Float32Array(n),accroche:new Float32Array(n),age:new Float32Array(n),
      attente:new Float32Array(n),tetes:new Int32Array(NX*NZ),suivant:new Int32Array(n)};
    e.phase=tirage(e)*Math.PI*2;
    for(let i=0;i<n;i++)naissance(e,i,true);
    return e;
  }
  function vider(e,i){
    e.rayon[i]=0;e.hauteur[i]=0;e.allongement[i]=1;e.asymetrie[i]=0;e.trace[i]=0;
    e.vx[i]=0;e.vz[i]=0;e.age[i]=0;e.attente[i]=.22+1.6*tirage(e);
  }
  const cx=x=>clamp(Math.floor((x+X)/MAILLE),0,NX-1);
  const cz=z=>clamp(Math.floor((z+Z)/MAILLE),0,NZ-1);
  function pas(e,vitesse,pente){
    const n=e.n, h=PAS;
    const air=vitesse*Math.abs(vitesse)*.00115;
    const grav=9.81*Math.sin(pente);
    const amort=1-Math.exp(-h*12);
    e.tetes.fill(-1);
    for(let i=0;i<n;i++){
      let r=e.rayon[i];
      if(!r){
        e.attente[i]-=h;
        if(e.attente[i]>0)continue;
        naissance(e,i,false);r=e.rayon[i];
      }
      let x=e.x[i],z=e.z[i];
      const sale=usure(e,x,z);
      e.usure[i]=sale;e.age[i]+=h;
      // Apport d'eau réparti sur la surface et collecté dans la microtexture.
      r=Math.min(RMAX,r+h*(.000050+.000035*sale)*(1-r/RMAX));
      e.rayon[i]=r;
      const fx=-air-grav, fz=1.6*z/Z+.22*Math.sin(24*x+e.phase)*sale;
      const force=Math.hypot(fx,fz);
      // Hystérésis de ligne de contact : une petite goutte reste accrochée,
      // la même goutte en mouvement peut franchir un site légèrement collant.
      const mobile=Math.hypot(e.vx[i],e.vz[i])>.008;
      const seuil=(1.9+3.1*sale)*e.accroche[i]*(.00145/Math.max(r,.0002))*(mobile?.62:1);
      const libre=Math.max(0,force-seuil);
      const cible=Math.min(.68,libre*(.057+.026*sale));
      const k=force>1e-8?cible/force:0;
      const vx=e.vx[i]+(fx*k-e.vx[i])*amort;
      const vz=e.vz[i]+(fz*k-e.vz[i])*amort;
      e.vx[i]=Math.abs(vx)<.00001?0:vx;e.vz[i]=Math.abs(vz)<.00001?0:vz;
      x+=e.vx[i]*h;z+=e.vz[i]*h;
      if(x<-X||x>X||z<-Z||z>Z){vider(e,i);e.sorties++;continue;}
      e.x[i]=x;e.z[i]=z;
      const u=Math.hypot(vx,vz);
      e.trace[i]=Math.min(.038+.052*(1-sale),e.trace[i]*Math.exp(-h*(.85+1.8*sale))+h*u*(.42+.32*(1-sale)));
      forme(e,i);
      const c=cz(z)*NX+cx(x);
      e.suivant[i]=e.tetes[c];e.tetes[c]=i;
    }
    // Grille intrusive préallouée. Une paire ne passe qu'une fois ; une
    // fusion conserve le volume et l'impulsion, puis libère un emplacement.
    for(let i=0;i<n;i++){
      if(!e.rayon[i])continue;
      const a=cx(e.x[i]),b=cz(e.z[i]);
      for(let iz=Math.max(0,b-1);iz<=Math.min(NZ-1,b+1);iz++){
        for(let ix=Math.max(0,a-1);ix<=Math.min(NX-1,a+1);ix++){
          for(let j=e.tetes[iz*NX+ix];j!==-1;j=e.suivant[j]){
            if(j<=i||!e.rayon[j])continue;
            const ri=e.rayon[i],rj=e.rayon[j],dx=e.x[j]-e.x[i],dz=e.z[j]-e.z[i];
            const d=(ri+rj)*.92;
            if(dx*dx+dz*dz>d*d)continue;
            const mi=ri*ri*ri,mj=rj*rj*rj,m=mi+mj;
            if(m>RMAX*RMAX*RMAX)continue;
            const f=mj/m;
            e.x[i]+=dx*f;e.z[i]+=dz*f;
            e.vx[i]+=(e.vx[j]-e.vx[i])*f;e.vz[i]+=(e.vz[j]-e.vz[i])*f;
            e.rayon[i]=Math.cbrt(m);
            e.accroche[i]+=(e.accroche[j]-e.accroche[i])*f;
            e.usure[i]=usure(e,e.x[i],e.z[i]);
            e.trace[i]=Math.max(e.trace[i],e.trace[j]);
            forme(e,i);vider(e,j);e.fusions++;
          }
        }
      }
    }
  }
  function avancer(e,dt,vitesse,inclinaison){
    if(!e||!e.n||!Number.isFinite(dt)||dt<=0)return e;
    vitesse=clamp(fini(vitesse,0),-120,120);
    inclinaison=clamp(fini(inclinaison,0),-Math.PI/2,Math.PI/2);
    e.reste+=Math.min(.25,dt);
    while(e.reste+1e-12>=PAS){pas(e,vitesse,inclinaison);e.reste-=PAS;}
    if(e.reste<0)e.reste=0;
    return e;
  }
  B.poste['gouttes-vernis-d']={creer,avancer};
})(globalThis.BITUME=globalThis.BITUME||{});
