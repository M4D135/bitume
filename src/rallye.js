// Itinéraires bis. Chaque chemin partage les abscisses de la piste entre ses
// deux raccords : classement, chronométrage et projection restent continus.
(function (B) {
  'use strict';
  function hasard(seed, i) {
    let h = Math.imul(seed ^ Math.imul(i + 1, 1597334677), 2246822507);
    h = Math.imul(h ^ h >>> 15, 3266489909);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  const borner = (v,a,b) => Math.max(a,Math.min(b,v));
  const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
  const maille = 48, cle = (i,j) => i*2097152+j;
  function ranger(grille,i,j,v) {
    const k = cle(i,j), liste = grille.get(k);
    if (liste) liste.push(v); else grille.set(k,[v]);
  }

  // Les points de passage et les tangentes définissent les cubiques d’Hermite dans le monde.
  // Une fois ces points posés, le chemin ne suit plus les épingles de la chaussée.
  function dessiner(c, debut, fin, cote, amplitude, variante, pas, corde=false, passages=null) {
    const noeuds = [], longueur = fin-debut;
    for (const u of [0,.32,.67,1]) {
      const s = debut+u*longueur, f = B.circuit.echantillon(c,s);
      const rive = cote*(B.circuit.largeurA(c,s,cote)-1.7), bout = u===0 || u===1;
      const d = bout ? rive : cote*amplitude*(u<.5 ? .65+.38*variante : 1.15-.48*variante);
      const lon = bout ? 0 : (variante-.5)*longueur*(u<.5 ? .13 : -.09);
      const cos=Math.cos(f.cap),sin=Math.sin(f.cap);
      noeuds.push({x:f.x+lon*cos-d*sin, y:f.y-(bout ? rive*Math.tan(f.devers) : 0),
        z:f.z+lon*sin+d*cos, cap:f.cap,pente:f.pente});
    }
    if(corde) {
      const a=noeuds[0],b=noeuds[3],cap=Math.atan2(b.z-a.z,b.x-a.x);
      for(let i=1;i<3;i++) {
        const u=i===1?.32:.67, d=cote*amplitude*(i===1?.73+.32*variante:1.15-.39*variante);
        noeuds[i].x=a.x+(b.x-a.x)*u-Math.sin(cap)*d;
        noeuds[i].z=a.z+(b.z-a.z)*u+Math.cos(cap)*d;
      }
    }
    if(passages) noeuds.splice(1,2,...passages.map(([x,z])=>({x,z,y:0})));
    for (let i=1;i<noeuds.length-1;i++) {
      const a=noeuds[i-1], b=noeuds[i+1];
      noeuds[i].cap=Math.atan2(b.z-a.z,b.x-a.x);
      noeuds[i].pente=borner((b.y-a.y)/Math.max(1,Math.hypot(b.x-a.x,b.z-a.z)),-.18,.18);
    }
    const trace=[];
    let distance=0, dernier;
    for(let i=0;i<noeuds.length-1;i++) {
      const a=noeuds[i],b=noeuds[i+1], l=Math.hypot(b.x-a.x,b.z-a.z);
      const n=Math.max(4,Math.ceil(l/pas));
      for(let j=i?1:0;j<=n;j++) {
        const u=j/n, v=1-u, aa=v*v*(1+2*u), bb=u*u*(3-2*u), ta=l*u*v*v, tb=-l*u*u*v;
        const x=aa*a.x+bb*b.x+ta*Math.cos(a.cap)+tb*Math.cos(b.cap);
        const z=aa*a.z+bb*b.z+ta*Math.sin(a.cap)+tb*Math.sin(b.cap);
        const y=aa*a.y+bb*b.y+ta*a.pente+tb*b.pente;
        const g=6*u*v, ga=l*v*(1-3*u),gb=l*u*(3*u-2);
        const dx=g*(b.x-a.x)+ga*Math.cos(a.cap)+gb*Math.cos(b.cap);
        const dz=g*(b.z-a.z)+ga*Math.sin(a.cap)+gb*Math.sin(b.cap);
        if(dernier) distance+=Math.hypot(x-dernier.x,y-dernier.y,z-dernier.z);
        dernier={x,y,z,cap:Math.atan2(dz,dx),pente:(g*(b.y-a.y)+ga*a.pente+gb*b.pente)/Math.max(.01,Math.hypot(dx,dz)),s:distance};
        trace.push(dernier);
      }
    }
    for(let i=0;i<trace.length;i++) {
      const q=trace[i],a=trace[Math.max(0,i-1)],b=trace[Math.min(trace.length-1,i+1)];
      q.courbure=angle(b.cap-a.cap)/Math.max(.001,Math.hypot(b.x-a.x,b.z-a.z));
      q.s=debut+longueur*q.s/distance;
    }
    return {trace,distance};
  }

  // Index de la chaussée et des obstacles connus pour départager les itinéraires.
  function indexPiste(c,s0,s1) {
    const grille=new Map(), pas=Math.max(1,Math.round(9/c.pas));
    const massifs=c.couverts || (c.tunnel ? [c.tunnel] : []);
    for(let i=Math.ceil(s0/c.pas);i<c.n && i*c.pas<=s1;i+=pas) {
      const s=i*c.pas, danger=massifs.some(p=>s>=p.debut-30 && s<=p.fin+30);
      ranger(grille,Math.floor(c.x[i]/maille),Math.floor(c.z[i]/maille),{x:c.x[i],z:c.z[i],danger});
      if(c.stands?.detachee && s>=c.stands.debut && s<=c.stands.fin) {
        const voie=B.circuit.bandeStands(c,s);
        for(const d of [voie.min,(voie.min+voie.max)/2,voie.max]) {
          const [x,,z]=B.circuit.point(c,s,d);
          ranger(grille,Math.floor(x/maille),Math.floor(z/maille),{x,z,autre:true});
        }
      }
    }
    return grille;
  }
  function penaliteEntree(c,s,cote,origine,stations) {
    const dans=(p,m)=>s>=p.debut-m && s<=p.fin+m;
    if (origine!==undefined && stations?.some(p=>p.cote===cote && s+origine>=p.debutAbs-85 && s+origine<=p.finAbs+85)) return 10000;
    if ((c.couverts || (c.tunnel?[c.tunnel]:[])).some(p=>dans(p,90)) ||
      (c.ponts || []).some(p=>dans(p,65)) || (c.sauts || []).some(p=>dans(p,35))) return 10000;
    if (c.croisement && (Math.abs(s-c.croisement.haut)<85 || Math.abs(s-c.croisement.bas)<70)) return 10000;
    if (origine===undefined && ((c.stands && Math.abs(B.circuit.ecart(c,0,s))<265) ||
      c._bords?.dangers?.some(p=>p.cote===cote && dans(p,28)))) return 10000;
    return 0;
  }
  function coutTrace(trace, grille) {
    let cout=0;
    for(let i=1;i<trace.length-1;i++){
      const p=trace[i], t=(p.s-trace[0].s)/(trace[trace.length-1].s-trace[0].s), ix=Math.floor(p.x/maille), iz=Math.floor(p.z/maille);
      let dist2=10000, danger=false;
      for(let x=ix-1;x<=ix+1;x++) for(let z=iz-1;z<=iz+1;z++) {
        const liste=grille.get(cle(x,z));
        if(liste) for(const q of liste) {
          const d=(p.x-q.x)**2+(p.z-q.z)**2;
          if(d<dist2) dist2=d;
          if(q.danger && d<65**2) danger=true;
          if(q.autre && d<19**2) return 900000;
        }
      }
      const dist=Math.sqrt(dist2), cible=75*Math.sin(Math.PI*t)**1.35;
      cout += Math.max(0,cible-dist)**2*.02 + (danger ? 450 : 0);
      if(t>.10 && t<.90 && dist<17) cout+=120000;
      cout+=Math.max(0,Math.abs(p.pente)-.18)*250;
      cout+=Math.max(0,Math.abs(angle(p.cap-trace[i-1].cap))-.65)*200;
    }
    return cout;
  }
  // Deux lacets peuvent être voisins, mais leurs deux rubans ne doivent pas se superposer.
  function seRecoupe(trace) {
    const dist2=(a,b,p)=>{
      const dx=b.x-a.x,dz=b.z-a.z,u=borner(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      return (p.x-a.x-u*dx)**2+(p.z-a.z-u*dz)**2;
    };
    const cote=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
    for(let i=1;i<trace.length;i++){
      const a=trace[i-1],b=trace[i];
      for(let j=i+3;j<trace.length;j++){
        const c=trace[j-1],d=trace[j];
        if(c.s-b.s<24) continue;
        if(Math.min(c.x,d.x)>Math.max(a.x,b.x)+10 || Math.max(c.x,d.x)<Math.min(a.x,b.x)-10 ||
          Math.min(c.z,d.z)>Math.max(a.z,b.z)+10 || Math.max(c.z,d.z)<Math.min(a.z,b.z)-10) continue;
        if(cote(a,b,c)*cote(a,b,d)<0 && cote(c,d,a)*cote(c,d,b)<0 ||
          Math.min(dist2(a,b,c),dist2(a,b,d),dist2(c,d,a),dist2(c,d,b))<64) return true;
      }
    }
    return false;
  }
  function choisir(c,id,lo,hi,grille,origine,stations) {
    const n=hi-lo, seed=c.graine||0, variante=hasard(seed,id+27);
    const ovale = c.partition === 'ovale-des-forges', compact = origine == null && c.longueur < 2000;
    const cotes = ovale ? [-1] : [1,-1];  // Toutes les tribunes de l’anneau sont à l’extérieur.
    const facteurs = ovale ? [.16,.28,.45,.62] : [.27,.43];
    const cordes = compact ? [true,false] : [false];
    let meilleur, coutMin=Infinity;
    for(const part of [.73,.55,.85]) {
      const longueur=Math.min(4600,n*part);
      for(let j=0;j<7;j++) {
        const debut=lo+(n-longueur)*(.10+.8*j/6),fin=debut+longueur;
        for(const cote of cotes) {
          const base=penaliteEntree(c,debut,cote,origine,stations)+penaliteEntree(c,fin,cote,origine,stations);
          if(base>coutMin) continue;
          for(const facteur of facteurs) for(const corde of cordes) {
            const amplitude=borner(longueur*facteur,compact ? 60 : 90,300);
            const q=dessiner(c,debut,fin,cote,amplitude,variante,20,corde);
            let cout=base+coutTrace(q.trace,grille)+Math.max(0,310-q.distance)*.8+Math.abs(q.distance/longueur-1)*4+
              (1-part)*6+hasard(seed+id,j+cote)*.08;
            if(cout<coutMin) {
              const detail=dessiner(c,debut,fin,cote,amplitude,variante,7,corde);
              if(seRecoupe(detail.trace)) cout+=1000000;
              for(const pt of detail.trace) cout+=Math.max(0,Math.abs(pt.courbure)-.09)*20000;
            }
            if(cout<coutMin) {coutMin=cout;meilleur={id,debut,fin,longueur,cote,amplitude,corde};}
          }
        }
      }
    }
    const p=meilleur;
    return Object.assign(p,dessiner(c,p.debut,p.fin,p.cote,p.amplitude,variante,3,p.corde),
      {largeur:6.1+1.1*hasard(seed,id+19)});
  }
  // Une préparation de station recouvre souvent plusieurs tronçons déjà cuits.
  // Seules les abscisses de classement changent au déchargement de l'arrière.
  const tronconsRecents=new Map();
  function cheminsTroncon(c,t,k,origine,stations) {
    const actifs=(stations || []).filter(p=>p.finAbs>=origine+t.debut-85 && p.debutAbs<=origine+t.fin+85);
    const cleTroncon=[c.graine,k,...actifs.map(p=>p.debutAbs+'/'+p.finAbs+'/'+p.cote)].join(':');
    let entree=tronconsRecents.get(cleTroncon);
    if(!entree) {
      // Le premier raccord laisse au départ son public, ses gradins et leurs piliers.
      const milieu=t.debut+(t.fin-t.debut)*(k===0?.59:.5), grille=indexPiste(c,t.debut,t.fin);
      const chemins=[choisir(c,2*k,t.debut+(k===0?270:20),milieu-16,grille,origine,actifs),
        choisir(c,2*k+1,milieu+16,t.fin-20,grille,origine,actifs)];
      entree={debut:t.debut,chemins};tronconsRecents.set(cleTroncon,entree);
      if(tronconsRecents.size>40) tronconsRecents.delete(tronconsRecents.keys().next().value);
    }
    const delta=t.debut-entree.debut;
    // Le cache garde le tracé source. Chaque fenêtre possède ses hauteurs : la
    // préparation en arrière-plan ne peut pas déplacer les traces déjà en course.
    return entree.chemins.map(p=>({...p,debut:p.debut+delta,fin:p.fin+delta,
      trace:p.trace.map(q=>({...q,s:q.s+delta}))}));
  }
  // Le tremplin occupe le centre du huit. Les trois itinéraires contournent
  // les deux lobes à l'extérieur en passant par des points de paysage distincts.
  function cheminsDuHuit(c) {
    const sites=[
      [319,617,1,[[98,183],[202,225],[308,145],[285,52]]],
      [671,903,1,[[269,-151],[208,-223],[117,-201],[82,-133]]],
      [1091,1460,-1,[[-130,198],[-257,210],[-344,95],[-305,-39]]]
    ];
    return sites.map(([debut,fin,cote,passages],id)=>({id,debut,fin,longueur:fin-debut,cote,largeur:6.7,
      ...dessiner(c,debut,fin,cote,0,0,3,false,passages)}));
  }
  function installer(c,origine,stations) {
    if(c.rallye) return c.rallye;
    const chemins=[];
    if(origine!=null) {
      // Chaque tronçon est son propre domaine de recherche, à l'identique dans toutes les fenêtres.
      for(let j=0;j<c.tronconsThemes.length;j++) {
        chemins.push(...cheminsTroncon(c,c.tronconsThemes[j],c.sansFinFenetre.k0+j,origine,stations));
      }
    } else if(c.partition==='grand-huit') chemins.push(...cheminsDuHuit(c));
    else {
      const debut=c.id==='marseille'?850:c.ouvert?c.depart:0, fin=c.ouvert?c.arrivee:c.longueur;
      const nombre=Math.max(3,Math.ceil((fin-debut)/7600)),tiers=(fin-debut)/nombre;
      const grille=indexPiste(c,0,c.longueur);
      for(let i=0;i<nombre;i++) {
        // Sur le speedway, la longue liaison intérieure contourne la voie des boxes en entier.
        const ovale=c.partition==='ovale-des-forges', bornes=ovale?[55,465,1235,1570]:null;
        const lo=ovale?bornes[i]:debut+i*tiers+(i===0?55:0);
        const hi=ovale?bornes[i+1]:debut+(i+1)*tiers-(i===nombre-1?35:0);
        const p=ovale && i===2
          ? {id:i,debut:1225,fin:1570,longueur:345,cote:-1,largeur:6.7,
            ...dessiner(c,1225,1570,-1,0,0,3,false,[[-167,-160],[-87,-153],[-35,-105],[-76,-54]])}
          : choisir(c,i,lo,hi,grille);
        chemins.push(p);
        for(let j=0;j<p.trace.length;j+=3) {
          const q=p.trace[j]; ranger(grille,Math.floor(q.x/maille),Math.floor(q.z/maille),{x:q.x,z:q.z,autre:true});
        }
      }
    }
    const indices=new Int16Array(c.n);
    for(let k=0;k<chemins.length;k++) {
      const p=chemins[k];
      for(let i=Math.max(0,Math.floor(p.debut/c.pas));i<=Math.min(c.n-1,Math.ceil(p.fin/c.pas));i++) indices[i]=k+1;
    }
    return c.rallye={chemins,indices};
  }
  // Le dessin en plan reste indépendant du relief. Sa hauteur se prépare depuis
  // le champ naturel avant de terrasser : jamais depuis la plateforme déjà remblayée.
  // Garder les cotes d'origine rend la préparation idempotente (cache, saisons, LOD).
  function suivreTerrain(c, sol) {
    for (const p of c.rallye?.chemins || []) {
      const t=p.trace, n=t.length, longueurs=new Float64Array(n), cibles=new Float64Array(n);
      for (let i=0;i<n;i++) {
        const q=t[i];
        if(q.yTrace===undefined) q.yTrace=q.y;
        if(i) longueurs[i]=longueurs[i-1]+Math.hypot(q.x-t[i-1].x,q.z-t[i-1].z);
        cibles[i]=sol(q.x,q.z)+.08;
        if(!Number.isFinite(cibles[i])) cibles[i]=q.yTrace;
      }
      const total=longueurs[n-1], hauteurs=new Float64Array(n);
      // 18 % borne le catalogue courant : la montée témoin des Cimes reste
      // franchissable par la F1 sur sec et la 205 dans la boue. Si deux raccords imposent à eux seuls
      // une pente supérieure, garder leurs cotes exige de relever cette borne :
      // la valeur de repli n'est donc pas une promesse de 18 % pour tout tracé futur.
      const penteMax=Math.max(.18,Math.abs(t[n-1].yTrace-t[0].yTrace)/Math.max(1,total)+.01);
      // Lissage spatial, puis raccords sur 36 m qui conservent les deux extrémités
      // et la pente du goudron. Les ornières restent ajoutées après cette assiette.
      let a=0,b=0,somme=0;
      for(let i=0;i<n;i++) {
        while(b<n && longueurs[b]<=longueurs[i]+14) somme+=cibles[b++];
        while(a<b && longueurs[a]<longueurs[i]-14) somme-=cibles[a++];
        const d=Math.min(longueurs[i],total-longueurs[i]), u=borner(d/36,0,1), poids=u*u*(3-2*u);
        const naturel=Math.min(cibles[i],somme/Math.max(1,b-a));
        const raccord=t[i].yTrace+(naturel-t[i].yTrace)*poids;
        // Une enveloppe inférieure commence la descente assez tôt : elle ne
        // remonte pas un fond de vallée pour conserver la cote du goudron voisin.
        const acces=Math.max(t[0].yTrace-penteMax*longueurs[i],t[n-1].yTrace-penteMax*(total-longueurs[i]));
        hauteurs[i]=Math.max(acces,raccord);
      }
      // Le filtre de pente empêche une descente brute de vallée de devenir un mur
      // infranchissable. Deux passages avec bornes fixes gardent les raccords exacts.
      for(let i=1;i<n;i++) {
        const dy=penteMax*(longueurs[i]-longueurs[i-1]);
        hauteurs[i]=Math.min(hauteurs[i],hauteurs[i-1]+dy);
      }
      hauteurs[n-1]=t[n-1].yTrace;
      for(let i=n-2;i>=0;i--) {
        const dy=penteMax*(longueurs[i+1]-longueurs[i]);
        hauteurs[i]=Math.min(hauteurs[i],hauteurs[i+1]+dy);
      }
      let distance=0;
      for(let i=0;i<n;i++) {
        t[i].y=hauteurs[i];
        if(i) distance+=Math.hypot(longueurs[i]-longueurs[i-1],hauteurs[i]-hauteurs[i-1]);
        t[i].s=distance;
      }
      p.distance=distance;
      for(let i=0;i<n;i++) {
        const a=Math.max(0,i-1),b=Math.min(n-1,i+1);
        t[i].pente=(hauteurs[b]-hauteurs[a])/Math.max(.01,longueurs[b]-longueurs[a]);
        t[i].s=p.debut+p.longueur*t[i].s/distance;
      }
    }
  }
  // s indique le classement sur le grand parcours. La répartition suit la longueur réellement roulée.
  function point(c,p,s,out={}) {
    const t=p.trace; let lo=0,hi=t.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1; if(t[m].s>s)hi=m;else lo=m;}
    const a=t[lo],b=t[hi],u=borner((s-a.s)/(b.s-a.s),0,1);
    interpoler(a,b,u,out);return out;
  }
  function interpoler(a,b,u,out) {
    out.x=a.x+u*(b.x-a.x); out.y=a.y+u*(b.y-a.y); out.z=a.z+u*(b.z-a.z);
    out.courbure=a.courbure+u*(b.courbure-a.courbure); out.s=a.s+u*(b.s-a.s); out.cap=a.cap+angle(b.cap-a.cap)*u;out.pente=a.pente+u*(b.pente-a.pente);
  }
  // Compatibilité des aides en coordonnées piste : projection latérale du vrai point monde.
  function axe(c,p,s) {
    const q=point(c,p,s), f=B.circuit.echantillon(c,s);
    return -(q.x-f.x)*Math.sin(f.cap)+(q.z-f.z)*Math.cos(f.cap);
  }
  const indexChemins=new WeakMap();
  function indexer(c) {
    const r=c.rallye;
    let grille=indexChemins.get(r);
    if(grille)return grille;
    grille=new Map();
    for(const p of r.chemins) for(let i=1;i<p.trace.length;i++){
      const a=p.trace[i-1],b=p.trace[i],h=p.largeur/2;
      const seg={p,a,b,dx:b.x-a.x,dz:b.z-a.z};
      seg.norme2=seg.dx**2+seg.dz**2;
      for(let x=Math.floor((Math.min(a.x,b.x)-h)/maille);x<=Math.floor((Math.max(a.x,b.x)+h)/maille);x++)
        for(let z=Math.floor((Math.min(a.z,b.z)-h)/maille);z<=Math.floor((Math.max(a.z,b.z)+h)/maille);z++) ranger(grille,x,z,seg);
    }
    indexChemins.set(r,grille);return grille;
  }
  // Rayon supplémentaire au-delà du bord. La hauteur départage les niveaux d’un ouvrage.
  // Un tampon fourni est réutilisé dans le pas de physique. Le masque des décors peut
  // s’arrêter au premier segment touché, sans demander le point le plus proche.
  function chercher(c,x,z,y,out,rayon) {
    if(!c.rallye) return null;
    const grille=indexer(c);
    let meilleur=Infinity, segment=null, part=0, distance2;
    for(let i=Math.floor((x-rayon)/maille);i<=Math.floor((x+rayon)/maille);i++)
      for(let j=Math.floor((z-rayon)/maille);j<=Math.floor((z+rayon)/maille);j++) {
        const liste=grille.get(cle(i,j)); if(!liste) continue;
        for(const seg of liste) {
          const {a,b,dx,dz}=seg, ex=x-a.x, ez=z-a.z, u=borner((dx*ex+dz*ez)/seg.norme2,0,1);
          const d2=(ex-u*dx)**2+(ez-u*dz)**2;
          if(d2>(rayon+seg.p.largeur*.5)**2) continue;
          if(out===null) return true;
          const score=d2+(Number.isFinite(y)?(y-a.y-u*(b.y-a.y))**2:0);
          if(score<meilleur){meilleur=score;segment=seg;part=u;distance2=d2;}
        }
      }
    if(!segment) return null;
    interpoler(segment.a,segment.b,part,out);
    out.chemin=segment.p;out.largeur=segment.p.largeur;out.distance=Math.sqrt(distance2);
    out.d=-(x-out.x)*Math.sin(out.cap)+(z-out.z)*Math.cos(out.cap);
    return out;
  }
  function projeter(c,x,z,y,out,rayon=16) {
    return chercher(c,x,z,y,out || {},rayon);
  }
  const emprises=new WeakMap();
  function emprise(c) {
    if(!c.rallye?.chemins.length) return null;
    let touche=emprises.get(c.rallye);
    if(!touche) {
      touche=(x,z,r=0)=>!!chercher(c,x,z,undefined,null,r);
      emprises.set(c.rallye,touche);
    }
    return touche;
  }
  function a(c, s) {
    const r = c.rallye;
    if (!r) return null;
    const i = Math.min(c.n-1,Math.max(0,Math.round(s/c.pas))), p = r.chemins[r.indices[i]-1];
    return p && s >= p.debut && s <= p.fin ? p : null;
  }
  function surTerre(c, s, d, marge = 0) {
    const p = a(c,s);
    if (!p) return false;
    const q=B.circuit.point(c,s,d);
    return !!projeter(c,q[0],q[2],q[1],{},marge) && Math.abs(d)>=B.circuit.largeurA(c,s,d<0?-1:1);
  }
  function etatSol(chaussee) { return chaussee.neige > .15 ? 'neige' : chaussee.eau > .22 ? 'boue' : 'terre'; }
  function adherence(avant, chaussee) {
    const sec = avant ? .73 : .43, humide = avant ? .47 : .20, neige = avant ? .39 : .16;
    const mouille = sec + (humide-sec)*Math.min(1, chaussee.eau*1.6);
    return mouille + (neige-mouille)*chaussee.neige;
  }
  B.rallye = { installer, suivreTerrain, point, projeter, axe, emprise, a, surTerre, etatSol, adherence };
})(globalThis.BITUME = globalThis.BITUME || {});
