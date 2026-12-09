/* BITUME — régénération forestière. Les racines appartiennent au triangle de sol réellement
   dessiné. Un semis décrit une parcelle entière ; les vues FERRO partagent ses arbres adultes
   et ne matérialisent les jeunes tiges qu'au premier plan. Aucun solide ne dépend du semis. */
(function(B) {
  'use strict';
  const VARIANTES=3, SUJETS=128, ADULTES=5, MAILLE=100, PAS=12;
  // T4 : le bouleau rejoint les trois essences du décor pour les parcelles forestières.
  // Islande (Landes-Noire) et Écosse (Route sans fin) plantent désormais leur bouleau
  // nain ou ses bois clairs au lieu d'un feuillu générique ; aucun volume de collision
  // ne dépend du semis, la géométrie PhysX des parcelles est inchangée.
  const TYPES=['feuillu','pin','sapin','bouleau'];
  const PALETTES=[[.15,.28,.085],[.14,.24,.085],[.065,.16,.087],[.185,.30,.095]];
  const MILIEUX={
    foret:[0,11],pacifique:[2,18],fjord:[2,10],montagne:[2,9],cimes:[2,8],larche:[2,11],
    cote:[1,8],marseille:[1,7],corail:[0,9],asie:[0,10],baikal:[2,11],ovale:[0,8],
    islande:[3,3.8],sierra:[1,5],desert:[1,3.8],ecosse:[3,5],carpates:[2,12],andes:[0,5]
  };
  function bruit(x,z,g) {
    let v=Math.imul(x,73856093)^Math.imul(z,19349663)^g;
    v=Math.imul(v^(v>>>15),2246822519);
    return ((v^(v>>>13))>>>0)/4294967296;
  }
  // Rang progressif : les gros sujets sont répartis sur toute la parcelle avant d'y semer
  // leur descendance. Les racines gardent une marge pour le houppier au bord de la chaussée.
  function sujet(i,v) {
    const u=(i*.7548776662+bruit(v,3,7)+.09*bruit(i,v,51))%1;
    const w=(i*.569840291+bruit(v,7,3)+.09*bruit(i,v,37))%1;
    const adulte=i<ADULTES, marge=adulte?.17:.09;
    const x=(u+w>1?1-u:u)*(1-2*marge)+marge, z=(u+w>1?1-w:w)*(1-2*marge)+marge;
    const h=(adulte?.62:.12)+(adulte?.36:.44)*bruit(i,v,503);
    return {x:x-.5,z:z-.5,h,angle:bruit(i,v,611)*Math.PI*2};
  }
  const ESSENCES=['feuillu','pin','conifere','bouleau'];
  const EPAISSEUR=[.87,.91,.65,.74];
  // Écorce claire du bouleau, nettement plus pâle que les trois bois sombres.
  const ECORCE=[[.23,.16,.105],[.32,.19,.095],[.19,.145,.105],[.58,.56,.50]];
  const unite=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d);};
  const produit=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const avancer=(a,b,t)=>a.map((x,k)=>x+b[k]*t);
  const entre=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
  const nom=(type,v,age,bois)=>'futaie-'+type+'-'+v+'-'+age+(bois?'-bois':'');
  function triangle(l,a,b,c,double){
    const n=unite(produit(b.map((v,k)=>v-a[k]),c.map((v,k)=>v-a[k])));
    l.push([a,b,c,n,n,n]);
    if(double){const r=n.map(x=>-x);l.push([a,c,b,r,r,r]);}
  }
  // Jeunes arbres en mètres normalisés. Chaque feuille ou gerbe d'aiguilles naît
  // au bout d'un bras de bois ; les pousses ont leurs propres fourches et verticilles.
  function jeune(type,v,grand){
    const bois=[],feuilles=[],g=37*v+73*TYPES.indexOf(type),angle=bruit(g,3,571)*Math.PI*2;
    const cime=[.045*Math.cos(angle),.48,.045*Math.sin(angle)],pied=[0,-.5,0];
    const coude=[-.025*Math.cos(angle),type==='pin'?.08:-.16,-.025*Math.sin(angle)];
    function tige(a,b,r,s){
      const d=unite(b.map((x,k)=>x-a[k]));
      const u=unite(produit(d,Math.abs(d[1])>.85?[1,0,0]:[0,1,0])),w=produit(d,u);
      const points=[];
      for(let j=0;j<3;j++){
        const theta=angle+j*Math.PI*2/3,n=u.map((x,k)=>x*Math.cos(theta)+w[k]*Math.sin(theta));
        points.push([avancer(a,n,r),avancer(b,n,s)]);
      }
      for(let j=0;j<3;j++){
        const [A,B]=points[j],[C,D]=points[(j+1)%3];
        triangle(bois,A,C,B,false);if(s>0)triangle(bois,C,D,B,false);
      }
    }
    function limbe(a,az,longueur,largeur,montee,retombe){
      const co=Math.cos(az),si=Math.sin(az),axe=[co,0,si],cote=[-si,0,co];
      const m=avancer(a,axe,longueur*.47);m[1]+=montee*.65+.12*largeur;
      const pointe=avancer(a,axe,longueur);pointe[1]+=montee-retombe;
      const gauche=avancer(m,cote,largeur),droite=avancer(m,cote,-largeur*.79);
      gauche[1]-=.43*largeur;droite[1]-=.22*largeur;
      triangle(feuilles,a,gauche,pointe,true);triangle(feuilles,a,pointe,droite,true);
    }
    tige(pied,coude,.023,.013);tige(coude,cime,.014,0);
    const sapin=type==='sapin',pin=type==='pin',boule=type==='bouleau';
    const nb=sapin?(grand?11:7):boule?(grand?6:4):(grand?7:4);
    for(let i=0;i<nb;i++){
      const rang=(i+.45)/nb,az=angle+i*2.39996323+.35*bruit(i,g,215);
      // Le bouleau jeune garde un port étroit et montant, entre le feuillu et le pin.
      const niveau=sapin?.19+.72*rang:pin?.50+.38*rang:boule?.27+.60*rang:.31+.55*rang;
      const a=niveau<(coude[1]+.5)?entre(pied,coude,niveau/(coude[1]+.5)):entre(coude,cime,(niveau-coude[1]-.5)/(.48-coude[1]));
      const largeur=sapin?.34*(1-.82*rang):pin?.24+.075*Math.sin(rang*2.8):boule?.15+.085*Math.sin(rang*2.9):.19+.105*Math.sin(rang*2.9);
      const bout=[a[0]+Math.cos(az)*largeur,a[1]+(sapin?-.055:pin?.055:.13),a[2]+Math.sin(az)*largeur];
      tige(a,bout,grand?.011:.008,0);
      if(sapin){
        // Éventails d'aiguilles courts, alternés de part et d'autre du rameau.
        const n=grand?4:3,w=.043*(1-.5*rang);
        for(let j=0;j<n;j++){
          const signe=j%2?1:-1,b=entre(a,bout,.25+j*.63/(n-1));
          limbe(b,az+signe*(.66-.1*j),largeur*(.60-.04*j),w,-.007,.043);
        }
      }else{
        const n=grand?5:4,taille=pin?.12:boule?.10:.115,w=pin?.029:boule?.036:.045;
        for(let j=0;j<n;j++){
          const signe=j%2?1:-1,b=entre(a,bout,.24+j*.75/(n-1));
          const dir=az+signe*(.68+.54*(1-j/n));
          limbe(b,dir,taille*(.85+.22*bruit(i,j,g+813)),w,pin?.115:.064,.012);
        }
        // Une courte fourche porte la grappe terminale, à hauteur différente.
        if(grand){
          const b=entre(a,bout,.72),az2=az+1.12;
          const c=[b[0]+.09*Math.cos(az2),b[1]+.081,b[2]+.09*Math.sin(az2)];
          tige(b,c,.005,0);
          limbe(c,az2+.5,taille*.88,w*.8,.057,.013);
        }
      }
    }
    for(let j=0;j<(grand?4:3);j++)limbe(entre(coude,cime,.88),angle+j*2.16,.085,.032,.075,.009);
    return {bois,feuilles};
  }
  // Les adultes proches emploient directement les trois matières du modèle botanique
  // Moyen. Au loin demeurent des bouquets recto-verso issus du même arbre.
  function feuillageForestier(essence,v,lisiere){
    // Le modèle de lisière contient déjà les bouquets de 186 à 206 rameaux
    // du plan Fine. Leurs attaches et leurs plis restent lisibles à mi-distance.
    const src=B.botanique.formeMassif(essence,!lisiere,v,'toutes'),n=src.length/4;
    const nombre=Math.min(lisiere?112:17,n),resultat=[];
    for(let j=0;j<nombre;j++){
      const k=4*Math.floor((j+.35)*n/nombre);
      const [a,g,b]=src[k],d=src[k+2][2];
      if(lisiere){
        for(let f=0;f<4;f++)resultat.push(src[k+f].map((p,t)=>t<3?entre(a,p,.94):p));
      }else{
        // Chaque très grand limbe de l’horizon devient deux pointes séparées,
        // sans ajouter de triangles ni fermer le vide entre les deux.
        const b1=entre(g,b,.74),b2=entre(d,b,.65),centre=entre(a,b,.39);
        triangle(resultat,a,entre(centre,g,.80),b1,true);
        triangle(resultat,entre(a,centre,.18),b2,entre(centre,d,.84),true);
      }
    }
    return resultat;
  }
  if(B.botanique&&globalThis.FRender?.forme)for(let type=0;type<TYPES.length;type++)for(let v=0;v<VARIANTES;v++){
    const t=TYPES[type],e=ESSENCES[type];
    globalThis.FRender.forme(nom(t,v,'loin',false),feuillageForestier(e,v,false));
    globalThis.FRender.forme(nom(t,v,'lisiere',false),feuillageForestier(e,v,true));
    globalThis.FRender.forme(nom(t,v,'lisiere',true),B.botanique.formeMassif(e,true,v,'bois'));
    // À l'horizon seule la base du tronc se détache sous le houppier d'été.
    // Les branches dénudées d'hiver gardent le bois entier.
    const fut=B.botanique.formeTroncLointain(true).map(tri=>tri.map((p,j)=>j<3?[p[0]*.072,(p[1]+.5)*.81-.5,p[2]*.072]:unite([p[0]/.072,p[1]/.81,p[2]/.072])));
    globalThis.FRender.forme(nom(t,v,'loin',true),fut);
    for(const grand of [false,true]){
      const mode=grand?'jeune':'pousse',m=jeune(t,v,grand);
      globalThis.FRender.forme(nom(t,v,mode,true),m.bois);
      globalThis.FRender.forme(nom(t,v,mode,false),m.feuilles);
    }
  }
  // Le bouleau n'est pas une essence du décor : l'installateur de botanique ne le couvre pas.
  // Les parcelles ne le dessinent qu'en low et medium, squelette hivernal nu compris.
  if(B.botanique&&globalThis.FRender?.forme)for(let v=0;v<VARIANTES;v++)for(const q of ['low','medium']){
    for(const partie of ['bois','feuillage','clair'])
      globalThis.FRender.forme(B.botanique.nomForme('bouleau',false,q,partie,v),B.botanique.forme('bouleau',false,q,partie,v));
    globalThis.FRender.forme(B.botanique.nomFormeNue(false,q,v,'bouleau'),B.botanique.formeNue(false,q,v,'bouleau'));
  }

  // À la résolution d'une glace, des bouquets ouverts représentent les groupes
  // de rameaux d'une même essence. Leurs centres et leurs dimensions viennent
  // du houppier botanique, avec des vides entre eux et des normales en volume.
  function silhouetteGlace(type,v){
    const bois=[],feuilles=[],source=B.botanique.formeMassif(ESSENCES[type],false,v,'toutes');
    const points=[];
    for(let i=0;i<source.length;i+=4)points.push(entre(source[i][0],source[i][2],.54));
    const milieu=points.reduce((s,p)=>s+p[1],0)/points.length,groupes=Array.from({length:6},()=>[]);
    for(const p of points){
      const angle=(Math.atan2(p[2],p[0])+Math.PI*2+v*.63)%(Math.PI*2);
      groupes[(p[1]>=milieu?3:0)+Math.floor(3*angle/(2*Math.PI))].push(p);
    }
    function tige(a,b,r){
      const anneau=Array.from({length:3},(_,k)=>[a[0]+r*Math.cos(k*2.0944),a[1],a[2]+r*Math.sin(k*2.0944)]);
      for(let j=0;j<3;j++)triangle(bois,anneau[j],b,anneau[(j+1)%3],false);
    }
    tige([0,-.5,0],[.012,type===2?.44:.30,.013],type===0?.033:.026);
    for(let i=0;i<6;i++){
      const g=groupes[i];if(!g.length)continue;
      const c=[0,0,0],lo=[1,1,1],hi=[-1,-1,-1];
      for(const p of g)for(let k=0;k<3;k++){
        c[k]+=p[k]/g.length;lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);
      }
      const haut=[c[0]+.013,hi[1],c[2]],bas=[c[0]-.012,lo[1],c[2]+.02],anneau=[];
      for(let j=0;j<3;j++){
        const angle=i*2.4+v*.6+j*Math.PI*2/3;
        anneau.push([c[0]+(hi[0]-lo[0])*.48*Math.cos(angle),c[1]+.016*Math.sin(angle*2),
          c[2]+(hi[2]-lo[2])*.48*Math.sin(angle)]);
      }
      for(let j=0;j<3;j++){
        const a=anneau[j],b=anneau[(j+1)%3];
        triangle(feuilles,a,haut,b,false);triangle(feuilles,a,b,bas,false);
      }
      if(i<3)tige([0,type===1?.06:-.14+i*.046,0],c,type===2?.008:.012);
    }
    return {bois,feuilles};
  }
  const LARGEUR_GLACE=[.31,.53,.88]; // largeur du houppier relativement au sol du semis
  function geometrieParcelle(triangles,type,v,facteur){
    const out=[];
    for(const a of REPARTITIONS[v].slice(0,ADULTES)){
      const co=Math.cos(a.angle),si=Math.sin(a.angle),w=a.h*EPAISSEUR[type]*a.largeur*facteur;
      for(const t of triangles)out.push(t.map((p,j)=>{
        const x=p[0]*co+p[2]*si,z=-p[0]*si+p[2]*co;
        return j<3?[a.x+x*w,-.5+(p[1]+.5)*a.h,a.z+z*w]:unite([x/w,p[1]/a.h,z/w]);
      }));
    }
    return out;
  }

  // Les axes en 3D suivent le plan du sol. Le triangle rectangle local est inscrit dans le
  // triangle oblique de FERRO, même sur un versant ; tout son semis hérite du même contact.
  function inscrire(V,A,B0,C) {
    const ids=[A,B0,C];
    let premier=0,cosMin=1;
    for(let i=0;i<3;i++){
      const a=ids[i],b=ids[(i+1)%3],c=ids[(i+2)%3];
      const ux=V[b]-V[a],uy=V[b+1]-V[a+1],uz=V[b+2]-V[a+2];
      const vx=V[c]-V[a],vy=V[c+1]-V[a+1],vz=V[c+2]-V[a+2];
      const cos=(ux*vx+uy*vy+uz*vz)/(Math.hypot(ux,uy,uz)*Math.hypot(vx,vy,vz));
      if(cos<cosMin){cosMin=cos;premier=i;}
    }
    const a=ids[premier];
    let b=ids[(premier+1)%3],c=ids[(premier+2)%3];
    if((V[b]-V[a])*(V[c+2]-V[a+2])-(V[b+2]-V[a+2])*(V[c]-V[a])<0)[b,c]=[c,b];
    const d=[V[b]-V[a],V[b+1]-V[a+1],V[b+2]-V[a+2]],e=[V[c]-V[a],V[c+1]-V[a+1],V[c+2]-V[a+2]];
    const L=Math.hypot(...d),ax=d.map(n=>n/L);
    const s=ax.reduce((n,x,k)=>n+x*e[k],0),perp=e.map((n,k)=>n-s*ax[k]),H=Math.hypot(...perp);
    if(!(L>1&&H>1))return null;
    const az=perp.map(n=>n/H),ay=[az[1]*ax[2]-az[2]*ax[1],az[2]*ax[0]-az[0]*ax[2],az[0]*ax[1]-az[1]*ax[0]];
    const x=Math.max(0,s),largeur=L-x,profondeur=s<0?H*L/(L-s):H;
    if(ay[1]<.69||largeur<4||profondeur<4)return null;
    const centre=ax.map((n,k)=>V[a+k]+n*(x+largeur*.5)+az[k]*profondeur*.5);
    return {largeur,profondeur,centre,ay,rotation:B.decor.angles(ax,ay,az)};
  }

  // « Rideau vert aplati » : les houppiers d'une même parcelle n'avaient d'abord
  // qu'une luminance propre (teinte). Chaque sujet reçoit maintenant une teinte élargie
  // et un écart de teinte par canal, de moyenne exactement 1 : le contraste entre
  // voisins augmente sans dériver la luminance moyenne de la forêt, ni le triangle,
  // ni l'appel de dessin. Les amplitudes viennent des captures à poses identiques :
  // ±5 % ne rendait que 3/255 d'écart maximal, ±10/13/9 % que 5/255, car AgX et le
  // brouillard compressent l'albédo à mi-distance ; les valeurs ci-dessous visent un
  // écart rendu de l'ordre de 10/255 entre deux houppiers voisins, dans la variation
  // naturelle d'un peuplement (soleil, ombrage, âge).
  const REPARTITIONS=Array.from({length:VARIANTES},(_,v)=>Array.from({length:SUJETS},(_,i)=>({
    ...sujet(i,v),teinte:.72+.53*bruit(i,v,719),largeur:.88+.21*bruit(i,v,7193),
    decal:[1+.13*(2*bruit(i,v,733)-1),1+.17*(2*bruit(i,v,741)-1),1+.11*(2*bruit(i,v,757)-1)]
  })));
  const DIFFERES=new WeakMap();
  if(B.botanique&&globalThis.FRender?.forme)for(let type=0;type<TYPES.length;type++)for(let v=0;v<VARIANTES;v++){
    const m=silhouetteGlace(type,v);
    for(const bois of [true,false]){
      const triangles=bois?m.bois:m.feuilles;
      globalThis.FRender.forme(nom(TYPES[type],v,'glace',bois),triangles);
      for(let j=0;j<LARGEUR_GLACE.length;j++)
        globalThis.FRender.forme(nom(TYPES[type],v,'glace-parcelle'+j,bois),geometrieParcelle(triangles,type,v,LARGEUR_GLACE[j]));
    }
  }
  function lotMiroir(lot){
    const semis=DIFFERES.get(lot.preparerDetail);
    if(!semis)return {...lot,tampon:null,tamponLoin:null,paquet:null,paquetLoin:null};
    const type=lot.typeForet,v=lot.varianteForet,essence=TYPES[type];
    const copie={...lot,objets:[],loin:[],tampon:null,tamponLoin:null,paquet:null,paquetLoin:null};
    let proche,loin,groupe;
    // Un seul modèle de bois et de feuillage par cellule évite des appels de
    // dessin supplémentaires quand les hauteurs des parcelles y varient.
    function largeurGroupe(){
      if(groupe!==undefined)return groupe;
      groupe=-1;if(lot.lisiere)return groupe;
      let min=Infinity,max=0;
      for(let n=0;n<semis.length;n+=PAS){
        const rx=semis[n+3],ry=semis[n+4],rz=semis[n+5],L=semis[n+6],H=semis[n+7],D=semis[n+8];
        const verticale=Math.sin(rz)*Math.sin(ry)*Math.sin(rx)+Math.cos(rz)*Math.cos(rx);
        if(verticale<.965 || L/D<.74 || L/D>1.35)return groupe;
        const f=H/Math.sqrt(L*D);min=Math.min(min,f);max=Math.max(max,f);
      }
      const m=(min+max)*.5,j=m<.42?0:m<.70?1:2;
      if(min/LARGEUR_GLACE[j]>.63 && max/LARGEUR_GLACE[j]<1.4)groupe=j;
      return groupe;
    }
    function ouvrir(detail){
      const existant=(detail?proche:loin)?.deref();if(existant)return existant;
      const objets=[],j=detail?-1:largeurGroupe();
      for(let n=0;n<semis.length;n+=PAS){
        const p=Array.from(semis.subarray(n,n+3)),r=Array.from(semis.subarray(n+3,n+6));
        const [L,H,D]=semis.subarray(n+6,n+9),col=Array.from(semis.subarray(n+9,n+12));
        const [rx,ry,rz]=r,cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
        const ay=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx];
        function poser(age,position,rotation,echelle,teinte){
          objets.push({shape:nom(essence,v,age,true),p:position,r:rotation,s:echelle,mat:26,color:ECORCE[type]});
          if(!lot.nu)objets.push({shape:nom(essence,v,age,false),p:position,r:rotation,s:echelle,mat:27,color:teinte});
        }
        // Racines exactes au sol. Sur une forte pente le bois doit rester
        // vertical ; idem quand la maille rectangulaire étirerait la couronne.
        if(j>=0){
          poser('glace-parcelle'+j,p,r,[L,H,D],col);
          continue;
        }
        const ax=[cy*cz,cy*sz,-sy],az=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
        const racine=ay.map((y,k)=>p[k]-y*H*.5);
        for(let i=0;i<(detail?SUJETS:ADULTES);i++){
          const a=REPARTITIONS[v][i],h=H*a.h,w=h*EPAISSEUR[type]*a.largeur;
          const pied=racine.map((x,k)=>x+ax[k]*(a.x*L)+az[k]*(a.z*D));pied[1]+=h*.5;
          poser('glace',pied,[0,a.angle,0],[w,h,w],col.map((x,k)=>x*a.teinte*(i<ADULTES?1:.92)*a.decal[k]));
        }
      }
      if(typeof WeakRef==='function'){if(detail)proche=new WeakRef(objets);else loin=new WeakRef(objets);}
      return objets;
    }
    copie.preparerLoin=()=>ouvrir(false);
    copie.preparerDetail=()=>({objets:ouvrir(true),loin:ouvrir(false)});
    copie.objetsOmbreLointaine=copie.preparerLoin;
    return copie;
  }
  function attacher(lot,semis) {
    const type=lot.typeForet,t=TYPES[type],e=ESSENCES[type],v=lot.varianteForet;
    let cacheLoin,cacheProche;
    function ouvrir(loin){
      const existant=(loin?cacheLoin:cacheProche)?.deref();
      if(existant)return existant;
      const objets=[];
      for(let n=0;n<semis.length;n+=PAS){
        const [rx,ry,rz]=semis.subarray(n+3,n+6),cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
        const largeur=semis[n+6],hauteur=semis[n+7],profondeur=semis[n+8];
        const ax=[cy*cz,cy*sz,-sy], ay=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx],az=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
        const base=ay.map((y,k)=>semis[n+k]-y*hauteur*.5), col=Array.from(semis.subarray(n+9,n+12));
        const matiere=(shape,p,r,s,mat,color)=>objets.push({shape,p,r,s,mat,color});
        for(let i=0;i<(loin?ADULTES:SUJETS);i++){
          const a=REPARTITIONS[v][i],h=hauteur*a.h,w=h*EPAISSEUR[type]*a.largeur;
          const p=base.map((x,k)=>x+ax[k]*(a.x*largeur)+az[k]*(a.z*profondeur));
          p[1]+=h*.5;
          const r=[0,a.angle,0],s=[w,h,w];
          const adulte=i<ADULTES;
          if(adulte&&!loin){
            const q=lot.leger?'low':'medium';
            const forme=partie=>B.botanique.nomForme(e,false,q,partie,v);
            matiere(lot.nu?B.botanique.nomFormeNue(false,q,v,e):forme('bois'),p,r,s,26,ECORCE[type]);
            if(!lot.nu){
              matiere(forme('feuillage'),p,r,s,27,col.map((x,k)=>x*a.teinte*.84*a.decal[k]));
              matiere(forme('clair'),p,r,s,27,col.map((x,k)=>x*a.teinte*(k===0?1.27:k===1?1.18:.96)*a.decal[k]));
            }
          }else{
            const age=adulte?(lot.lisiere?'lisiere':'loin'):a.h>.44?'jeune':'pousse';
            matiere(nom(t,v,lot.nu&&adulte?'lisiere':age,true),p,r,s,26,ECORCE[type]);
            if(!lot.nu)matiere(nom(t,v,age,false),p,r,s,27,col.map((x,k)=>x*a.teinte*(adulte?1:.92)*a.decal[k]));
          }
        }
      }
      // Le moteur possède ses buffers. Le passage sur toutes les forêts d'une
      // longue étape ne doit pas épingler plusieurs millions d'objets JavaScript.
      if(typeof WeakRef==='function'){
        if(loin)cacheLoin=new WeakRef(objets);else cacheProche=new WeakRef(objets);
      }
      return objets;
    }
    lot.preparerLoin=()=>ouvrir(true);
    lot.preparerDetail=()=>({objets:ouvrir(false),loin:ouvrir(true)});
    lot.objetsOmbreLointaine=lot.preparerLoin;
    DIFFERES.set(lot.preparerDetail,semis);
    return lot;
  }
  function serialiser(lot) {
    const {preparerDetail,preparerLoin,objetsOmbreLointaine,...d}=lot;
    // Les objets préparés pour l'ancienne vue sont reconstruits au besoin par le destinataire.
    return {...d,objets:[],loin:[],semisProgressif:{foret:true,semis:DIFFERES.get(preparerDetail).slice()}};
  }
  function rehydrater(lot) {
    const {semis}=lot.semisProgressif;delete lot.semisProgressif;return attacher(lot,semis);
  }
  function* construireEtapes(c,terrain,lots,interroger,saison,options,cadence) {
    const occupe=B.bosquets.zonesProtegees(lots,terrain),cellules=new Map(),g=c.graine>>>0;
    const secteurs=B.saisons?.secteurs(c), sites=new Map();
    const fenetre=c.sansFinFenetre;
    const troncons=(fenetre?.k0!==undefined?c.tronconsThemes||[]:[]).map((t,i)=>({
      x:B.routeSansFin.etatBord(fenetre.k0+i,c.graine).x,theme:t.theme
    })),couvert=c.id==='larche'?B.bosquets.foretStura():null;
    const froid=saison?.id==='hiver',voisin={i:-1,d:Infinity},leger=options.vegetationQualite==='low';
    const densite=options.vegetationQualite==='ultra'?.64:.52;
    let echeance=cadence?performance.now()+cadence.budget:Infinity;
    for(const nap of terrain.liste){
      if(nap.surfaceType!=='terrain'||!nap.herbeTriangles?.length)continue;
      const V=nap.sommets,I=nap.indices;
      for(const k of nap.herbeTriangles){
        const a=I[k]*13,b=I[k+1]*13,d=I[k+2]*13;
        const x=(V[a]+V[b]+V[d])/3,z=(V[a+2]+V[b+2]+V[d+2])/3;
        const ix=Math.floor(x),iz=Math.floor(z),hasard=bruit(ix,iz,g);
        if(bruit(ix,iz,g+1123)>densite)continue;
        // Masses boisées et clairières cohérentes à l'échelle de plusieurs parcelles.
        if(bruit(Math.floor(x/62),Math.floor(z/62),g+617)+hasard*.35<.22)continue;
        if(couvert&&couvert(x,z)<.23)continue;
        const coteBasse=Math.min(V[a+1],V[b+1],V[d+1]);
        if(Number.isFinite(terrain.niveauEau)&&coteBasse<terrain.niveauEau+1)continue;
        const rayon=Math.max(Math.hypot(V[a]-x,V[a+2]-z),Math.hypot(V[b]-x,V[b+2]-z),Math.hypot(V[d]-x,V[d+2]-z))+4;
        if(rayon>38||occupe(x,z,rayon))continue;
        if(terrain.niveauEauA && [a,b,d].some(j=>Number.isFinite(terrain.niveauEauA(V[j],V[j+2]))))continue;
        const libre=interroger.dansRayon(x,z,c.largeur*.5+rayon+4,voisin);
        if(libre.i>=0)continue;
        const gx=Math.floor(x/MAILLE),gz=Math.floor(z/MAILLE),caseSite=gx+','+gz;
        let theme=c.theme;
        if(troncons.length){
          let i=0;while(i+1<troncons.length&&x>=troncons[i+1].x)i++;
          theme=troncons[i].theme;
        }else if(secteurs){
          if(!sites.has(caseSite)){
            const q=interroger((gx+.5)*MAILLE,(gz+.5)*MAILLE,700,true);
            sites.set(caseSite,q.i>=0?secteurs.plages[secteurs.indices[q.i]].theme:c.theme);
          }
          theme=sites.get(caseSite);
        }
        const milieu=MILIEUX[theme]||MILIEUX[c.id];if(!milieu)continue;
        const [type,stature]=milieu;
        const sol=inscrire(V,a,b,d);if(!sol)continue;
        // La variante et le biome restent ceux de la maille historique de 100 m.
        // Les petits lots de rendu limitent le détail Moyen aux véritables premiers plans.
        const variante=Math.floor(bruit(gx,gz,g)*VARIANTES);
        const lisiere=interroger.dansRayon(x,z,70,voisin).i>=0;
        const taille=lisiere?42:MAILLE;
        const cle=taille+','+Math.floor(x/taille)+','+Math.floor(z/taille)+','+type+','+variante;
        let cellule=cellules.get(cle);
        if(!cellule){
          cellule={semis:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],
            type,v:variante,lisiere};cellules.set(cle,cellule);
        }
        const h=stature*(.66+.48*hasard),p=sol.centre.map((t,j)=>t+sol.ay[j]*h*.5);
        let col=PALETTES[type];
        if(saison)col=B.saisons.teinte(B.saisons.profil(saison.id,theme),(type===0||type===3)?'feuillage-caduque':'feuillage-persistant',col,x,z);
        const ton=.55+.47*hasard;
        cellule.semis.push(...p,...sol.rotation,sol.largeur,h,sol.profondeur,...col.map(t=>t*ton));
        // Les racines occupent le triangle. Les arbres poussent à la verticale.
        // Limiter la borne à ces hauteurs évite d'ouvrir en Moyen tout un grand
        // lot à flanc de coteau à cause d'une marge verticale de largeur du sol.
        const couronne=.71*h*EPAISSEUR[type]*1.09+.4;
        for(let j=0;j<3;j++){
          const bas=Math.min(V[a+j],V[b+j],V[d+j]),haut=Math.max(V[a+j],V[b+j],V[d+j]);
          cellule.min[j]=Math.min(cellule.min[j],bas-(j===1?.4:couronne));
          cellule.max[j]=Math.max(cellule.max[j],haut+(j===1?h+.4:couronne));
        }
      }
      if(cadence&&performance.now()>=echeance){yield 'parcelles boisées';echeance=performance.now()+cadence.budget;}
    }
    const resultat=[];
    for(const c0 of cellules.values()){
      const centre=c0.min.map((n,j)=>(n+c0.max[j])*.5);
      const lot={foret:true,lisiere:c0.lisiere,typeForet:c0.type,varianteForet:c0.v,nu:froid&&(c0.type===0||c0.type===3),
        population:c0.semis.length/PAS*SUJETS,parcelles:c0.semis.length/PAS,
        objets:[],loin:[],detailLointain:true,centre,rayon:Math.hypot(...centre.map((v,k)=>v-c0.min[k])),
        leger,portee:leger?330:620,bascule:c0.lisiere?(leger?17:36):4,lodReferenceFov:60,lodReferenceHeight:1080};
      resultat.push(attacher(lot,Float32Array.from(c0.semis)));
    }
    return resultat;
  }
  B.forets={construireEtapes,serialiser,rehydrater,lotMiroir,sujet,SUJETS,ADULTES,VARIANTES};
})(globalThis.BITUME=globalThis.BITUME||{});
