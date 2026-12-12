// Les petits oiseaux vivent en bandes, les insectes en essaims. Une seule instance
// FERRO anime et soumet plusieurs individus. Une cellule hors champ n'a aucune pose.
(function (B) {
  'use strict';
  const TAU = Math.PI * 2, MAILLE = 32, OISEAUX = 9, INSECTES = 99;
  // Faune des colonies ×10 en Fine et Extra (mission du 6 décembre 2026) : oiseaux, insectes et
  // troupeaux le long de tous les tracés ; Moyenne et Légère gardent leurs nombres.
  const BUDGETS = {off:[0,0,0],low:[6,2,4],medium:[18,6,12],high:[180,60,120],ultra:[260,80,160]};
  const cle = (i,j) => (i+1048576)*2097152+j+1048576;
  function bruit(x) {
    x=Math.imul(x^x>>>16,0x7feb352d); x=Math.imul(x^x>>>15,0x846ca68b);
    return ((x^x>>>16)>>>0)/4294967296;
  }

  // Les formes sont inscrites avant la création du renderer. Le volume normalisé
  // (9 m pour une bande, 1,1 m pour un essaim) contient les membres dans les 4 poses.
  function forme(espece,variante,pose,loin) {
    const faces=[], oiseau=espece==='oiseau', nombre=oiseau?OISEAUX:INSECTES;
    function triangle(a,b,c) {
      const u=b.map((v,k)=>v-a[k]), v=c.map((n,k)=>n-a[k]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const norme=Math.hypot(...n), front=n.map(k=>k/norme), dos=front.map(k=>-k);
      faces.push([a,b,c,front,front,front],[a,c,b,dos,dos,dos]);
    }
    for(let i=0;i<nombre;i++) {
      const g=variante*137+i*23, az=i*2.399963+bruit(g)*.65;
      const rayon=.38*Math.sqrt((i+.5)/nombre), x=rayon*Math.cos(az), z=rayon*Math.sin(az);
      const y=(bruit(g+1)-.5)*(oiseau?.23:.58), envergure=(oiseau?.037:.022)*(.76+.4*bruit(g+2));
      const cap=oiseau?(bruit(g+3)-.5)*.8:bruit(g+3)*TAU, co=Math.cos(cap),si=Math.sin(cap);
      const point=(avant,haut,cote)=>[x+(co*avant-si*cote)*envergure,y+haut*envergure,z+(si*avant+co*cote)*envergure];
      const vol=Math.sin(pose*Math.PI*.5+TAU*bruit(g+4));
      const nez=point(.36,.03,0), queue=point(-.43,0,0), dos=point(.01,.08,0);
      if(oiseau&&!loin) {
        const bec=point(.51,.07,0), ventre=point(0,-.08,0);
        for(const cote of [-1,1]){
          const flanc=point(.06,0,cote*.11), rectrice=point(-.52,.04,cote*.13);
          triangle(bec,flanc,dos);triangle(bec,ventre,flanc);
          triangle(flanc,rectrice,ventre);triangle(dos,rectrice,flanc);
        }
      }
      for(const signe of [-1,1]){
        const bout=point(-.27,.35*vol,signe*.65);
        if(loin) triangle(nez,bout,queue);
        else {
          const coude=point(.20,.17+.16*vol,signe*.33), arriere=point(-.22,0,signe*.20);
          triangle(nez,coude,arriere); triangle(coude,bout,arriere); triangle(dos,arriere,queue);
        }
      }
    }
    return faces;
  }
  const FORMES={};
  if(globalThis.FRender?.forme) for(const espece of ['oiseau','insecte']) {
    const variantes=FORMES[espece]=[];
    for(let v=0;v<3;v++) {
      const poses=variantes[v]=[];
      for(let p=0;p<4;p++) {
        poses[p]=[];
        for(const loin of [false,true]) {
          const nom='colonie-'+espece+'-'+v+'-'+p+(loin?'-loin':'');
          globalThis.FRender.forme(nom,forme(espece,v,p,loin)); poses[p][+loin]=nom;
        }
      }
    }
  }

  function index(espece) {
    return {espece,cases:new Map(),sites:[],population:0,reference:0,vues:[],image:0};
  }
  function ajouter(indice,site) {
    const k=cle(Math.floor(site.x/MAILLE),Math.floor(site.z/MAILLE));
    let caseSites=indice.cases.get(k);
    if(!caseSites){caseSites=[];indice.cases.set(k,caseSites);}
    site.visite=-1;site.phase=TAU*bruit(site.graine+77);site.variante=Math.floor(3*bruit(site.graine+43));
    caseSites.push(site); indice.sites.push(site);
  }
  const COULEURS={
    terre:[.15,.12,.099],cote:[.50,.50,.46],montagne:[.10,.11,.13],
    insecte:[.40,.29,.12],luciole:[.65,.95,.25],
  };
  function ajouterPature(indice,etat,voisins,site,caseCentrale) {
    const G=etat.G;
    if(!voisins||bruit(site.graine+85)>.52)return;
    let groupe=null, distance=150*150;
    for(const g of voisins) {
      const d=(g.hx-site.x)**2+(g.hz-site.z)**2;
      if(d<18*18)return;
      if(d<distance&&B.animaux.praticable(G,g.e.habitat,caseCentrale,true)){
        groupe=g; distance=d;
      }
    }
    if(!groupe)return;
    for(let dz=-8;dz<=8;dz+=4)for(let dx=-8;dx<=8;dx+=4)
      if(!B.animaux.praticable(G,groupe.e.habitat,B.animaux.cellule(G,site.x+dx,site.z+dz),false))return;
    const n=3+Math.floor(bruit(site.graine+47)*4);
    ajouter(indice,{x:site.x,y:G.h[caseCentrale]+1,z:site.z,graine:site.graine,n,groupe,appuis:[]});
    indice.population+=n;
  }
  function* oiseauxEtapes(etat) {
    const {c,G}=etat, indice=index('oiseau'), pas=B.animaux.CASE;
    const patures=indice.patures=index('pature'), groupes=new Map();
    for(const g of etat.groupes||[]) {
      if(g.famille!=='troupeau')continue;
      const i=Math.floor(g.hx/160),j=Math.floor(g.hz/160);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const key=cle(i+dx,j+dz);let proches=groupes.get(key);
        if(!proches){proches=[];groupes.set(key,proches);} proches.push(g);
      }
    }
    indice.reference=etat.nEntites;
    if(!indice.reference)return indice;
    // Centres stables en coordonnées monde. L'enveloppe du vol (rayon de 12 m)
    // est gardée à l'extérieur des routes, du paddock et des ouvrages.
    for(let j=Math.floor(G.z0/MAILLE);j<=Math.floor((G.z0+G.nz*pas)/MAILLE);j++) {
      if((j&7)===0)yield;
      const z=(j+.5)*MAILLE, ligne=Math.floor((z-G.z0)/pas);
      if(ligne<0||ligne>=G.nz)continue;
      const debut=Math.floor((G.x0+G.premier[ligne]*pas)/MAILLE);
      const fin=Math.floor((G.x0+G.fin[ligne]*pas)/MAILLE);
      for(let i=debut;i<=fin;i++) {
        const g=Math.imul(i,73856093)^Math.imul(j,19349663)^(c.graine||0);
        const x=(i+.28+.44*bruit(g))*MAILLE, k=B.animaux.cellule(G,x,z);
        if(k<0||G.drap[k]||G.d[k]<G.bords[k]+22||G.d[k]>120||!G.ny[k])continue;
        // La hauteur maximale sous les ailes évite une entrée en falaise pendant le virage.
        let sol=G.h[k],admis=true;
        for(let lz=-12;lz<=12;lz+=4)for(let lx=-12;lx<=12;lx+=4){
          const voisin=B.animaux.cellule(G,x+lx,z+lz);
          if(voisin<0||G.drap[voisin]||!G.ny[voisin]){admis=false;break;}
          sol=Math.max(sol,G.h[voisin]);
        }
        if(!admis)continue;
        const eau=G.eauLocale&&((G.eauLocale[k>>>5]>>>(k&31))&1)?G.niveauLagon:G.eau;
        // Dans une fenêtre mobile, le nom du premier tronçon peut changer sous un
        // même point du monde. Le sol, la pente et l'eau déterminent son habitat local.
        const theme=c.sansFinFenetre?(G.ny[k]<232?'montagne':'terre'):etat.theme;
        const cotiere=theme==='cote'||theme==='corail'||theme==='ovale'||theme==='marseille'||eau>G.h[k];
        const altitude=cotiere?5:theme==='montagne'?9:4;
        const site={x,y:Math.max(sol,eau)+altitude+4*bruit(g+1),z,graine:g,n:0,
          couleur:cotiere?COULEURS.cote:theme==='montagne'?COULEURS.montagne:COULEURS.terre};
        ajouter(indice,site);
        ajouterPature(patures,etat,groupes.get(cle(Math.floor(x/160),Math.floor(z/160))),site,k);
      }
    }
    // Une bande de neuf oiseaux par fraction du peuplement. Sur une fenêtre mobile,
    // une densité fixe par cellule conserve les bandes communes entre fenêtres.
    const n=indice.sites.length;
    const bandes=11*indice.reference;
    for(let i=0;i<n;i++) {
      const site=indice.sites[i];
      site.n=c.sansFinFenetre?8:Math.floor((i+1)*bandes/n)-Math.floor(i*bandes/n);
      indice.population+=site.n*OISEAUX;
    }
    return indice;
  }
  function insectes(preparation) {
    const indice=index('insecte');
    for(const h of preparation.habitats) {
      const jour=h.abeilles+h.insectes, nuit=preparation.montagne?h.lucioles:0;
      if(!jour&&!nuit)continue;
      // Sur la route sans fin, le couvert de la prairie peut changer à la jointure.
      // Un essaim supplémentaire par habitat actif absorbe cette variation locale.
      const mobile=!!preparation.circuit?.sansFinFenetre;
      const jourPlace=jour+(mobile&&jour>0?1:0), nuitPlace=nuit+(mobile&&nuit>0?1:0);
      ajouter(indice,{x:h.x,y:Math.max(...h.sols)+h.hauteurHerbe+.9,z:h.z,graine:h.graine,jour:jourPlace,nuit:nuitPlace});
      indice.reference+=jour+nuit;
      indice.population+=INSECTES*(jourPlace+nuitPlace);
    }
    return indice;
  }

  const dimensions={oiseau:{taille:9,rayon:13,porte:138,seuil:.85},insecte:{taille:1.1,rayon:3.2,porte:21,seuil:.55},pature:{rayon:12,porte:190,seuil:.85}};
  function nouvelleVue(maximum) {
    return {champs:new Float64Array(3*18),sites:new Array(maximum),distances:new Float64Array(maximum),
      pixels:new Float64Array(maximum),objets:[],stats:{cases:0,sites:0,groupes:0,individus:0,triangles:0,objets:0}};
  }
  function dessinerPature(etat,V,h,b,t,contexte,sortie,budget,champs) {
    const s=V.stats, distance=V.distances[b], pixels=V.pixels[b];
    const opacite=Math.max(0,Math.min(1,(202-distance)/40));
    let calme=1;
    for(let i=0;i<etat.nVoit;i++){
      const v=etat.voit; if(v[3*i+2]<=0)continue;
      const d=Math.hypot(v[3*i]-h.x,v[3*i+1]-h.z);
      calme=Math.min(calme,Math.max(0,(d-16)/32));
    }
    if(opacite<.01)return;
    const avant=s.individus;
    for(let k=0;k<h.n&&s.individus<budget;k++){
      const angle=h.phase+k*2.399963,rayon=1.8+2.25*Math.sqrt(k+.5);
      const x=h.x+Math.cos(angle)*rayon,z=h.z+Math.sin(angle)*rayon;
      const y=etat.G.h[B.animaux.cellule(etat.G,x,z)]+1;
      if(!B.animaux.dansChamps(V.champs,champs,x,y,z,3))continue;
      const lod=contexte.qualite==='low'?1:pixels>18&&s.individus<4?3:pixels>6?2:1;
      const n=B.animaux.poserBrouteur(etat,h,k,x,z,t,lod,calme,V.objets,s.objets);
      for(let i=0;i<n;i++){
        const o=V.objets[s.objets++];o.opacity=opacite;sortie.push(o);s.triangles+=o.forme.triangles;
      }
      s.individus++;
    }
    if(s.individus>avant)s.groupes++;
  }
  function dessiner(indice,t,contexte,sortie,etat) {
    if(!indice)return;
    const oiseau=indice.espece==='oiseau',pature=indice.espece==='pature', dim=dimensions[indice.espece];
    const budget=(BUDGETS[contexte.qualite]||BUDGETS.off)[oiseau?0:pature?2:1];
    const no=contexte.vue===1?1:0, V=indice.vues[no]||(indice.vues[no]=nouvelleVue(budget));
    if(budget>V.distances.length){
      V.distances=new Float64Array(budget);
      V.pixels=new Float64Array(budget);
      V.sites.length=budget;
    }
    const s=V.stats;s.cases=s.sites=s.groupes=s.individus=s.triangles=s.objets=0;
    if(!budget||!indice.population||!pature&&!FORMES[indice.espece])return s;
    const nuit=contexte.nuit||0, nocturne=nuit>.55;
    const activite=(contexte.activite??1)*(1-(contexte.pluie||0)*.64)*(oiseau?1-nuit:1);
    if(activite<=.02 || !contexte.camera)return s;
    let champs=0;
    if(B.animaux.ecrireChamp(V.champs,0,contexte))champs++;
    for(let j=0;j<Math.min(2,contexte.vuesSecondaires?.length||0);j++)
      if(B.animaux.ecrireChamp(V.champs,champs*18,contexte.vuesSecondaires[j]))champs++;
    const image=++indice.image, taille=oiseau?.39:pature?1.3:.032, r=dim.rayon;
    let retenus=0;
    for(let v=0;v<champs;v++){
      const o=v*18, x=V.champs[o],z=V.champs[o+2],porte=Math.min(dim.porte,V.champs[o+14],V.champs[o+15]*taille/dim.seuil)+r;
      for(let j=Math.floor((z-porte)/MAILLE);j<=Math.floor((z+porte)/MAILLE);j++)for(let i=Math.floor((x-porte)/MAILLE);i<=Math.floor((x+porte)/MAILLE);i++){
        const sites=indice.cases.get(cle(i,j)); if(!sites)continue;
        s.cases++;
        for(let k=0;k<sites.length;k++) {
          const h=sites[k]; if(h.visite===image)continue; h.visite=image;
          if(!(oiseau||pature?h.n:nocturne?h.nuit:h.jour))continue;
          let distance=Infinity,pixels=0;
          for(let m=0;m<champs;m++){
            const a=m*18;
            if(!B.animaux.dansChamp(V.champs,a,h.x,h.y,h.z,r))continue;
            const d=Math.hypot(h.x-V.champs[a],h.y-V.champs[a+1],h.z-V.champs[a+2]);
            const p=V.champs[a+15]*taille/Math.max(1,d-r);
            if(d>Math.min(dim.porte,V.champs[a+14])+r||p<dim.seuil)continue;
            distance=Math.min(distance,d);pixels=Math.max(pixels,p);
          }
          if(!Number.isFinite(distance))continue;
          // Un site déjà éteint par le fondu ne réserve aucune place dans la bande.
          if(!pature&&Math.min(1,(dim.porte+r-distance)/(dim.porte*.24),(pixels-dim.seuil)/dim.seuil)*activite<.01)continue;
          s.sites++;
          let a=retenus;
          while(a>0&&distance<V.distances[a-1]){if(a<budget){V.sites[a]=V.sites[a-1];V.distances[a]=V.distances[a-1];V.pixels[a]=V.pixels[a-1];}a--;}
          if(a<budget){V.sites[a]=h;V.distances[a]=distance;V.pixels[a]=pixels;retenus=Math.min(retenus+1,budget);}
        }
      }
    }
    for(let b=0;b<retenus&&s.groupes<budget;b++) {
      const h=V.sites[b];
      if(pature){if(s.individus>=budget)break;dessinerPature(etat,V,h,b,t,contexte,sortie,budget,champs);continue;}
      // Garder au moins une bande dans chaque habitat visible avant de superposer les
      // bandes supplémentaires au même endroit. Les sites proches gardent le surplus.
      const disponible=budget-s.groupes-(retenus-b-1);
      const n=Math.min(disponible, oiseau?h.n:nocturne?h.nuit:h.jour);
      const opacite=Math.min(1,(dim.porte+r-V.distances[b])/(dim.porte*.24),(V.pixels[b]-dim.seuil)/dim.seuil)*activite;
      const loin=V.pixels[b]<3.2;
      for(let k=0;k<n;k++){
        const graine=h.graine+Math.imul(k+1,7919), phase=h.phase+bruit(graine)*TAU;
        const tailleLocale=dim.taille*(.80+.20*bruit(graine+1));
        const courbe=t*(oiseau?.67:1.34)+phase, az=phase+Math.PI*.5;
        let objet=V.objets[s.groupes];
        if(!objet){objet={p:[0,0,0],r:[0,0,0],s:[1,1,1],mat:18};V.objets.push(objet);}
        const rayon=oiseau?2.6:1.1;
        objet.p[0]=h.x+Math.cos(az)*rayon+Math.cos(courbe)*rayon;
        objet.p[1]=h.y+(oiseau?1.7:.38)*Math.sin(courbe*.5+phase)+(oiseau?3:.45)*bruit(graine+2);
        objet.p[2]=h.z+Math.sin(az)*rayon+Math.sin(courbe)*rayon;
        objet.r[1]=-courbe-Math.PI*.5;objet.r[0]=.11*Math.sin(courbe+phase);
        objet.s[0]=objet.s[1]=objet.s[2]=tailleLocale;
        objet.color=oiseau?h.couleur:nocturne?COULEURS.luciole:COULEURS.insecte;
        objet.emissive=!oiseau&&nocturne?1.15+.75*Math.sin(t*2+phase):0;
        const pose=Math.floor(t*(oiseau?8:16)+bruit(graine)*4)%4;
        objet.shape=FORMES[indice.espece][(h.variante+k)%3][(pose+4)%4][+loin];
        objet.opacity=opacite;
        sortie.push(objet);s.objets++;s.groupes++;s.individus+=oiseau?OISEAUX:INSECTES;
        s.triangles+=(oiseau?OISEAUX:INSECTES)*(loin?4:oiseau?28:12);
      }
    }
    return s;
  }
  B.colonies={oiseauxEtapes,insectes,dessiner,forme,BUDGETS};
})(globalThis.BITUME=globalThis.BITUME||{});
