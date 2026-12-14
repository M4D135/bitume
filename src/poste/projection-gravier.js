(function(B){'use strict';B.poste=B.poste||{};
  // Mètres, secondes, x avant, y haut, z droite. Diamètre physique 2 mm.
  // Le registre ne conserve aucun état : chaque création possède ses buffers.
  const R=.001, G=9.81, MAX=1024, VOIX=24, VARIANTES=8;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  const fini=(v,d=0)=>Number.isFinite(v)?v:d;
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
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
  function creer(o){
    o=o&&typeof o==='object'?o:{};
    const n=Math.floor(borne(fini(o.capacite,512),1,MAX));
    const taux=Math.floor(borne(fini(o.taux,48000),8000,96000));
    const longueur=Math.ceil(.026*taux), banque=new Float32Array(longueur*VARIANTES);
    const audio={graine:graineEntiere(o.graine)^0x85ebca6b};
    // Impacts brefs : bruit minéral, résonances métalliques amorties, sans DC.
    for(let k=0;k<VARIANTES;k++){
      const f=1250+240*k, h=2950+137*k, off=k*longueur;
      let somme=0, poids=0, pic=0, precedent=0;
      for(let j=0;j<longueur;j++){
        const t=j/taux, u=j/(longueur-1), w=Math.sin(Math.PI*u);
        const bruit=2*tirage(audio)-1;
        const v=w*(.78*(bruit-precedent)*Math.exp(-t*570)+
          .68*Math.sin(2*Math.PI*f*t)*Math.exp(-t*270)+
          .27*Math.sin(2*Math.PI*h*t)*Math.exp(-t*390));
        precedent=bruit;banque[off+j]=v;somme+=v;poids+=w;
      }
      for(let j=0;j<longueur;j++){
        const v=banque[off+j]-somme/poids*Math.sin(Math.PI*j/(longueur-1));
        banque[off+j]=v;pic=Math.max(pic,Math.abs(v));
      }
      for(let j=0;j<longueur;j++)banque[off+j]*=.64/Math.max(pic,1e-9);
      banque[off]=banque[off+longueur-1]=0;
    }
    const phase=new Int32Array(VOIX);phase.fill(-1);
    const libres=new Uint16Array(n);for(let i=0;i<n;i++)libres[i]=n-1-i;
    return {capacite:n,taux,diametre:2*R,graine:graineEntiere(o.graine),
      positions:new Float64Array(3*n),vitesses:new Float64Array(3*n),
      actifs:new Uint8Array(n),rebonds:new Uint8Array(n),ages:new Float64Array(n),
      nuances:new Uint8Array(n),delais:new Float64Array(n),reste:new Float64Array(2),
      nombre:0,libres,sommet:n,impacts:0,dernierImpact:new Float64Array(5),
      sonAlea:{graine:graineEntiere(o.graine)^0xc2b2ae35},
      banque,longueur,phase,variant:new Uint8Array(VOIX),
      gainG:new Float64Array(VOIX),gainD:new Float64Array(VOIX),voix:0};
  }
  // Émission par roue : origine au contact, vitesse longitudinale du véhicule,
  // patinage et densité de gravier 0..1, cap en radians, côté -1/+1.
  // Les deux roues ont leurs propres fractions d'émission. Retour : nombre émis.
  function emettre(e,dt,x,y,z,vitesse,patinage=0,cap=0,cote=1,densite=1){
    dt=borne(fini(dt),0,.25);vitesse=borne(fini(vitesse),-100,100);
    patinage=borne(fini(patinage),0,1);densite=borne(fini(densite),0,1);
    if(!dt||!densite||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return 0;
    const abs=Math.abs(vitesse), taux=densite*Math.min(180,abs*(2.5+5*patinage));
    const side=cote<0?-1:1, roue=side<0?0:1;
    const ancien=e.reste[roue],total=ancien+taux*dt, compte=Math.floor(total);
    e.reste[roue]=total-compte;
    const co=Math.cos(fini(cap)),si=Math.sin(fini(cap)), sens=vitesse<0?-1:1;
    let emis=0;
    for(let k=0;k<compte;k++){
      if(!e.sommet)break;
      const i=e.libres[--e.sommet];
      const j=3*i, u=tirage(e), v=tirage(e), w=tirage(e);
      const attente=(k+1-ancien)/taux;
      e.delais[i]=attente;
      const energie=Math.min(13,abs*(.15+.23*patinage));
      // Queue arrière dominante ; quelques éclats remontent vers le passage de roue.
      const longitudinal=sens*energie*(u<.12?.15+.55*v:-.32-.68*v);
      const lateral=side*borne(energie*(w<.18?-.18-.22*tirage(e):.12+.43*tirage(e)),-5,5);
      const le=sens*(-.065+.085*tirage(e)),la=(tirage(e)-.5)*.13;
      e.positions[j]=x+co*(vitesse*attente+le)-si*la;
      e.positions[j+1]=y+R+.008+.022*tirage(e);
      e.positions[j+2]=z+si*(vitesse*attente+le)+co*la;
      e.vitesses[j]=(vitesse+longitudinal)*co-lateral*si;
      e.vitesses[j+1]=Math.min(4.5,.35+energie*(.16+.43*tirage(e)));
      e.vitesses[j+2]=(vitesse+longitudinal)*si+lateral*co;
      e.nuances[i]=Math.floor(4*tirage(e));e.ages[i]=0;e.rebonds[i]=0;
      e.actifs[i]=1;e.nombre++;emis++;
    }
    return emis;
  }
  // Temps d'entrée exact d'une parabole dans une boîte locale dilatée de R.
  // Deux tranches horizontales, puis intersection verticale quadratique.
  // Renvoie Infinity en l'absence de contact ; les vitesses sont relatives.
  function collision(x,y,z,vx,vy,vz,duree,b,k=0){
    if(!Number.isFinite(duree)||duree<0)return Infinity;
    let debut=0,fin=duree;
    for(let a=0;a<3;a+=2){
      const p=a===0?x:z,v=a===0?vx:vz,lo=b[k+a]-R,hi=b[k+3+a]+R;
      if(!Number.isFinite(p)||!Number.isFinite(v)||!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi)return Infinity;
      if(Math.abs(v)<1e-12){if(p<lo||p>hi)return Infinity;continue;}
      let t=(lo-p)/v,u=(hi-p)/v;
      if(t>u){const tmp=t;t=u;u=tmp;}
      debut=Math.max(debut,t);fin=Math.min(fin,u);
      if(debut>fin)return Infinity;
    }
    const lo=b[k+1]-R,hi=b[k+4]+R;
    if(!Number.isFinite(y)||!Number.isFinite(vy)||!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi)return Infinity;
    const h=y+vy*debut-.5*G*debut*debut;
    if(h>=lo&&h<=hi)return debut;
    const cible=h<lo?lo:hi,disc=vy*vy+2*G*(y-cible);
    if(disc<0)return Infinity;
    const t=(vy+(h<lo?-1:1)*Math.sqrt(disc))/G;
    return t>=debut-1e-12&&t<=fin+1e-12?borne(t,debut,fin):Infinity;
  }
  function impact(e,x,y,z,v,pan){
    e.impacts++;const a=e.dernierImpact;
    a[0]=x;a[1]=y;a[2]=z;a[3]=v;a[4]=pan;
    let i=e.voix;
    for(let k=0;k<VOIX&&e.phase[i]>=0;k++)i=(i+1)%VOIX;
    if(e.phase[i]>=0)return; // Pas de coupure audible si la polyphonie est pleine.
    e.voix=(i+1)%VOIX;
    e.phase[i]=0;e.variant[i]=Math.floor(tirage(e.sonAlea)*VARIANTES);
    const gain=borne(v/18,.055,.65);
    e.gainG[i]=gain*Math.sqrt((1-pan)*.5);
    e.gainD[i]=gain*Math.sqrt((1+pan)*.5);
  }
  function retirer(e,i){e.actifs[i]=0;e.nombre--;e.libres[e.sommet++]=i;}
  // Boîtes de carrosserie locales [xmin,ymin,zmin,xmax,ymax,zmax,...].
  // Pose au début du pas [x,y,z,cap,vx,vy,vz], translation linéaire et cap fixe.
  // Contacts sol et carrosserie résolus sur la parabole, sans sous-pas ni tunnel.
  function avancer(e,dt,sol=0,boites=null,pose=null){
    dt=borne(fini(dt),0,.25);sol=fini(sol);
    if(!dt)return 0;
    const avant=e.impacts, px=pose?fini(pose[0]):0,py=pose?fini(pose[1]):0,pz=pose?fini(pose[2]):0;
    const cap=pose?fini(pose[3]):0,co=Math.cos(cap),si=Math.sin(cap);
    const cx=pose?fini(pose[4]):0,cy=pose?fini(pose[5]):0,cz=pose?fini(pose[6]):0;
    for(let i=0;i<e.capacite;i++){
      if(!e.actifs[i])continue;
      let t=e.delais[i];
      if(t>=dt){e.delais[i]=Math.max(0,t-dt);continue;}
      e.delais[i]=0;
      const j=i*3,p=e.positions,v=e.vitesses;
      // Au plus deux segments : vol libre puis unique rebond amorti.
      while(t<dt&&e.actifs[i]){
        const h=dt-t,ox=px+cx*t,oy=py+cy*t,oz=pz+cz*t;
        const x=p[j],y=Math.max(sol+R,p[j+1]),z=p[j+2];
        const vx=v[j],vy=v[j+1],vz=v[j+2];
        const tSol=(vy+Math.sqrt(vy*vy+2*G*Math.max(0,y-sol-R)))/G;
        let touche=Infinity;
        if(boites){
          const lx=co*(x-ox)+si*(z-oz),lz=-si*(x-ox)+co*(z-oz),rvx=vx-cx,rvz=vz-cz;
          for(let k=0;k+5<boites.length;k+=6){
            const f=collision(lx,y-oy,lz,co*rvx+si*rvz,vy-cy,-si*rvx+co*rvz,Math.min(h,tSol),boites,k);
            if(f<touche)touche=f;
          }
        }
        const q=Math.min(h,tSol,touche);
        p[j]=x+vx*q;p[j+1]=Math.max(sol+R,y+vy*q-.5*G*q*q);p[j+2]=z+vz*q;
        v[j+1]=vy-G*q;e.ages[i]+=q;t+=q;
        if(touche<=h&&touche<=tSol){
          const pan=borne((-si*(p[j]-ox-cx*q)+co*(p[j+2]-oz-cz*q))/.9,-1,1);
          impact(e,p[j],p[j+1],p[j+2],Math.hypot(vx-cx,v[j+1]-cy,vz-cz),pan);
          retirer(e,i);break;
        }
        if(tSol<=h){
          const rebond=-v[j+1]*.23;p[j+1]=sol+R;
          if(e.rebonds[i]>=1||rebond<.48){retirer(e,i);break;}
          e.rebonds[i]++;v[j]=vx*.56;v[j+2]=vz*.56;v[j+1]=rebond;
        }else break;
      }
      if(e.actifs[i]&&e.ages[i]>2.5)retirer(e,i);
    }
    return e.impacts-avant;
  }
  // Sorties fournies par l'appelant, écrasées et bornées. Les voix et la banque
  // sont préallouées ; appeler à la fréquence audio de la création.
  function rendreSon(e,gauche,droite){
    const n=Math.min(gauche.length,droite.length),l=e.longueur;
    for(let j=0;j<n;j++){
      let g=0,d=0;
      for(let i=0;i<VOIX;i++){
        const ph=e.phase[i];if(ph<0)continue;
        const v=e.banque[e.variant[i]*l+ph];g+=v*e.gainG[i];d+=v*e.gainD[i];
        e.phase[i]=ph+1<l?ph+1:-1;
      }
      gauche[j]=borne(g,-.88,.88);droite[j]=borne(d,-.88,.88);
    }
    for(let j=n;j<gauche.length;j++)gauche[j]=0;
    for(let j=n;j<droite.length;j++)droite[j]=0;
    return n;
  }
  // Teintes minérales linéaires pour le rendu de positions actives (sans traînées).
  B.poste['projection-gravier']={creer,emettre,avancer,collision,rendreSon,diametre:2*R,
    couleurs:[[.12,.105,.086],[.19,.17,.145],[.095,.105,.11],[.28,.25,.21]]};
})(globalThis.BITUME=globalThis.BITUME||{});
