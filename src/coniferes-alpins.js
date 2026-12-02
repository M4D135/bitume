/* BITUME — sapins persistants et mélèzes caducs de la vallée de la Stura. */
(function(B) {
  'use strict';
  if(!B.botanique && typeof require==='function')require('./botanique.js');
  const TAU=2*Math.PI, VARIANTES=3;
  const unite=v=>{const longueur=Math.hypot(...v);return v.map(x=>x/longueur);};
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const difference=(a,b)=>a.map((v,k)=>v-b[k]);
  const nom=(detail,variante,partie)=>'arbre-alpin-meleze-'+detail+'-v'+variante+'-'+partie;

  // Fût cannelé et branches effilées. Les pointes n'ont pas d'anneau invisible.
  function bois(tri,a,b,r0,r1,faces) {
    const axe=unite(difference(b,a));
    const i=Math.abs(axe[1])>.95?[1,0,0]:unite([-axe[2],0,axe[0]]);
    const j=croix(axe,i);
    const n=Array.from({length:faces},(_,k)=>{
      const t=k*TAU/faces;return i.map((v,m)=>v*Math.cos(t)+j[m]*Math.sin(t));
    });
    const bas=n.map(u=>a.map((v,k)=>v+r0*u[k])),haut=n.map(u=>b.map((v,k)=>v+r1*u[k]));
    for(let k=0;k<faces;k++){
      const l=(k+1)%faces;
      if(r1===0)tri.push([bas[k],bas[l],b,n[k],n[l],unite(n[k].map((v,m)=>v+n[l][m]))]);
      else tri.push([bas[k],bas[l],haut[k],n[k],n[l],n[k]], [haut[k],bas[l],haut[l],n[k],n[l],n[l]]);
    }
  }

  // Lames fuselées autour du court rameau porteur. Les deux côtés s'amincissent
  // vers le même sommet courbe ; l'orientation de chaque lame suit le bois.
  function lance(tri,base,axe,largeur,longueur,retombee) {
    const cote=unite(croix(axe,Math.abs(axe[1])>.9?[1,0,0]:[0,1,0]));
    const milieu=base.map((v,k)=>v+axe[k]*longueur*.36+(k===1?longueur*.075:0));
    const a=milieu.map((v,k)=>v+cote[k]*largeur),b=milieu.map((v,k)=>v-cote[k]*largeur);
    const bout=base.map((v,k)=>v+axe[k]*longueur-(k===1?retombee:0));
    for(const [u,v] of [[a,bout],[bout,b]]){
      const n=unite(croix(difference(u,base),difference(v,base))),dos=n.map(x=>-x);
      tri.push([base,u,v,n,n,n],[base,v,u,dos,dos,dos]);
    }
  }
  function rosette(tri,point,u,v,y,du,dv,dy,portee,phase,nombre) {
    const base=point(u,v,y),avant=unite(difference(point(u+du,v+dv,y+dy),base));
    const cote=unite(croix(avant,[0,1,0])),haut=unite(croix(cote,avant));
    for(let i=0;i<nombre;i++){
      const angle=phase+i*2.399963,versant=Math.sin(angle),horizontal=Math.cos(angle);
      const axe=unite(avant.map((v,k)=>v*(.64+.16*versant)+cote[k]*horizontal*.83+haut[k]*(.32+.45*versant)));
      const l=portee*(.82+.14*Math.cos(i*1.9+phase));
      lance(tri,base,axe,l*(.048+.015*(1+versant)),l,l*(.12+.05*horizontal));
    }
  }

  function ramure(detail,variante) {
    const tronc=[],aiguilles=[],loin=detail==='loin',proche=detail==='proche',moyen=detail==='moyen';
    let etat=51541+variante*9049;
    const hasard=()=>{etat=(Math.imul(etat,1664525)+1013904223)>>>0;return etat/4294967296;};
    bois(tronc,[0,-.5,0],[0,.5,0],.019,.001,loin?4:proche?9:6);
    let angle=hasard()*TAU;
    for(let etage=0;etage<10;etage++){
      const t=etage/9,nb=7-Math.round(t*3);
      angle+=2.4+(hasard()-.5)*.8;
      for(let b=0;b<nb;b++){
        const az=angle+TAU*(b+(hasard()-.5)*.32)/nb, est=Math.cos(az),nord=Math.sin(az);
        const y=-.265+t*.725+(hasard()-.5)*.093*(1-t);
        const longueur=(.055+.40*(1-t)**.76)*(.82+.18*hasard());
        const pente=longueur*(-.05+t*.28+(hasard()-.5)*.20);
        const vrille=(hasard()-.5)*.24*longueur,largeur=longueur*.25*(.82+.23*hasard());
        const chute=longueur*.16*(.83+.25*hasard());
        const point=(u,v,h)=>{
          const lat=v+vrille*u*u;
          return [est*longueur*u-nord*lat,y+pente*u-.26*longueur*u*(1-u)+h,nord*longueur*u+est*lat];
        };
        const diametre=.0062*(1-t)+.001;
        if(!loin||(etage+b)%2===0){
          // Le bois suit la même courbe que ses pousses. Un seul segment à distance.
          const segments=proche?4:moyen?2:1;
          for(let k=0;k<segments;k++){
            const t0=k/segments,t1=(k+1)/segments;
            bois(tronc,point(t0,0,0),point(t1,0,0),diametre*(1-.89*t0),
              k+1===segments?0:diametre*(1-.89*t1),3);
          }
        }
        if(loin){
          // Une seule gerbe effilée de part et d'autre d'une nervure, autour du même axe.
          for(const signe of [-1,1]){
            const base=point(.10+signe*.055,0,0),bout=point(.85+signe*.105,signe*largeur*.92,-chute);
            const direction=difference(bout,base);
            lance(aiguilles,base,unite(direction),largeur*.53,Math.hypot(...direction),chute*.37);
          }
          continue;
        }
        // Une courte pousse est attachée dans la pente de sa charpentière.
        // Les rosettes se succèdent le long du bois, y compris au centre de la couronne.
        for(let rang=0;rang<3;rang++)for(const signe of [-1,1]){
          if(!proche&&(rang===1||rang===0&&signe===1))continue;
          const u=.16+rang*.235+(signe===1?.035:0),v=signe*largeur*(1.12-.63*u),h=-chute*(1-.46*u);
          const du=.28-.04*u;
          if(proche||moyen)bois(tronc,point(u,0,0),point(u+du,v,h),.0038*(1-t)+.0007,0,3);
          const sites=proche?3:moyen?2:1;
          for(let j=0;j<sites;j++){
            const along=(j+.55)/sites, x=u+along*du, z=along*v, y=along*h;
            rosette(aiguilles,point,x,z,y,du*.1,v*.1,h*.1,longueur*(proche?.245:moyen?.32:.48),
              az+rang*1.61+j*2.7+signe*.73,proche?(j===1?2:3):moyen?3:2);
          }
        }
        const attaches=proche?5:moyen?3:2;
        for(let j=0;j<attaches;j++){
          const u=.12+j*.82/(attaches-1);
          rosette(aiguilles,point,u,0,0,.02,0,0,longueur*(proche?.23:moyen?.28:.34),az+j*2.15,proche?3:2);
        }
      }
    }
    return {bois:tronc,toutes:aiguilles};
  }

  // Conserver l'enveloppe sur chaque côté du pied évite une variation de largeur
  // au passage de la rosette détaillée à sa gerbe lointaine. Le pied reste à zéro.
  function limites(g) {
    const b=[0,0,0,0];
    for(const partie of [g.bois,g.toutes])for(const face of partie)for(let k=0;k<3;k++){
      const p=face[k];
      b[0]=Math.min(b[0],p[0]);b[1]=Math.max(b[1],p[0]);b[2]=Math.min(b[2],p[2]);b[3]=Math.max(b[3],p[2]);
    }
    return b;
  }
  const bornesProches=[];
  function construire(detail,variante) {
    const g=ramure(detail,variante),b=limites(g);
    if(detail==='proche'){bornesProches[variante]=b;return g;}
    const reference=bornesProches[variante]||(bornesProches[variante]=limites(ramure('proche',variante)));
    const ratio=b.map((v,k)=>reference[k]/v),copies=new Map();
    for(const partie of [g.bois,g.toutes])for(const face of partie)for(let k=0;k<3;k++){
      const p=face[k],sx=ratio[p[0]<0?0:1],sz=ratio[p[2]<0?2:3],n=face[k+3];
      let position=copies.get(p);
      if(!position){position=[p[0]*sx,p[1],p[2]*sz];copies.set(p,position);}
      face[k]=position;face[k+3]=unite([n[0]/sx,n[1],n[2]/sz]);
    }
    return g;
  }

  function modeles(essence,qualite,pose,couleur,ecorce,variante,neige) {
    const q=qualite==='ultra'?'high':qualite,nu=essence==='meleze-nu';
    let resultat;
    if(essence==='sapin'){
      // La largeur de la silhouette détaillée reste dans l'emprise de la couronne alpine.
      const taille=[pose.s[0]*1.35,pose.s[1],pose.s[2]*1.35];
      resultat=B.botanique.modeles('conifere',q,{...pose,s:taille},{couleur,ecorce,variante});
      if(neige){
        // Les bouquets exposés portent la neige. L'écorce et les aiguilles abritées restent visibles.
        resultat.proche.find(o=>o.mat===27&&o.shape.endsWith('-clair')).color=[.78,.84,.88];
        const couronne=resultat.loin.find(o=>o.mat===27);
        couronne.color=couronne.color.map((v,i)=>.67*v+.33*[.78,.84,.88][i]);
      }
    }else{
      const detail=q==='high'?'proche':q==='medium'?'moyen':'leger';
      const objet=(niveau,partie)=>({...pose,shape:nom(niveau,variante,partie),mat:partie==='bois'?26:27,
        boisArbre:partie==='bois',color:partie==='bois'?ecorce:couleur});
      const surface=(niveau,parties)=>parties.map(partie=>objet(niveau,partie));
      resultat={proche:surface(detail,nu?['bois']:['bois','toutes']),
        loin:surface('loin',nu?['bois']:['bois','toutes'])};
    }
    resultat.proche[0].essenceAlpine=essence;
    resultat.proche[0].hauteurArbre=pose.s[1];
    return resultat;
  }

  if(globalThis.FRender?.forme)for(let v=0;v<VARIANTES;v++)for(const detail of ['proche','moyen','leger','loin']){
    const maillages=construire(detail,v);
    for(const partie of ['bois','toutes'])
      globalThis.FRender.forme(nom(detail,v,partie),maillages[partie]);
  }
  B.coniferesAlpins={nom,construire,modeles,VARIANTES};
})(globalThis.BITUME=globalThis.BITUME||{});
