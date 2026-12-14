(function(B){'use strict';B.poste=B.poste||{};
  // Interface FerroView : x devant, y haut, z droite. Unités en mètres.
  const LARGEUR=.12, HEADER=.015, CONTENU=.036, ESPACE=.0015, DUREE=200;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function triangle(p,a,b,c,na,nb,nc){
    const n=na||unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,n,nb||n,nc||n]);
  }
  // Ressort critique (réponse à un échelon), renormalisé sur 200 ms.
  // Les extrémités exactes évitent un résidu de hauteur et un saut de layout.
  function ressort(ms){
    const t=clamp(Number.isFinite(ms)?ms/DUREE:1,0,1);
    if(t===0||t===1)return t;
    return (1-(1+6*t)*Math.exp(-6*t)-36*Math.exp(-6)*t*t*(t-1))/(1-7*Math.exp(-6));
  }
  function hauteurExpansion(ms,de=0,vers=1){
    const a=clamp(Number.isFinite(de)?de:0,0,1),b=clamp(Number.isFinite(vers)?vers:1,0,1);
    return CONTENU*(a+(b-a)*ressort(ms));
  }
  // Plaque convexe : quatre anneaux de chanfrein en LOD0, deux en LOD1.
  // Les normales de la face plane ne sont pas contaminées par les flancs.
  function plaque(p,x0,x1,y,z,w,h,r,loin){
    if(w<=0||h<=0||x1<=x0)return;
    const b=loin?0:Math.min(.00065,(x1-x0)*.35,h*.19,w*.19);
    r=Math.min(r,h*.47,w*.47);
    const profil=loin?[[x0,0,0],[x1,0,0]]:[[x0,b,-1],[x0+b,0,0],[x1-b,0,0],[x1,b,1]];
    const rings=profil.map(([x,d,nx])=>{
      const points=[],normales=[];const a=w/2-d,c=h/2-d;
      if(loin){
        for(const [u,v] of [[a,-c],[a,c],[-a,c],[-a,-c]])points.push([x,y+v,z+u]);
      }else{
        const rad=Math.max(r-d,Math.min(a,c)*.12);
        for(let k=0;k<4;k++)for(let j=0;j<4;j++){
          const t=(k+j/3)*Math.PI/2,co=Math.cos(t),si=Math.sin(t);
          const u=(k===0||k===3?1:-1)*(a-rad)+rad*co;
          const v=(k<2?1:-1)*(c-rad)+rad*si;
          points.push([x,y+v,z+u]);
          normales.push(nx?[nx,0,0]:[0,si,co]);
        }
      }
      return {points,normales};
    });
    const n=rings[0].points.length;
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,A=rings[k],D=rings[k+1];
      const a=A.points[i],b=A.points[j],c=D.points[i],d=D.points[j];
      if(loin){triangle(p,a,c,d);triangle(p,a,d,b);}
      else{
        const na=A.normales[i],nb=A.normales[j],nc=D.normales[i],nd=D.normales[j];
        triangle(p,a,c,d,na,nc,nd);triangle(p,a,d,b,na,nd,nb);
      }
    }
    for(const k of [0,rings.length-1]){
      const front=k!==0,pts=rings[k].points,centre=[profil[k][0],y,z],nrm=[front?1:-1,0,0];
      if(loin){
        for(const [a,b,c] of [[0,1,2],[0,2,3]])triangle(p,pts[a],pts[front?c:b],pts[front?b:c],nrm,nrm,nrm);
      }else for(let i=0;i<n;i++){
        const j=(i+1)%n;
        triangle(p,centre,pts[front?j:i],pts[front?i:j],nrm,nrm,nrm);
      }
    }
  }
  // Pictogramme E volumique sans texte : contour en V ouvert, joint à onglet.
  // La pointe vers la droite pivote de 90° vers le bas avec le ressort.
  function chevron(p,y,z,progression){
    const angle=-Math.PI*.5*progression,c=Math.cos(angle),s=Math.sin(angle);
    const contour=[[-.0027,.0021],[-.00165,.00315],[.00215,0],[-.00165,-.00315],[-.0027,-.0021],[.0001,0]];
    const rings=[.00162,.00228].map(x=>contour.map(([u,v])=>[x,y+u*s+v*c,z+u*c-v*s]));
    const a=rings[0],b=rings[1];
    for(const [i,j,k] of [[0,1,2],[0,2,5],[5,2,3],[5,3,4]]){
      triangle(p,a[k],a[j],a[i]);triangle(p,b[i],b[j],b[k]);
    }
    for(let i=0;i<6;i++){
      const j=(i+1)%6;triangle(p,a[i],a[j],b[j]);triangle(p,a[i],b[j],b[i]);
    }
  }
  const index=(v,defaut)=>Number.isInteger(v)&&v>=-1&&v<=2?v:defaut;
  B.poste['accordion']={
    placement:{recul:[0,0],pas:.135,souplesse:0,rayon:.061,raccord:0},
    dureeMs:DUREE,hauteurExpansion,
    // ouverte : 0..2 ou -1 (toutes fermées). precedente : état avant transition.
    // tempsMs : temps depuis changement ; absent = état final. Saison neutre.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const ouverte=index(o.ouverte,0),precedente=index(o.precedente,-1),t=ressort(o.tempsMs);
      const pieces=[],parNom=Object.create(null);
      function piece(nom,mat,couleur,alpha){
        if(!parNom[nom]){
          const p={nom:'poste-accordion-'+nom,tri:[],mat,couleur,groupe:'accordion'};
          // Alpha optionnel pour le chemin transparent du moteur. La laque
          // reste un repli brillant si le consommateur ne lit que les 5 champs.
          if(alpha!==undefined)p.alpha=alpha;
          parNom[nom]=p;pieces.push(p);
        }
        return parNom[nom];
      }
      let y=0;
      for(let i=2;i>=0;i--){
        const prog=(i===precedente?1-t:0)+(i===ouverte?t:0);
        const h=CONTENU*prog>=.000025?CONTENU*prog:0;
        if(h){
          plaque(piece('verre',16,[.048,.072,.088],.42),-.0031,-.00015,y+h/2,0,.116,h,.0024,loin);
          const rail=Math.min(.00075,h*.20);
          const bord=piece('chants-verre',1.125,[.16,.22,.24]);
          for(const cy of [y+rail/2,y+h-rail/2])plaque(bord,-.0003,.00022,cy,0,.112,rail,.0003,loin);
          if(!loin&&h>.002)for(const z of [-.0555,.0555])plaque(bord,-.00027,.00019,y+h/2,z,.00048,h-2*rail-.0002,.0002,true);
        }
        const cy=y+h+HEADER/2,actif=i===ouverte;
        const cadre=piece('cadres-bronze',1.125,[.13,.098,.073]);
        plaque(cadre,-.004,actif ? .00064 : .00115,cy,0,LARGEUR,HEADER,.0031,loin);
        if(actif)plaque(piece('cadre-ambre',1.25,[.96,.23,.012]),.00050,.00115,cy,0,LARGEUR,HEADER,.0031,loin);
        const face=actif?piece('face-active',17,[.067,.041,.025]):piece('faces-graphite',17,[.052,.043,.036]);
        plaque(face,.0006,.0016,cy,0,.1178,.0128,.0025,loin);
        const glyphe=actif?piece('chevron-ambre',18.125,[1,.51,.092]):piece('chevrons-ivoire',18.125,[.73,.60,.44]);
        chevron(glyphe,cy,.048,prog);
        const repere=actif?piece('repere-ambre',16,[.75,.22,.025]):piece('reperes-gris',1.125,[.24,.21,.17]);
        plaque(repere,.00158,.00203,cy,-.048,.0012,.006,.00055,loin);
        y+=h+HEADER+(i?ESPACE:0);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
