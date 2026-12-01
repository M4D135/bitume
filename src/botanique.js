/* BITUME — arbres procéduraux : bois ramifié et feuilles individuelles, sans texture ni modèle importé.
   Une graine décrit les attaches avant le maillage : proche et loin partagent les mêmes rameaux.
   Le bois utilise l'écorce 26 ; seuls les limbes / aiguilles reçoivent le feuillage animé 27. */
(function (B) {
  'use strict';
  const PI2 = 2 * Math.PI, OR = 2.399963229728653;
  const ESSENCES = Object.freeze(['feuillu', 'pin', 'conifere']);
  const QUALITES = Object.freeze(['low', 'medium', 'high']);
  const MATIERES = Object.freeze({ ecorce: 26, feuillage: 27 });
  const VARIANTES = 3;
  const BUDGETS = Object.freeze({
    low: Object.freeze({ segments: Object.freeze({proche:2,loin:1}),
      feuillu: Object.freeze({branches:5,secondaires:2,rameaux:2,feuilles:6}),
      pin: Object.freeze({branches:5,secondaires:2,rameaux:2,feuilles:6}),
      conifere: Object.freeze({etages:4,branches:3,rameaux:1,feuilles:7}) }),
    medium: Object.freeze({ segments: Object.freeze({proche:3,loin:1}),
      feuillu: Object.freeze({branches:7,secondaires:3,rameaux:3,feuilles:11}),
      pin: Object.freeze({branches:7,secondaires:3,rameaux:3,feuilles:11}),
      conifere: Object.freeze({etages:6,branches:4,rameaux:2,feuilles:9}) }),
    high: Object.freeze({ segments: Object.freeze({proche:4,loin:1}),
      feuillu: Object.freeze({branches:9,secondaires:3,rameaux:4,feuilles:24}),
      pin: Object.freeze({branches:9,secondaires:3,rameaux:4,feuilles:18}),
      conifere: Object.freeze({etages:9,branches:6,rameaux:3,feuilles:12}) }),
  });
  const SILHOUETTE = Object.freeze({facesBranche:3,feuillesParRameau:2});
  function hasard(g) {
    let n=g>>>0;
    return () => { n=(n+0x6D2B79F5)>>>0; let v=Math.imul(n^(n>>>15),n|1);
      v^=v+Math.imul(v^(v>>>7),v|61); return ((v^(v>>>14))>>>0)/4294967296; };
  }
  const unite=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
  const moins=(a,b)=>a.map((v,i)=>v-b[i]);
  const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const plus=(a,b,f=1)=>a.map((v,k)=>v+b[k]*f);
  function triangle(l,a,b,c,dos=false,normales=null) {
    const n=croix(moins(b,a),moins(c,a)), aire=Math.hypot(...n);
    if(aire<1e-12)return;
    const nn=n.map(v=>v/aire); l.push([a,b,c,...(normales||[nn,nn,nn])]);
    if(dos){const inv=nn.map(v=>-v);l.push([a,c,b,inv,inv,inv]);}
  }
  const point=(br,t)=>br.a.map((v,k)=>v+(br.b[k]-v)*t+br.c[k]*4*t*(1-t));
  function tube(l,br,N,F) {
    const anneaux=[],normales=[];
    const direction=unite(moins(br.b,br.a)),reference=unite(croix(direction,Math.abs(direction[1])<.9?[0,1,0]:[1,0,0]));
    for(let i=0;i<=N;i++) {
      const t=i/N, p=point(br,t), axe=unite(moins(point(br,Math.min(1,t+.001)),point(br,Math.max(0,t-.001))));
      // Même repère transporté sur toute la branche, sans saut de 90° à la verticale.
      const u=unite(plus(reference,axe,-reference.reduce((s,x,k)=>s+x*axe[k],0))),v=croix(axe,u);
      const r=br.r0*(1-t)+br.r1*t;
      const directions=Array.from({length:F},(_,j)=>plus(u.map(x=>x*Math.cos(j*PI2/F)),v,Math.sin(j*PI2/F)));
      anneaux.push(directions.map(d=>plus(p,d,r)));
      const pente=(br.r0-br.r1)/Math.max(.001,Math.hypot(...moins(br.b,br.a)));
      normales.push(directions.map(d=>unite(plus(d,axe,pente))));
    }
    for(let i=0;i<N;i++)for(let j=0;j<F;j++) {
      const k=(j+1)%F, a=anneaux[i][j],b=anneaux[i][k],c=anneaux[i+1][j],d=anneaux[i+1][k];
      const doux=br.niveau<=1, n0=normales[i],n1=normales[i+1];
      triangle(l,a,d,c,false,doux?[n0[j],n1[k],n1[j]]:null);
      triangle(l,a,b,d,false,doux?[n0[j],n0[k],n1[k]]:null);
    }
    for(let j=0;j<F;j++)triangle(l,br.b,anneaux[N][j],anneaux[N][(j+1)%F]);
  }
  // Un limbe plié autour de sa nervure, attaché au rameau par son point de départ.
  // Aucune face ne ferme les trous entre les feuilles. Les deux faces sont nécessaires dans les glaces et ombres.
  function feuille(l,f,loin,fin,regroupement=2) {
    const facteur=loin?Math.sqrt((f.br.feuilles[1]-f.br.feuilles[0])/regroupement):1;
    const longueur=f.longueur*facteur, largeur=f.largeur*facteur;
    const axe=f.axe, cote=unite(croix(axe,f.normale)), n=unite(croix(cote,axe));
    const a=f.a, b=plus(a,axe,longueur), m=plus(plus(a,axe,longueur*.46),n,largeur*.20);
    const g=plus(plus(plus(a,axe,longueur*.43),cote,largeur),n,-largeur*.16),
      d=plus(plus(plus(a,axe,longueur*.55),cote,-largeur),n,-largeur*.16);
    // Les courtes pousses près de la cime gardent le même point d'attache, sans franchir
    // l'enveloppe FERRO lorsque plusieurs limbes deviennent un petit bouquet au loin.
    let echelle=1;
    for(const p of [b,m,g,d])for(let k=0;k<3;k++) {
      const delta=p[k]-a[k];
      if(delta>0)echelle=Math.min(echelle,(.5-a[k])/delta);
      else if(delta<0)echelle=Math.min(echelle,(-.5-a[k])/delta);
    }
    if(echelle<1)for(const p of [b,m,g,d])for(let k=0;k<3;k++)p[k]=a[k]+(p[k]-a[k])*echelle;
    if(fin&&!loin){triangle(l,a,g,m,true);triangle(l,m,g,b,true);triangle(l,a,m,d,true);triangle(l,m,b,d,true);}
    else {triangle(l,a,g,b,true);triangle(l,a,b,d,true);}
  }
  const PLANS=new Map();
  function plan(essence,qualite,variante=0) {
    const cle=essence+'|'+qualite+'|'+variante;
    if(PLANS.has(cle))return PLANS.get(cle);
    const graine={feuillu:0xB01A,pin:0xA11E,conifere:0xC005}[essence], r=hasard(graine+variante*9049);
    const budget=BUDGETS[qualite][essence], branches=[],feuilles=[];
    const ajouter=(a,b,c,r0,r1,niveau,parent=null,t=0)=>{
      const br={a,b,c,r0,r1,niveau,parent,t};branches.push(br);return br;
    };
    // Le squelette se déploie dans plusieurs couronnes qui se recouvrent en trois dimensions.
    // Les pousses terminales tournent autour de leur axe, au lieu de faire des rangées de feuilles plates.
    const hauteurFut=essence==='conifere'?.45:essence==='pin'?.31:.23;
    const fut=ajouter([0,-.5,0],[0,hauteurFut,0],[0,0,0],essence==='conifere'?.032:.025,.0012,0);
    function garnir(br,az,nb,aiguilles) {
      const debut=feuilles.length, tangent=unite(moins(br.b,br.a));
      const u=unite(croix(tangent,Math.abs(tangent[1])<.9?[0,1,0]:[1,0,0])),v=croix(tangent,u);
      for(let j=0;j<nb;j++) {
        const t=.08+.90*(j+.25)/nb, a=point(br,t), angle=az+j*OR+r()*.4;
        const radial=plus(u.map(x=>x*Math.cos(angle)),v,Math.sin(angle));
        const axe=unite(plus(radial,tangent,.20+r()*.45));
        // Roulis varié : la canopée garde de la surface vue depuis le siège, sans uniformiser l'éclairage.
        const normale=unite([r()-.5,r()-.5,r()-.5]);
        const facteur=qualite==='high'?1:qualite==='medium'?1.45:2.55;
        const longueur=(essence==='conifere'?.023:essence==='pin'?.028:.026)*(.8+.4*r())*facteur;
        feuilles.push({a,axe,normale,longueur,largeur:longueur*(essence==='conifere'?.26:essence==='pin'?.34:.48),
          br,t,rang:j,clair:r()>.64});
      }
      br.feuilles=[debut,feuilles.length];
    }
    if(essence==='conifere') {
      for(let e=0;e<budget.etages;e++) {
        const niveau=e/Math.max(1,budget.etages-1), y=-.27+.68*niveau;
        for(let i=0;i<budget.branches;i++) {
          const az=e*OR+i*PI2/budget.branches+(r()-.5)*.28;
          const portee=(.28-.235*niveau)*(.88+.18*r()), a=[0,y,0];
          const b=[Math.cos(az)*portee,y-.018-portee*.18,Math.sin(az)*portee];
          const br=ajouter(a,b,[0,-.018*(1-niveau),0],.009*(1-.7*niveau),.0012,1,fut,(y+.5)/.97);
          for(let k=0;k<budget.rameaux;k++)for(const signe of [-1,1]) {
            const t=.22+.69*(k+.4)/budget.rameaux, racine=point(br,t), az2=az+signe*(.65+r()*.45);
            const long=portee*(.48-.16*t), remontee=(k%2?-.18:.32);
            const rameau=ajouter(racine,plus(racine,[Math.cos(az2),remontee,Math.sin(az2)],long),[0,.005,0],.0024,.0003,2,br,t);
            garnir(rameau,az2,budget.feuilles,true);
          }
          garnir(br,az,Math.max(3,budget.feuilles-2),true);
        }
      }
    } else {
      const pin=essence==='pin';
      for(let i=0;i<budget.branches;i++) {
        const niveau=(i+.25)/budget.branches, az=i*OR+variante*.7+(r()-.5)*.38;
        const y=pin?-.02+.22*niveau:-.23+.35*niveau;
        // Le sommet est porté par des fourches feuillues qui reviennent vers le centre du houppier.
        // Aucun piquet central ni feuille isolée ne sert à fixer artificiellement sa hauteur.
        const sommet=pin?0:Math.max(0,(niveau-.65)/.35);
        const portee=(pin?.235:.25)*(1-.28*niveau)*(.9+.18*r())*(1-sommet*.70);
        const a=[0,y,0], b=[Math.cos(az)*portee,(pin?.22:.015)+(pin?.13:.31)*niveau+sommet*.055,Math.sin(az)*portee];
        const br=ajouter(a,b,[Math.cos(az+.7)*.015,-.026,Math.sin(az+.7)*.015],.015*(1-.45*niveau),.0028,1,fut,(y+.5)/.97);
        for(let k=0;k<budget.secondaires;k++) {
          const t=.38+.55*(k+.4)/budget.secondaires, racine=point(br,t), az2=az+(k%2?-.85:.85)+(r()-.5)*.6;
          const long=(pin?.10:.115)*(1-.18*niveau), montee=(k%3===0?.72:k%3===1?-.20:.25);
          const secondaire=ajouter(racine,plus(racine,[Math.cos(az2),pin?montee*.45:montee,Math.sin(az2)],long),[0,.009,0],.004,.0008,2,br,t);
          for(let j=0;j<budget.rameaux;j++) {
            const u=.27+.70*(j+.4)/budget.rameaux, base=point(secondaire,u), az3=az2+j*OR+.4*r();
            const haut=1-2*(j+.45)/budget.rameaux, horizontal=Math.sqrt(Math.max(0,1-haut*haut));
            const L=(pin?.08:.105)*(.85+.25*r()), direction=[Math.cos(az3)*horizontal,haut*(pin?.4:.8)+.12,Math.sin(az3)*horizontal];
            const rameau=ajouter(base,plus(base,direction,L),[0,.007,0],.0017,.00025,3,secondaire,u);
            garnir(rameau,az3,budget.feuilles,pin);
          }
          garnir(secondaire,az2,Math.max(3,budget.feuilles-4),pin);
        }
      }
    }
    const p={branches,feuilles};PLANS.set(cle,p);return p;
  }
  const CACHE=new Map();
  function geometrie(essence,qualite,variante=0) {
    if(!ESSENCES.includes(essence)||!QUALITES.includes(qualite))throw new Error('arbre ou qualité inconnue');
    variante=((variante|0)%VARIANTES+VARIANTES)%VARIANTES;
    const cle=essence+'|'+qualite+'|'+variante;
    if(CACHE.has(cle))return CACHE.get(cle);
    const p=plan(essence,qualite,variante), resultat={},groupement=essence==='conifere'&&qualite==='high'?1:2;
    for(const loin of [false,true]) {
      const bois=[],feuillage=[],clair=[];
      for(const br of p.branches) {
        if(loin&&br.niveau>=(essence==='conifere'?2:3))continue;
        const F=loin?3:br.niveau===0?(qualite==='high'?10:qualite==='medium'?8:6):br.niveau>1?3:qualite==='high'?6:4;
        const N=loin?2:essence==='conifere'&&br.niveau>1?1:br.niveau>1?2:essence==='conifere'&&br.niveau===1&&qualite==='high'?3:BUDGETS[qualite].segments.proche;
        tube(bois,br,N,F);
      }
      for(const f of p.feuilles) {
        // Deux bouquets par rameau à distance, aux mêmes attaches, surface foliaire conservée.
        if(loin) {
          const [debut,fin]=f.br.feuilles, i=f.rang;
          if(groupement===1) {if(i!==Math.floor((fin-debut-1)*.55))continue;}
          else if(i!==0&&i!==Math.floor((fin-debut-1)*.72))continue;
        }
        feuille(f.clair?clair:feuillage,f,loin,qualite==='high'&&essence==='feuillu'&&f.rang%4===0,groupement);
      }
      resultat[loin?'loin':'proche']={bois,feuillage,clair,toutes:feuillage.concat(clair)};
    }
    CACHE.set(cle,resultat);return resultat;
  }
  const forme=(e,loin,q,partie='toutes',variante=0)=>geometrie(e,q,variante)[loin?'loin':'proche'][partie];
  function nomForme(e,loin,q,partie='toutes',variante=0) {
    return 'arbre-'+e+'-'+(loin?'loin':'proche')+'-'+q+(variante?'-v'+variante:'')+(partie==='toutes'?'':'-'+partie);
  }
  const formeNue=(loin,q,variante=0)=>forme('feuillu',loin,q,'bois',variante);
  const nomFormeNue=(loin,q,variante=0)=>'arbre-feuillu-nu-'+(loin?'loin':'proche')+'-'+q+(variante?'-v'+variante:'');
  // Un seul objet par matière, pas un objet JS / draw call par feuille.
  function modeles(essence,qualite,pose,options={}) {
    const q=QUALITES.includes(qualite)?qualite:'low',variante=((options.variante|0)%VARIANTES+VARIANTES)%VARIANTES;
    const couleur=options.couleur||[.15,.28,.09],ecorce=options.ecorce||[.27,.19,.12];
    const objets=loin=>(options.nu?['bois']:loin?['bois','toutes']:['bois','feuillage','clair']).map(partie=>({
      ...pose, p:pose.p.slice(),s:pose.s.slice(),r:(pose.r||[0,0,0]).slice(),
      shape:options.nu?nomFormeNue(loin,q,variante):nomForme(essence,loin,q,partie,variante),
      mat:partie==='bois'?26:27,color:partie==='bois'?ecorce.slice():couleur.map((v,i)=>v*(partie==='clair'?[1.12,1.08,.91][i]:partie==='toutes'?[1.0432,1.0288,.9676][i]:1)),
      boisArbre:partie==='bois',
    }));
    return {proche:objets(false),loin:objets(true)};
  }
  // Bosquets : mêmes cinq sujets instanciés, avec des rameaux ajourés au loin.
  // Le modèle lointain omet le petit bois sous-pixel et conserve une feuille par ramille.
  const MASSIFS=new Map();
  function formeMassif(e,loin,variante=0,partie='toutes') {
    const cle=e+'|'+loin+'|'+variante+'|'+partie;
    if(MASSIFS.has(cle))return MASSIFS.get(cle);
    if(!loin&&e!=='conifere')return forme(e,false,'low',partie,variante);
    const p=plan(e,'low',variante),tri=[];
    if(partie==='bois') {
      for(const br of p.branches)if(!loin||br.niveau<2)tube(tri,br,1,3);
    } else {
      for(const f of p.feuilles) {
        if(loin){if(f.rang===0)feuille(tri,f,true,false,1);continue;}
        const n=f.br.feuilles[1]-f.br.feuilles[0];
        if(n>5&&f.rang===n-1)continue;
        const k=n>5?Math.sqrt(n/(n-1)):1;
        feuille(tri,{...f,longueur:f.longueur*k,largeur:f.largeur*k},false,false);
      }
    }
    MASSIFS.set(cle,tri);return tri;
  }
  const TRONC_LOINTAIN='arbre-tronc-loin',TRONC_DETAILLE='arbre-tronc-detaille';
  const TRONCS=new Map();
  function formeTroncLointain(loin=true) {
    if(TRONCS.has(loin))return TRONCS.get(loin);
    const tri=[];
    // Profil conique, toujours à l'intérieur du cylindre de collision d'origine.
    tube(tri,{a:[0,-.5,0],b:[0,.5,0],c:[0,0,0],r0:.5,r1:.06},loin?1:4,loin?6:10);
    TRONCS.set(loin,tri);return tri;
  }
  const COURONNE_ALLEE='arbre-couronne-allee',RAMURE_ALLEE='ramure-allee';
  function organes(e,q) {
    const p=plan(e,q);return {pieds:1,branches:p.branches.length-1,rameaux:p.branches.filter(b=>b.feuilles).length,
      feuilles:p.feuilles.length,pointes:p.branches.length};
  }
  function installer(rendu) {
    if(!rendu||typeof rendu.forme!=='function')return false;
    for(const e of ESSENCES)for(const q of QUALITES)for(let v=0;v<VARIANTES;v++)for(const loin of [false,true]) {
      // N'enregistrer que les parties réellement dessinées : les alias cumulés doubleraient
      // inutilement les buffers de géométrie sur téléphone, même avec un LOD léger.
      for(const partie of (loin?['bois','toutes']:['bois','feuillage','clair']))rendu.forme(nomForme(e,loin,q,partie,v),forme(e,loin,q,partie,v));
    }
    for(const q of QUALITES)for(let v=0;v<VARIANTES;v++)for(const loin of [false,true])rendu.forme(nomFormeNue(loin,q,v),formeNue(loin,q,v));
    rendu.forme(TRONC_LOINTAIN,formeTroncLointain());rendu.forme(TRONC_DETAILLE,formeTroncLointain(false));
    rendu.forme(COURONNE_ALLEE,forme('feuillu',false,'high'));rendu.forme(RAMURE_ALLEE,formeNue(false,'high'));
    return true;
  }
  B.botanique={ESSENCES,QUALITES,MATIERES,VARIANTES,BUDGETS,SILHOUETTE,forme,nomForme,formeNue,nomFormeNue,
    modeles,organes,installer,formeMassif,matiere:p=>MATIERES[p],TRONC_LOINTAIN,TRONC_DETAILLE,formeTroncLointain,COURONNE_ALLEE,RAMURE_ALLEE};
  installer(globalThis.FRender);
})(globalThis.BITUME=globalThis.BITUME||{});
