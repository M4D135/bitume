// Cent sous-parcelles par parcelle plantée. La forme du terrain fixe tous les pieds,
// quelle que soit la caméra. Le niveau de détail ne conserve que les brins lisibles.
(function(B){
  'use strict';
  const DIVISIONS=B.vegetation.divisionsSemis, MAILLE=24;
  // Décalage déterministe d'une sous-parcelle (mission du 6 décembre 2026) : brise le damier parfait
  // qui alignait les brins en rangs diagonaux. Même couple (i, j), même sortie, jamais de hasard tiré.
  const grille=(i,j)=>{const n=(Math.imul(i+1,7349)^Math.imul(j+1,233)^0x9e3779b9)>>>0;return ((n^(n>>>13))>>>0)/4294967296;};
  const brins=B.vegetation.BRINS_FORMES;
  const indices=new WeakMap(),geometries=new WeakMap();
  const niveaux=[8,32,128,512,1024,4096];
  const nom=n=>'prairie-touffue-'+n;
  // FERRO élimine un rang de végétation avant la projection. Une lame entière
  // doit rester dans la même cellule 32×32, y compris au niveau intermédiaire.
  function garderCellule(points,x,z){
    const eps=1e-6, ix=Math.min(31,Math.max(0,Math.floor((x+.5)*32)));
    const iz=Math.min(31,Math.max(0,Math.floor((z+.5)*32)));
    const x0=ix/32-.5,z0=iz/32-.5;
    for(const p of points){
      p[0]=Math.max(x0+eps,Math.min(x0+1/32-eps,p[0]));
      p[2]=Math.max(z0+eps,Math.min(z0+1/32-eps,p[2],-p[0]-eps));
    }
  }
  // Les niveaux partagent un préfixe de racines. Un brin court à deux faces
  // remplace les six triangles de la longue tige principale à cette échelle.
  if(globalThis.FRender?.forme){
    const source=B.vegetation.forme('prairie-val-4096-a'),faces=[];
    for(let i=0;i<4096;i++){
      const [a,b]=source[i*6],c=source[i*6+4][2].slice();
      const dx=(b[0]-a[0])*1.15,dz=(b[2]-a[2])*1.15;
      const A=[a[0]-dx,a[1],a[2]-dz],D=[b[0]+dx,b[1],b[2]+dz];
      for(const p of [A,D]){
        p[0]=Math.max(-.5,Math.min(.5,p[0]));
        p[2]=Math.max(-.5,Math.min(-p[0],p[2]));
      }
      garderCellule([A,D,c],(a[0]+b[0])/2,(a[2]+b[2])/2);
      const nx=-(D[2]-A[2]),nz=D[0]-A[0],l=Math.hypot(nx,nz)||1;
      const N=[nx/l,0,nz/l],R=[-N[0],0,-N[2]];
      faces.push([A,D,c,N,N,N],[A,c,D,R,R,R]);
      if(niveaux.includes(i+1))globalThis.FRender.forme(nom(i+1),faces.slice());
    }
  }

  // Un seul dessin pour les 100 sous-parcelles vues plus loin. Les racines
  // proviennent des mêmes brins ; les pieds occultés par le sol restent sous le sol.
  const FORMES_GROUPES={};
  if(globalThis.FRender?.forme){
    const source=globalThis.FRender.shared?.shapes?.get(nom(4096));
    if(source)for(const rangs of [2,6]){
      const faces=[];
      for(let j=0;j<DIVISIONS;j++)for(let i=0;i+j<DIVISIONS;i++)for(let face=0;face<(i+j<DIVISIONS-1?2:1);face++){
        const signe=face?-1:1, u=(i+.5+(grille(i,j)-.5)*.7)/DIVISIONS-.5, v=(j+.5+(grille(j,i)-.5)*.7)/DIVISIONS-.5;
        for(let rang=0;rang<rangs;rang++){
          const [a,b,c,n]=source[2*((rang+i+2*j+face)%8)];
          const mx=(a[0]+b[0])/2,mz=(a[2]+b[2])/2;
          const local=(p,epaisseur)=>{
            const x=Math.max(-.5,Math.min(.5,mx+(p[0]-mx)*epaisseur));
            const z=Math.max(-.5,Math.min(-x,mz+(p[2]-mz)*epaisseur));
            return [u+signe*x/DIVISIONS,p[1],v+signe*z/DIVISIONS];
          };
          const A=local(a,2),D=local(b,2),C=local(c,1);
          garderCellule([A,D,C],u+signe*mx/DIVISIONS,v+signe*mz/DIVISIONS);
          const N=[signe*n[0],n[1],signe*n[2]],R=N.map(x=>-x);
          faces.push([A,D,C,N,N,N],[A,C,D,R,R,R]);
        }
      }
      FORMES_GROUPES[rangs]='prairie-parcelle-'+rangs;
      globalThis.FRender.forme(FORMES_GROUPES[rangs],faces);
    }
  }

  // Chaque adulte fixe une plaque de semis à l'intérieur de son emprise déjà
  // vérifiée sur l'accotement. Les groupes partagent les mêmes racines à tous les LOD.
  const especes=new Set(['taillis-val','fougeres-val','fleurs-val']);
  function sousBois(espece){
    const faces=[];
    const alea=i=>{const n=Math.imul(i+37,2654435761);return ((n^(n>>>16))>>>0)/4294967296;};
    for(let i=0;i<100;i++){
      const caseId=(i*37)%(DIVISIONS**2), x=(caseId%DIVISIONS+.3+.4*alea(i*3))/DIVISIONS-.5;
      const z=(Math.floor(caseId/DIVISIONS)+.3+.4*alea(i*3+1))/DIVISIONS-.5;
      const angle=Math.PI*2*alea(i*3+2),h=.20+.29*alea(i+187);
      const sommet=espece==='fleurs-val'?h*.69:h;
      // Frondes arquées, rejets dressés ou pétales autour du sommet d'une hampe.
      const petales=espece==='fleurs-val', arbuste=espece==='taillis-val';
      const pied=[x,-.5,z],coeur=[x,-.5+sommet,z];
      function rectoVerso(a,b,c){
        const d=b.map((v,k)=>v-a[k]),e=c.map((v,k)=>v-a[k]);
        const n=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]];
        const l=Math.hypot(...n),N=n.map(v=>v/l),R=N.map(v=>-v);
        faces.push([a,b,c,N,N,N],[a,c,b,R,R,R]);
      }
      if(petales)rectoVerso(pied,[x+.008,-.5,z],coeur);
      for(let f=0;f<(petales?5:3);f++){
        const t=angle+f*Math.PI*2/(petales?5:3),cx=Math.cos(t),cz=Math.sin(t);
        const largeur=petales?.012:.009,longueur=arbuste?.024:petales?.026:.038;
        const y=-.5+(petales?sommet+.028:h*(arbuste?.62:.87));
        const l=[x+cx*longueur*.55-cz*largeur,y,z+cz*longueur*.55+cx*largeur];
        const r=[x+cx*longueur*.55+cz*largeur,y,z+cz*longueur*.55-cx*largeur];
        const pointe=[x+cx*longueur,-.5+(petales?sommet+.018:arbuste?h:h*.55),z+cz*longueur];
        rectoVerso(petales?coeur:pied,r,l);rectoVerso(l,r,pointe);
      }
      if(i===24||i===99)globalThis.FRender.forme('semis-'+espece+'-'+(i+1),faces.slice());
    }
  }
  if(globalThis.FRender?.forme)for(const espece of especes)sousBois(espece);

  function base(o){
    let g=geometries.get(o);
    if(g)return g;
    const [rx,ry,rz]=o.r, cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
    const x=[cy*cz,cy*sz,-sy],z=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
    const y=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx];
    const dx=x.map(v=>v*o.s[0]),dz=z.map((v,k)=>v*o.s[2]+x[k]*(o.groundShear||0));
    const h=Math.min(.3,o.s[1]*.70);
    g={dx,dz,origine:o.p.map((v,k)=>v+y[k]*(h-o.s[1])*.5),h,tri:!!o.groundCover,
      rayon:(Math.hypot(...dx)+Math.hypot(...dz))*.5,brins:brins[o.shape]};
    geometries.set(o,g);return g;
  }
  // Les objets ajoutés à setLots sont statiques dans chaque monde, y compris au raccord.
  // Une sous-parcelle de détail regroupe 25 petits triangles, ouverts par FERRO à la demande.
  const blocs=[[-.25,-.25,1],[.25,-.25,1],[-.25,.25,1],[-.25,-.25,-1]];
  function planter(o,g,u,v,signe,echelle,shape,n){
    return {shape,p:g.origine.map((x,k)=>x+u*g.dx[k]+v*g.dz[k]),
      s:[signe*echelle*o.s[0],g.h,signe*echelle*o.s[2]],r:o.r,
      groundCover:true,groundShear:signe*echelle*(o.groundShear||0),windResponsive:true,mat:o.mat,color:o.color,brins:n};
  }
  function sources(decor) {
    let source=indices.get(decor);
    if(source)return source;
    const plans=[],cases=new Map(),cellules=new Map();
    function ajouter(p){
      const maille=p.type===0?10:20, maximum=p.type===0?130000:p.type===1?30000:2000;
      const charge=p.type===0?25*p.g.brins:p.type===1?600:100;
      const cle=[p.type,p.parent,Math.floor(p.centre[0]/maille),Math.floor(p.centre[2]/maille)].join('/');
      let groupe=cellules.get(cle);
      if(!groupe||groupe.charge+charge>maximum){
        groupe={type:p.type,parent:p.parent,plans:[],centre:p.centre.slice(),rayon:0,portee:p.portee,charge:0};
        plans.push(groupe);cellules.set(cle,groupe);
      }
      groupe.rayon=Math.max(groupe.rayon,p.rayon+Math.hypot(...p.centre.map((x,k)=>x-groupe.centre[k])));
      groupe.plans.push(p);groupe.charge+=charge;
    }
    if(decor.vegetation&&!decor.saison?.neige)for(let parent=0;parent<decor.lots.length;parent++){
      const lot=decor.lots[parent];if(!lot.vegetation)continue;
      for(const o of lot.objets){
        if(especes.has(o.shape)){
          ajouter({type:2,o,parent,centre:o.p,rayon:Math.max(...o.s),portee:69});continue;
        }
        if(!brins[o.shape])continue;
        const g=base(o);
        if(g.tri)ajouter({type:1,o,g,parent,centre:g.origine,rayon:g.rayon+g.h,portee:88});
        for(let b=0;b<4;b++){
          let [u,v,signe]=blocs[b];
          if(!g.tri&&b===3){u=.25;v=.25;signe=1;}
          const a=g.tri?u-signe/12:u,c=g.tri?v-signe/12:v;
          const centre=g.origine.map((x,k)=>x+a*g.dx[k]+c*g.dz[k]);
          ajouter({type:0,o,g,parent,u,v,signe,centre,rayon:g.rayon*(g.tri?.67:.5)+g.h,portee:52});   // dix mètres avant le 14/12/2026 : David voyait les touffes s'afficher en roulant
        }
      }
    }
    for(let index=0;index<plans.length;index++){
      const plan=plans[index],[x,,z]=plan.centre,r=plan.rayon+plan.portee;
      for(let i=Math.floor((x-r)/MAILLE);i<=Math.floor((x+r)/MAILLE);i++)
        for(let j=Math.floor((z-r)/MAILLE);j<=Math.floor((z+r)/MAILLE);j++){
          const cle=i+','+j,l=cases.get(cle);
          if(l)l.push(index);else cases.set(cle,[index]);
        }
    }
    source={plans,cases};indices.set(decor,source);return source;
  }
  function ouvrir(plan,loin,glace){
    const {type,o,g}=plan;
    if(type===2){
      const plantes=loin||glace?25:100;
      return [{...o,shape:'semis-'+o.shape+'-'+plantes,plantes}];
    }
    if(type===1){
      const n=loin||glace?2:6;
      return [planter(o,g,0,0,1,1,'prairie-parcelle-'+n,n*100)];
    }
    const n=g.tri?(glace?8:loin?Math.min(32,g.brins):g.brins):9;
    const shape=g.tri?nom(n):o.shape,resultat=[];
    for(let j=0;j<5;j++)for(let i=0;i<(g.tri?5-j:5);i++){
      const u=plan.u+plan.signe*((i+.5)/10-.25),v=plan.v+plan.signe*((j+.5)/10-.25);
      const nb=g.tri&&i+j<4?2:1;
      for(let f=0;f<nb;f++)resultat.push(planter(o,g,u,v,plan.signe*(f?-1:1),.1,shape,n));
    }
    return resultat;
  }
  const mondes=new WeakMap();
  function avecLots(decor,originaux,glace=false){
    let monde=mondes.get(decor);
    if(!monde){monde={};mondes.set(decor,monde);}
    const cle=glace?'retro':'principal';
    if(monde[cle])return monde[cle].lots;
    const src=sources(decor),lots=originaux.slice(),debut=lots.length;
    for(const plan of src.plans){
      const l={prairieProche:true,objets:[],loin:[],detailLointain:true,ombre:false,
        centre:plan.centre,rayon:plan.rayon,portee:plan.portee,bascule:plan.type===0?4:16,
        lodReferenceFov:60,lodReferenceHeight:1080};
      l.preparerDetail=()=>{if(!l.objets.length)l.objets=plan.plans.flatMap(p=>ouvrir(p,false,glace));l.preparerLoin();return l;};
      l.preparerLoin=()=>{if(!l.loin.length)l.loin=plan.plans.flatMap(p=>ouvrir(p,true,glace));return l.loin;};
      lots.push(l);
    }
    monde[cle]={lots,debut};
    return lots;
  }
  // seulsSousBois : le tapis GPU dessine déjà les brins d'herbe (mission du 6 décembre 2026) ; seules
  // les espèces irrégulières (fougères, fleurs, taillis) restent ouvertes par-dessus le tapis.
  function masque(decor,cam,aspect,qualite,glace,vue,occlus,seulsSousBois){
    const monde=mondes.get(decor)?.[glace?'retro':'principal'];
    if(!monde)return occlus;
    const src=sources(decor);
    if(vue.monde!==monde){
      vue.monde=monde;vue.masque=new Uint8Array(monde.lots.length);vue.masque.fill(1,monde.debut);
      vue.selection=[];vue.candidats=[[],[],[]];
    }
    const m=vue.masque;
    if(occlus)m.set(occlus.subarray(0,monde.debut));else if(vue.occlus)m.fill(0,0,monde.debut);
    vue.occlus=!!occlus;
    for(const i of vue.selection)m[monde.debut+i]=1;
    vue.selection.length=0;
    for(const liste of vue.candidats)liste.length=0;
    if(!qualite||qualite==='off')return m;
    const eye=cam.pos,axes=FRender.shared.cameraAxes(cam),v=Math.tan((cam.fov||60)*Math.PI/360),h=v*aspect;
    const radii=vue.rayons||(vue.rayons={});FRender.shared.setFrustumRadii(radii,h,v);
    const voisins=src.cases.get(Math.floor(eye[0]/MAILLE)+','+Math.floor(eye[2]/MAILLE));
    if(!voisins)return m;
    // Finesse ×10 (mission du 6 décembre) : en Fine et Extra, beaucoup plus de sous-parcelles ouvertes et un
    // plafond de charge dix fois plus grand ; Moyenne et Légère gardent leurs nombres, le Mac en Moyenne doit
    // rester à soixante images.
    const zoneFine=globalThis.BITUME.zonesDetail?globalThis.BITUME.zonesDetail.rayons(qualite)[0]:80;
    const budget=glace?[1,2,1]:qualite==='ultra'?[48,28,26]:qualite==='high'?[36,22,20]:qualite==='medium'?[8,10,8]:[1,2,1];
    // Insertion dans trois listes de taille bornée. Aucun balayage des autres secteurs.
    for(const i of voisins){
      const p=src.plans[i];
      if(occlus?.[p.parent])continue;
      if(seulsSousBois&&p.type!==2)continue;
      const x=p.centre[0]-eye[0],y=p.centre[1]-eye[1],z=p.centre[2]-eye[2],d2=x*x+y*y+z*z;
      // Portées lues dans les zones de détail (src/zones-detail.js) : brins à la moitié de la zone la plus fine, semis aux deux tiers,
      // parcelles presque jusqu'à son bord. Les portées des lots sont celles de la qualité la plus haute.
      const r=p.rayon,portee=glace?Math.min(p.portee,p.type===0?5:17):Math.min(p.portee,zoneFine*(p.type===0?.52:p.type===1?.88:.69));
      if(d2>(portee+r)**2)continue;
      const avant=x*axes.forward[0]+y*axes.forward[1]+z*axes.forward[2];
      if(avant < -r||Math.abs(x*axes.right[0]+y*axes.right[1]+z*axes.right[2])>avant*h+r*radii.horizontal
        ||Math.abs(x*axes.up[0]+y*axes.up[1]+z*axes.up[2])>avant*v+r*radii.vertical)continue;
      // En Extra avec le tapis GPU, les petits groupes de sous-bois dans le
      // champ ont déjà passé les tests de distance et de visibilité. Un top 26
      // faisait apparaître des parcelles entières juste à côté de la voiture.
      const liste=vue.candidats[p.type],n=seulsSousBois&&!glace&&qualite==='ultra'?Infinity:budget[p.type],pool=vue.pool||(vue.pool=new Map());
      let j=liste.length;
      if(j===n&&d2>=liste[j-1].d2)continue;
      let e=j===n?liste.pop():null;j=liste.length;
      if(!e){const cle=j*3+p.type;e=pool.get(cle);if(!e){e={};pool.set(cle,e);}}
      while(n!==Infinity&&j>0&&liste[j-1].d2>d2){liste[j]=liste[j-1];j--;}
      e.i=i;e.d2=d2;liste[j]=e;
    }
    for(let type=0;type<3;type++){
      let total=0;
      const plafond=type===0?(glace?12000:qualite==='ultra'?1400000:qualite==='high'?900000:qualite==='medium'?90000:8000):Infinity;
      for(const e of vue.candidats[type]){
        const charge=src.plans[e.i].charge;
        if(total&&total+charge>plafond)continue;
        total+=charge;m[monde.debut+e.i]=0;vue.selection.push(e.i);
      }
    }
    return m;
  }
  B.prairieProche={avecLots,masque,brinsParSubdivision:DIVISIONS**2};
})(globalThis.BITUME=globalThis.BITUME||{});
