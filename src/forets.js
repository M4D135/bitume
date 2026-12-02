/* BITUME — régénération forestière. Les racines appartiennent au triangle de sol réellement
   dessiné. Un semis décrit une parcelle entière ; les vues FERRO partagent ses arbres adultes
   et ne matérialisent les jeunes tiges qu'au premier plan. Aucun solide ne dépend du semis. */
(function(B) {
  'use strict';
  const VARIANTES=3, SUJETS=128, ADULTES=5, MAILLE=100, PAS=12;
  const TYPES=['feuillu','pin','sapin'];
  const PALETTES=[[.15,.28,.085],[.14,.24,.085],[.065,.16,.087]];
  const MILIEUX={
    foret:[0,11],pacifique:[2,18],fjord:[2,10],montagne:[2,9],cimes:[2,8],larche:[2,11],
    cote:[1,8],marseille:[1,7],corail:[0,9],asie:[0,10],baikal:[2,11],ovale:[0,8],
    islande:[0,3.8],sierra:[1,5],desert:[1,3.8],ecosse:[0,5],carpates:[2,12],andes:[0,5]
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
  const unite=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
  function forme(type,variante,loin,bois) {
    const triangles=[];
    function face(a,b,c,origine) {
      // Normales radiales adoucies pour que des arbres de quelques pixels gardent leur volume.
      const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const ns=[a,b,c].map(p=>unite([p[0]-origine[0],(p[1]-origine[1])*.35,p[2]-origine[2]]));
      if(n.reduce((s,t,k)=>s+t*ns[0][k],0)<0)triangles.push([a,c,b,ns[0],ns[2],ns[1]]);
      else triangles.push([a,b,c,...ns]);
    }
    // Un fût et ses fourches se rejoignent également dans la version dénudée.
    function tige(a,b,r,angle) {
      const centre=a.map((n,k)=>(n+b[k])*.5);
      const pied=Array.from({length:3},(_,k)=>[a[0]+r*Math.cos(angle+k*2.0944),a[1],a[2]+r*Math.sin(angle+k*2.0944)]);
      for(let k=0;k<3;k++)face(pied[k],pied[(k+1)%3],b,centre);
    }
    for(let i=0;i<(loin?ADULTES:SUJETS);i++){
      const {x,z,h,angle}=sujet(i,variante),adulte=i<ADULTES;
      const r=h*(type==='sapin'?.096:type==='pin'?.135:.116);
      const essence=type==='sapin'?'conifere':type;
      const largeur=h*(type==='pin'?.42:.48), co=Math.cos(angle),si=Math.sin(angle);
      if(bois && (loin||!adulte)){
        tige([x,-.5,z],[x+.013*h,-.5+h*.86,z],r*.14,angle);
        if(type==='feuillu'&&adulte)for(let k=0;k<2;k++){
          const phase=angle+k*2.7;
          tige([x,-.5+h*(.38+.10*k),z],[x+Math.cos(phase)*r*.73,-.5+h*.72,z+Math.sin(phase)*r*.73],r*.095,phase);
        }
        continue;
      }
      // Les adultes comme les jeunes utilisent les vrais limbes de l'essence.
      // Quatre triangles forment les deux ailes recto-verso d'un limbe du massif lointain.
      const modele=B.botanique.formeMassif(essence,true,(i+variante)%3,bois?'bois':'toutes');
      const facteur=adulte?(loin?1.22:1):1.55;
      for(let k=0;k<modele.length;k++){
        const limbe=Math.floor(k/4);
        if(!adulte && (limbe+i)%6!==0 || loin && limbe%3===1)continue;
        const t=modele[k],attache=modele[limbe*4][0];
        triangles.push(t.map((point,j)=>{
          const p=facteur!==1&&j<3?point.map((n,k)=>attache[k]+(n-attache[k])*facteur):point;
          const a=p[0]*co-p[2]*si,b=p[2]*co+p[0]*si;
          return j<3?[x+largeur*a,-.5+h*(p[1]+.5),z+largeur*b]:unite([a/largeur,p[1]/h,b/largeur]);
        }));
      }
    }
    return triangles;
  }
  const nom=(type,v,loin,bois)=>'futaie-'+type+'-'+v+(loin?'-loin':'')+(bois?'-bois':'');
  if(B.botanique&&globalThis.FRender?.forme)for(const type of TYPES)for(let v=0;v<VARIANTES;v++)
    for(const loin of [false,true])for(const bois of [false,true])
      globalThis.FRender.forme(nom(type,v,loin,bois),forme(type,v,loin,bois));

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

  const DIFFERES=new WeakMap();
  function attacher(lot,semis) {
    const type=TYPES[lot.typeForet],v=lot.varianteForet;
    function ouvrir(loin) {
      const objets=loin?lot.loin:lot.objets;
      if(objets.length)return objets;
      const bois=nom(type,v,loin,true),feuillage=nom(type,v,loin,false);
      for(let i=0;i<semis.length;i+=PAS){
        const p=Array.from(semis.subarray(i,i+3)),r=Array.from(semis.subarray(i+3,i+6)),s=Array.from(semis.subarray(i+6,i+9));
        objets.push({shape:bois,p,r,s,mat:26,color:[.21,.15,.09]});
        if(!lot.nu) objets.push({shape:feuillage,p,r,s,mat:27,color:Array.from(semis.subarray(i+9,i+12))});
      }
      return objets;
    }
    lot.preparerDetail=()=>{ouvrir(false);ouvrir(true);return lot;};
    lot.preparerLoin=()=>ouvrir(true);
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
        if(rayon>38||occupe(x,z,rayon)||options.surChemin?.(x,z,rayon))continue;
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
        const cle=caseSite+','+type;
        let cellule=cellules.get(cle);
        if(!cellule){
          cellule={semis:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],
            type,v:Math.floor(bruit(gx,gz,g)*VARIANTES)};cellules.set(cle,cellule);
        }
        const h=stature*(.66+.48*hasard),p=sol.centre.map((t,j)=>t+sol.ay[j]*h*.5);
        let col=PALETTES[type];
        if(saison)col=B.saisons.teinte(B.saisons.profil(saison.id,theme),type===0?'feuillage-caduque':'feuillage-persistant',col,x,z);
        const ton=.55+.47*hasard;
        cellule.semis.push(...p,...sol.rotation,sol.largeur,h,sol.profondeur,...col.map(t=>t*ton));
        const R=Math.hypot(sol.largeur,h,sol.profondeur)*.54;
        for(let j=0;j<3;j++){cellule.min[j]=Math.min(cellule.min[j],p[j]-R);cellule.max[j]=Math.max(cellule.max[j],p[j]+R);}
      }
      if(cadence&&performance.now()>=echeance){yield 'parcelles boisées';echeance=performance.now()+cadence.budget;}
    }
    const resultat=[];
    for(const c0 of cellules.values()){
      const centre=c0.min.map((n,j)=>(n+c0.max[j])*.5);
      const lot={foret:true,typeForet:c0.type,varianteForet:c0.v,nu:froid&&c0.type===0,
        population:c0.semis.length/PAS*SUJETS,parcelles:c0.semis.length/PAS,
        objets:[],loin:[],detailLointain:true,centre,rayon:Math.hypot(...centre.map((v,k)=>v-c0.min[k])),
        portee:leger?330:620,bascule:leger?12:38,lodReferenceFov:60,lodReferenceHeight:1080};
      resultat.push(attacher(lot,Float32Array.from(c0.semis)));
    }
    return resultat;
  }
  B.forets={construireEtapes,serialiser,rehydrater,sujet,SUJETS,ADULTES,VARIANTES,forme};
})(globalThis.BITUME=globalThis.BITUME||{});
