(function(B){'use strict';B.poste=B.poste||{};
  // Surfaces rectangulaires exposées, dans le repère local de la voiture (m).
  // origine = centre, u = tangente, normale = extérieure, v = u × normale.
  // longueur selon u, largeur selon v. mat: 'carbone', 7.125 ou 'inox'.
  // Toute mémoire appartient à l'état renvoyé par creer ; aucun état global mobile.
  const NOM='poste-goutte-pluie-carrosserie', MIN=.002, MAX=.005, PAS=1/60;
  const GRAVITE=Object.freeze([0,-9.81,0]), ZERO=Object.freeze([0,0,0]);
  const borne=(x,a,b)=>Math.max(a,Math.min(b,x));
  const nombre=(x,d=0)=>Number.isFinite(x)?x:d;
  const volume=d=>Math.PI*.84*d*d*d/12; // calotte h=.42 d, volume équivalent analytique
  const diametre=v=>Math.cbrt(v*12/(Math.PI*.84));
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 236;
  }
  function alea(e){e.graine=(e.graine+0x6d2b79f5)>>>0;let t=Math.imul(e.graine^e.graine>>>15,1|e.graine);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;}
  // Vitesse limite tangentielle (m/s), hystérésis capillaire approchée.
  function mobilite(d,pente,inox){
    const taille=borne((nombre(d,MIN)-MIN)/(MAX-MIN),0,1);
    const seuil=(inox?.28:.38)-.22*taille;
    return .024*(.18+.82*taille)*borne((nombre(pente)-seuil)/(1-seuil),0,1);
  }
  function vecteur(a,d){return a&&Number.isFinite(a[0])&&Number.isFinite(a[1])&&Number.isFinite(a[2])?[a[0],a[1],a[2]]:d.slice();}
  function produit(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  function unit(a){const l=Math.hypot(a[0],a[1],a[2]);return l>1e-10&&Number.isFinite(l)?a.map(x=>x/l):null;}
  function surface(s){
    if(!s||!(s.mat==='carbone'||s.mat===7.125||s.mat==='inox'))return null;
    const L=borne(nombre(s.longueur),0,5),l=borne(nombre(s.largeur),0,5);
    if(L<MAX||l<MAX)return null;
    const n=unit(vecteur(s.normale,[0,1,0]))||[0,1,0];
    let t=vecteur(s.u,[1,0,0]),dot=produit(t,n);
    let u=unit(t.map((x,i)=>x-dot*n[i]));
    if(!u){t=Math.abs(n[0])<.9?[1,0,0]:[0,0,1];dot=produit(t,n);u=unit(t.map((x,i)=>x-dot*n[i]));}
    const v=[u[1]*n[2]-u[2]*n[1],u[2]*n[0]-u[0]*n[2],u[0]*n[1]-u[1]*n[0]];
    return {origine:vecteur(s.origine,ZERO),u,n,v,L,l,inox:s.mat==='inox',aire:L*l,cumul:0,gu:0,gv:0,pente:0};
  }
  // Calotte ouverte de 140 triangles, diamètre unité. Normales sphériques lisses.
  // La matrice de normale du rendu doit tenir compte de l'échelle non uniforme.
  function calotte(){
    const tri=[],anneaux=[],normales=[],n=20;
    for(let k=0;k<4;k++){
      const a=k*Math.PI/8,ps=[],ns=[];
      for(let j=0;j<n;j++){const b=j*2*Math.PI/n,x=Math.cos(a)*Math.cos(b),z=Math.cos(a)*Math.sin(b),y=Math.sin(a);ps.push([x*.5,y*.5,z*.5]);ns.push([x,y,z]);}
      anneaux.push(ps);normales.push(ns);
    }
    for(let k=0;k<3;k++)for(let j=0;j<n;j++){
      const h=(j+1)%n,p=anneaux[k],q=anneaux[k+1],a=normales[k],b=normales[k+1];
      tri.push([p[j],q[j],q[h],a[j],b[j],b[h]],[p[j],q[h],p[h],a[j],b[h],a[h]]);
    }
    for(let j=0;j<n;j++){const h=(j+1)%n;tri.push([anneaux[3][j],[0,.5,0],anneaux[3][h],normales[3][j],[0,1,0],normales[3][h]]);}
    return tri;
  }
  const FORME=calotte();
  // Pool fixe. Les objets de rendu sont réutilisés, y compris les vecteurs.
  function creer(o){
    o=o&&typeof o==='object'?o:{};
    const surfaces=[],entree=Array.isArray(o.surfaces)?o.surfaces:[{mat:'carbone',longueur:.25,largeur:.15}];
    let aire=0;
    for(let i=0;i<entree.length&&i<64;i++){const s=surface(entree[i]);if(s){aire+=s.aire;s.cumul=aire;surfaces.push(s);}}
    const capacite=borne(Math.floor(nombre(o.capacite,192)),1,256),gouttes=new Array(capacite),objets=new Array(capacite);
    for(let i=0;i<capacite;i++){
      const objet={shape:NOM,p:[0,0,0],s:[0,0,0],r:[0,0,0],mat:19,color:[.19,.22,.25],surface:'object',overlay:false};
      objets[i]=objet;gouttes[i]={active:false,surface:0,u:0,v:0,d:MIN,du:0,dv:0,objet};
    }
    return {surfaces,aire,capacite,gouttes,objets,visibles:0,actives:0,graine:graineEntiere(o.graine),
      reste:0,naissances:0,densite:borne(nombre(o.densite,820),0,4000),fusion:0,ecoule:0,evapore:0,recu:0};
  }
  function allongement(d,vitesse){return Math.min(1+.18*borne(vitesse/.024,0,1),MAX/d,d/MIN);}
  function horsBord(g,s){
    const vitesse=Math.hypot(g.du,g.dv),a=allongement(g.d,vitesse),c=vitesse>1e-8?g.du/vitesse:1,k=vitesse>1e-8?g.dv/vitesse:0;
    const ru=g.d*.5*Math.hypot(a*c,k/a),rv=g.d*.5*Math.hypot(a*k,c/a);
    return Math.abs(g.u)+ru>s.L*.5||Math.abs(g.v)+rv>s.l*.5;
  }
  function poser(e,i){
    const g=e.gouttes[i],s=e.surfaces[g.surface],o=g.objet;
    const vitesse=Math.hypot(g.du,g.dv),allonge=allongement(g.d,vitesse);
    const c=vitesse>1e-8?g.du/vitesse:1,k=vitesse>1e-8?g.dv/vitesse:0;
    const x0=s.u[0]*c+s.v[0]*k,x1=s.u[1]*c+s.v[1]*k,x2=s.u[2]*c+s.v[2]*k;
    const z2=x0*s.n[1]-x1*s.n[0];
    for(let j=0;j<3;j++)o.p[j]=s.origine[j]+g.u*s.u[j]+g.v*s.v[j]+.00003*s.n[j];
    o.s[0]=g.d*allonge;o.s[1]=.84*g.d;o.s[2]=g.d/allonge;
    // Euler FERRO, même convention que eau-carrosserie.js ; x est la direction de glisse.
    o.r[1]=-Math.asin(borne(x2,-1,1));
    if(Math.abs(x2)>1-1e-12){o.r[0]=Math.atan2(-x2*s.n[0],s.n[1]);o.r[2]=0;}
    else{o.r[0]=Math.atan2(s.n[2],z2);o.r[2]=Math.atan2(x1,x0);}
    o.color[0]=s.inox?.34:.15;o.color[1]=s.inox?.35:.16;o.color[2]=s.inox?.36:.17;
  }
  // Insertion explicite pour les impacts externes, déterministe, sans allocation.
  function deposer(e,indice,u,v,d){
    const s=Number.isInteger(indice)?e.surfaces[indice]:null;
    if(!s||!Number.isFinite(u)||!Number.isFinite(v)||!Number.isFinite(d)||d<MIN||d>MAX||Math.abs(u)>s.L*.5-d*.5||Math.abs(v)>s.l*.5-d*.5)return false;
    for(let i=0;i<e.capacite;i++)if(!e.gouttes[i].active){
      const g=e.gouttes[i];g.active=true;g.surface=indice;g.u=u;g.v=v;g.d=d;g.du=0;g.dv=0;e.actives++;e.recu+=volume(d);poser(e,i);return true;
    }
    return false;
  }
  function retirer(e,g){
    g.active=false;e.actives--;const o=g.objet;
    for(let i=0;i<3;i++){o.s[i]=0;o.p[i]=0;o.r[i]=0;}
    o.color[0]=.19;o.color[1]=.22;o.color[2]=.25;
  }
  function pas(e,pluie,gx,gy,gz,wx,wy,wz){
    for(let i=0;i<e.surfaces.length;i++){
      const s=e.surfaces[i],x=gx/9.81+.018*wx,y=gy/9.81+.018*wy,z=gz/9.81+.018*wz;
      s.gu=x*s.u[0]+y*s.u[1]+z*s.u[2];s.gv=x*s.v[0]+y*s.v[1]+z*s.v[2];s.pente=Math.hypot(s.gu,s.gv);
    }
    // Arrivées uniformes en aire et distribution dominée par les petites perles.
    e.naissances=Math.min(e.capacite,e.naissances+e.aire*e.densite*pluie*PAS);
    while(e.naissances>=1){
      e.naissances--;
      if(e.actives===e.capacite)continue;
      const a=alea(e)*e.aire;let k=0;while(k+1<e.surfaces.length&&a>=e.surfaces[k].cumul)k++;
      const s=e.surfaces[k];if(!s)continue;
      const t=alea(e),d=MIN+(MAX-MIN)*t*Math.sqrt(t);
      deposer(e,k,(alea(e)-.5)*(s.L-d),(alea(e)-.5)*(s.l-d),d);
    }
    for(let i=0;i<e.capacite;i++){
      const g=e.gouttes[i];if(!g.active)continue;const s=e.surfaces[g.surface];
      const f=s.pente>1e-8?mobilite(g.d,s.pente,s.inox)/s.pente:0;
      g.du+=(s.gu*f-g.du)*.10;g.dv+=(s.gv*f-g.dv)*.10;g.u+=g.du*PAS;g.v+=g.dv*PAS;
      if(horsBord(g,s)){e.ecoule+=volume(g.d);retirer(e,g);continue;}
      if(pluie<.01){const ancien=volume(g.d);g.d-=.000025*PAS;if(g.d<MIN){e.evapore+=ancien;retirer(e,g);}else e.evapore+=ancien-volume(g.d);}
    }
    // Coalescence au contact profond sur la même peau. Volume conservé ; au-delà
    // de 5 mm la grosse perle quitte le pool sous forme de ruissellement.
    for(let i=0;i<e.capacite;i++){
      const a=e.gouttes[i];if(!a.active)continue;
      for(let j=i+1;j<e.capacite;j++){
        const b=e.gouttes[j];if(!b.active||a.surface!==b.surface)continue;
        const seuil=.39*(a.d+b.d),x=a.u-b.u,y=a.v-b.v;
        if(x*x+y*y>seuil*seuil)continue;
        const va=volume(a.d),vb=volume(b.d),total=va+vb,t=vb/total,d=diametre(total),s=e.surfaces[a.surface];
        a.u+=(b.u-a.u)*t;a.v+=(b.v-a.v)*t;a.du+=(b.du-a.du)*t;a.dv+=(b.dv-a.dv)*t;
        e.fusion++;retirer(e,b);
        a.d=d;
        if(d>MAX||horsBord(a,s)){e.ecoule+=total;retirer(e,a);break;}
      }
    }
  }
  // Horloge explicite ; pas fixes indépendants des vues. dt borné à 1 s par appel.
  // Gravité (m/s²) et vent apparent (m/s) dans le repère local. Ne pas avancer en rétro.
  function mettreAJour(e,dt,pluie,gravite,vent){
    if(!e||!Number.isFinite(dt)||dt<=0)return e?e.actives:0;
    const p=borne(nombre(pluie),0,1),g=gravite||GRAVITE,w=vent||ZERO;
    const gx=borne(nombre(g[0]),-30,30),gy=borne(nombre(g[1],-9.81),-30,30),gz=borne(nombre(g[2]),-30,30);
    const wx=borne(nombre(w[0]),-100,100),wy=borne(nombre(w[1]),-100,100),wz=borne(nombre(w[2]),-100,100);
    e.reste+=Math.min(dt,1);const n=Math.floor((e.reste+1e-10)/PAS);e.reste=Math.max(0,e.reste-n*PAS);
    for(let i=0;i<n;i++)pas(e,p,gx,gy,gz,wx,wy,wz);
    return e.actives;
  }
  // Vue locale compacte : lire objets[0..visibles[ ; jamais de push ni de nouveau tableau.
  // L'intégrateur enregistre FORME sous NOM et transforme les objets avec la pose voiture.
  function dessiner(e){
    let n=0;for(let i=0;i<e.capacite;i++)if(e.gouttes[i].active){poser(e,i);e.objets[n++]=e.gouttes[i].objet;}
    for(let i=n;i<e.capacite;i++)e.objets[i]=null;e.visibles=n;return n;
  }
  B.poste['goutte-pluie-carrosserie']=Object.freeze({creer,deposer,mettreAJour,dessiner,mobilite,volume,diametre,NOM,FORME,MIN,MAX,PAS});
})(globalThis.BITUME=globalThis.BITUME||{});
