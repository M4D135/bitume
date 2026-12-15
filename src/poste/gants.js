/* BITUME — gants de conduite originaux en cuir usé, sans marque.
 * Mètres, x avant / y haut / z droite. Pose fermée pour le poste FerroView.
 * La peau est modelée ici : aucun maillage importé, aucune dépendance au navigateur.
 * Couleurs linéaires ; 28.125 cuir et 29.125 tissu. Les plis et coutures sont géométriques.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const PI = Math.PI, TAU = 2 * PI;
  const add = (a,b) => a.map((v,k) => v+b[k]);
  const sub = (a,b) => a.map((v,k) => v-b[k]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,k) => s+v*b[k],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const gauss = (x,m,s) => Math.exp(-.5*((x-m)/s)**2);
  const power = (x,e) => Math.sign(x)*Math.abs(x)**e;
  const fondu = (x,a,b) => {const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  // Un pli comporte une lèvre arrondie et un sillon : le volume déplace la peau,
  // puis le maillage recalcule ses normales. Les amplitudes sont en mètres.
  const plisser = (d,largeur,hauteur) => hauteur*(gauss(d,-largeur*.65,largeur)-.62*gauss(d,largeur*.70,largeur*.55));
  const O = [.308,.513,0], N = unit([-.9605,.2783,0]), H = [N[1],-N[0],0];
  const R = .126, r = .0149;
  const palette = {
    cuir: {mat:28.125,couleur:[.34,.305,.26]},
    noir: {mat:28.125,couleur:[.014,.012,.010]},
    rouge: {mat:28.125,couleur:[.245,.029,.017]},
    fil: {mat:28.125,couleur:[.37,.335,.29]},
    creux: {mat:28.125,couleur:[.16,.145,.12]},
    manche: {mat:29.125,couleur:[.108,.085,.064]}
  };

  // Hermite à pentes limitées : les profils ne gonflent pas entre les sections.
  function courbe(liste,t) {
    t=clamp(t,0,1); const x=t*(liste.length-1), i=Math.min(liste.length-2,Math.floor(x)), u=x-i;
    return liste[i].map((v,k) => {
      const p=liste[Math.max(0,i-1)][k], q=liste[i+1][k], z=liste[Math.min(liste.length-1,i+2)][k];
      const d=q-v, m0=(v-p)*d<=0?0:2*(v-p)*d/(v-p+d), m1=d*(z-q)<=0?0:2*d*(z-q)/(d+z-q);
      return (2*u*u*u-3*u*u+1)*v+(u*u*u-2*u*u+u)*m0+(-2*u*u*u+3*u*u)*q+(u*u*u-u*u)*m1;
    });
  }
  // Marge de peau de 0,65 mm, suffisante aussi entre les sommets du maillage.
  function degager(p) {
    const q=sub(p,O), a=dot(q,N), v=sub(q,mul(N,a)), l=Math.hypot(...v), b=l-R;
    const d=Math.hypot(a,b), seuil=r+.00065;
    if(d>=seuil) return p;
    const f=seuil/(d||1e-12), vr=l>1e-10?mul(v,(R+b*f)/l):mul(H,R);
    return add(O,add(mul(N,a*f),vr));
  }
  function repere(tangente,normal) {
    const T=unit(tangente), D=unit(sub(normal,mul(T,dot(normal,T))));
    return {T,D,L:unit(cross(T,D))};
  }

  // Réglage des volumes dans la caméra de réception (1672 × 941).
  // Les deux prises sont différentes sur la référence : ce champ déplace les
  // vrais sommets en 3D, puis règle les contacts en profondeur sans surface écran.
  // Dix contraintes de silhouette par main, gaussiennes de portée 48 pixels.
  const pose = {
    "main-g": {
      centres: [
        [639.999998204,788.318691387],
        [616.726014197,800.005232173],
        [599.702652601,839.998896865],
        [590.512202832,880.000033408],
        [571.249680022,920.001477654],
        [660.395007938,920.000005893],
        [677.117360491,880.000183111],
        [696.453545678,850.000065054],
        [714.997333487,830.000001911],
        [694.961296401,806.52941994]
      ],
      poids: [
        [-40.385422076,-14.894187463],
        [65.318754838,16.889401456],
        [-38.359609228,-8.644826314],
        [-0.677527083,4.955535531],
        [4.815031455,-1.89358165],
        [-6.783182241,-0.264170903],
        [41.884480846,0.526710362],
        [-51.554000543,0.332221584],
        [17.531703073,-1.878447872],
        [8.209770959,4.871345267]
      ],
      affine: [
        [1.829496879,-0.474680301],
        [13.9105013,-0.490845216],
        [4.600364115,0.335325305]
      ],
      origine: [646.211509185,851.48540074]
    },
    "main-d": {
      centres: [
        [1030.004628903,789.666004623],
        [1070.959825445,809.939712647],
        [1080.297738484,840.001956866],
        [1089.48771449,879.999867785],
        [1108.74906708,919.996944287],
        [1019.604990879,920.000003409],
        [1002.882311167,879.998463817],
        [983.545727554,849.999311303],
        [965.002665368,829.999993746],
        [979.000997121,805.45458707]
      ],
      poids: [
        [74.910133163,36.229263992],
        [-150.312071326,-45.998229052],
        [135.471493552,36.145791314],
        [-35.9069748,-17.846939461],
        [8.207233325,6.702964558],
        [-1.122242488,0.685190131],
        [-21.039497627,1.042548933],
        [2.585259538,-8.894995733],
        [20.170086958,13.535338635],
        [-32.963420295,-21.600933317]
      ],
      affine: [
        [-9.811996591,2.122055506],
        [-1.694440768,-1.3526046],
        [-3.90425626,-2.373717172]
      ],
      origine: [1032.953566649,852.505684555]
    }
  };
  const CP=Math.cos(.02245), SP=Math.sin(.02245), OEIL=[-.61,.779,0];
  function ajuster(point,cote,nom) {
    // Ces phalanges sont entièrement derrière le boudin : leur prise torique
    // est déjà exacte et ne doit pas suivre l'élargissement visible du dos.
    if(/-(majeur|annulaire|auriculaire)-/.test(nom)) return point;
    const X=point[0]+.61,Y=point[1]-.779,d=X*CP+Y*SP;
    const x=840+1314*point[2]/d,y=470.5-1314*(-X*SP+Y*CP)/d;
    const f=pose[cote], dx=(x-f.origine[0])/100,dy=(y-f.origine[1])/100;
    let a=f.affine[0][0]+f.affine[1][0]*dx+f.affine[2][0]*dy;
    let b=f.affine[0][1]+f.affine[1][1]*dx+f.affine[2][1]*dy;
    for(let i=0;i<f.centres.length;i++) {
      const q=f.centres[i],w=Math.exp(-((x-q[0])**2+(y-q[1])**2)/(2*48*48));
      a+=w*f.poids[i][0];b+=w*f.poids[i][1];
    }
    const u=(470.5-y-b)/1314,z=(x+a-840)/1314;
    const rayon=[CP-u*SP,SP+u*CP,z];
    const sx=cote==='main-g'?x+a:1680-x-a,sy=y+b;
    // Compression du cuir au poignet et éventail du creux du pouce. Déplacer
    // la profondeur produit des lèvres et sillons réels, sans changer l'albédo.
    // Le dos recouvre la première phalange du majeur, y compris dans
    // le creux plus marqué de la prise droite. Le fil suit la même peau.
    let relief=.0052*gauss(sx,645,17)*gauss(sy,820,11);
    for(const [niveau,h] of [[875,.0026],[887,.0036],[897,.0030],[907,.0012],[925,.0022]])
      relief+=plisser(sy-niveau-.005*(sx-620)**2,2.85,h)*gauss(sx,624,40);
    relief+=plisser(sx-645-.24*(sy-842),2.4,.0026)*gauss(sy,858,20);
    // Le cuir se tend entre la base du pouce et la double couture.
    for(const niveau of [832,843,855])
      relief+=plisser(sy-niveau+.28*(sx-652),2.3,.0018)*gauss(sx,651,18);
    // L'index ferme la prise par l'arrière ; son dos extérieur reste visible
    // au-dessus du boudin, mais sa pulpe ne flotte plus devant la jante.
    const index=nom.includes('-index-');
    let p=add(OEIL,mul(rayon,d-relief+(index?(cote==='main-g'?.0245:.031):0)));
    // Corriger le seul axe de profondeur garde la silhouette calibrée : les
    // phalanges fermées passent derrière la jante, le pouce reste devant.
    function garde(q) {
      const v=sub(q,O),ax=dot(v,N);
      return Math.hypot(ax,Math.hypot(...sub(v,mul(N,ax)))-R)-(r+.0018);
    }
    if(garde(p)<0) {
      const signe=index?1:dot(sub(point,O),N)>=0?-1:1;
      let bas=0,haut=.001;
      while(haut<.08&&garde(add(p,mul(rayon,signe*haut)))<0) haut*=2;
      for(let i=0;i<24;i++) {
        const milieu=(bas+haut)*.5;
        if(garde(add(p,mul(rayon,signe*milieu)))<0) bas=milieu;else haut=milieu;
      }
      p=add(p,mul(rayon,signe*haut));
    }
    return p;
  }
  function poser(pieces) {
    const sommets=new Map(),faces=[];
    for(const piece of pieces) for(const t of piece.tri) {
      const v=t.slice(0,3).map(p=> {
        const cle=piece.groupe+'/'+p.join(',');
        if(!sommets.has(cle)) sommets.set(cle,{p:ajuster(p,piece.groupe,piece.nom),n:[0,0,0],voisins:[]});
        return sommets.get(cle);
      });
      const n=cross(sub(v[1].p,v[0].p),sub(v[2].p,v[0].p)),nf=unit(n);
      for(const q of v) {q.n=add(q.n,n);q.voisins.push(nf);}
      faces.push({t,v,nf});
    }
    for(const q of sommets.values()) {
      q.n=unit(q.n);
      for(let passe=0;passe<24;passe++) for(const n of q.voisins) {
        const d=dot(q.n,n);if(d<.015) q.n=unit(add(q.n,mul(n,.02-d)));
      }
    }
    for(const {t,v,nf} of faces) for(let i=0;i<3;i++) {
      t[i]=v[i].p;
      // Aux plis repliés à angle vif, séparer la normale plutôt que la retourner.
      t[i+3]=dot(v[i].n,nf)>.001?v[i].n:nf;
    }
    return pieces;
  }

  function creer(options = {}) {
    // La pose est fixe ; options est réservé au contrat commun des pièces du poste.
    void options;
    const morceaux=[];
    function piece(nom,tri,matiere) {
      if(!tri.length) return;
      const existant=morceaux.find(p=>p.nom===nom);
      if(existant) existant.tri.push(...tri);
      else morceaux.push({nom,tri,mat:palette[matiere].mat,couleur:palette[matiere].couleur.slice(),groupe:'main-g'});
    }
    // Normales calculées AVANT la séparation des matières : pas de facette à la couture.
    function mailler(nom,rows,choix,fermer=true) {
      const n=rows[0].p.length, vertices=rows.flatMap(row=>row.p.map(degager)), faces=[];
      let orientation=0;
      function face(a,b,c,interieur,mat) {
        let f=[a,b,c], g=cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a]));
        orientation+=dot(g,sub(mul(add(add(vertices[a],vertices[b]),vertices[c]),1/3),interieur));
        g=cross(sub(vertices[f[1]],vertices[f[0]]),sub(vertices[f[2]],vertices[f[0]]));
        if(Math.hypot(...g)>1e-13) faces.push({f,g,mat});
      }
      for(let i=0;i<rows.length-1;i++) for(let j=0;j<n;j++) {
        const k=(j+1)%n, a=i*n+j,b=i*n+k,c=(i+1)*n+k,d=(i+1)*n+j;
        const inside=mul(add(rows[i].c,rows[i+1].c),.5), mat=choix(i,j);
        face(a,b,c,inside,mat);face(a,c,d,inside,mat);
      }
      if(fermer) for(const [i,voisin] of [[0,1],[rows.length-1,rows.length-2]]) {
        const pole=vertices.length; vertices.push(degager(rows[i].pole||rows[i].c));
        for(let j=0;j<n;j++) face(pole,i*n+(i===0?(j+1)%n:j),i*n+(i===0?j:(j+1)%n),rows[voisin].c,choix(i===0?0:i-1,j));
      }
      // Garder le même enroulement dans les creux : les orienter séparément
      // retournerait une face de pli vers l'intérieur et casserait le lissage.
      if(orientation<0) for(const face of faces) {face.f=[face.f[0],face.f[2],face.f[1]];face.g=mul(face.g,-1);}
      const soudure=new Map(), id=vertices.map((p,i)=> {
        const k=p.map(v=>v.toFixed(10)).join(',');
        if(!soudure.has(k)) soudure.set(k,i);
        return soudure.get(k);
      });
      for(const face of faces) face.f=face.f.map(i=>id[i]);
      const normals=vertices.map(()=>[0,0,0]), voisins=vertices.map(()=>[]);
      for(const {f,g} of faces) for(const v of f) {normals[v]=add(normals[v],g);voisins[v].push(unit(g));}
      for(let i=0;i<normals.length;i++) {
        let n=unit(normals[i]);
        // Une seule normale par sommet, partagée aussi aux limites de panneau.
        // La correction appartient au sommet, jamais à une face isolée.
        for(let passe=0;passe<12;passe++) for(const nf of voisins[i]) {
          const d=dot(n,nf);if(d<.015) n=unit(add(n,mul(nf,.02-d)));
        }
        normals[i]=n;
      }
      const lots=new Map();
      function ranger(mat,polygone) {
        if(!lots.has(mat)) lots.set(mat,[]);
        for(let i=1;i<polygone.length-1;i++) {
          const s=[polygone[0],polygone[i],polygone[i+1]];
          if(Math.hypot(...cross(sub(s[1].p,s[0].p),sub(s[2].p,s[0].p)))>1e-13)
            lots.get(mat).push([...s.map(v=>v.p),...s.map(v=>v.n)]);
        }
      }
      for(const {f,mat} of faces) {
        // Une seule teinte de cuir : usure et plis changent le volume seulement.
        ranger(mat,f.map(i=>({p:vertices[i],n:normals[i]})));
      }
      for(const [mat,tri] of lots) piece(nom+'-'+mat,tri,mat);
    }
    function tube(nom,points,rayon,mat,cotes=6) {
      let precedent=null;
      const rows=points.map((c,i)=> {
        const T=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
        const D=precedent?unit(sub(precedent,mul(T,dot(precedent,T)))):repere(T,N).D,L=unit(cross(T,D));
        precedent=D;
        return {c,p:Array.from({length:cotes},(_,j)=>add(c,add(mul(D,rayon*Math.cos(j*TAU/cotes)),mul(L,rayon*Math.sin(j*TAU/cotes)))))};
      });
      mailler(nom,rows,()=>mat);
    }
    // Points indépendants de 1,4–1,8 mm, légèrement bombés au-dessus du cuir.
    function piquer(nom,evaluer,nombre) {
      for(let i=0;i<nombre;i++) {
        const t=(i+.5)/nombre;
        const vitesse=Math.hypot(...sub(evaluer(t+.002),evaluer(t-.002)))/.004;
        const dt=Math.min(.28/nombre,.00080/(vitesse||1));
        tube(nom,[evaluer(t-dt),evaluer(t+dt)],.00033,'fil',3);
      }
    }

    // Sections dorsales : carpe étroit, arche métacarpienne basse et décroissance vers les jointures.
    // Centres de surface, largeur et épaisseur en mètres, relevés dans le cadrage demandé.
    const dos=[
      [.180,.49054,-.14580,.0295,.0168],
      [.205,.50766,-.14490,.0285,.0168],
      [.230,.52264,-.14427,.0275,.0160],
      [.267,.54098,-.13595,.0280,.0122],
      [.293,.55904,-.14076,.0230,.0105],
      [.300,.5700,-.1370,.0170,.0095]
    ];
    // L'ourlet et la tension de la peau suivent la même courbe.
    const bordure=t=>2.35-.8*t-.25*gauss(t,.62,.15)+.15*gauss(t,.4,.10);
    function surface(t,a,surepaisseur=0,detail=true) {
      const q=courbe(dos,t), tangent=sub(courbe(dos,Math.min(1,t+.002)).slice(0,3),courbe(dos,Math.max(0,t-.002)).slice(0,3));
      const T=unit(tangent), W=unit(sub([0,0,-1],mul(T,dot([0,0,-1],T)))), D=unit(cross(T,W));
      const ca=Math.cos(a),sa=Math.sin(a), front=Math.max(0,sa);
      const pli=(.00065*Math.cos(t*43+2.7*ca)*gauss(t,.37,.17)+.00035*Math.cos(t*39-4*ca)*gauss(t,.66,.13))*front*front;
      const tendon=.00115*(gauss(ca,-.27,.13)+gauss(ca,.32,.13))*Math.sin(t*PI)*front
        +.0033*gauss(ca,-.55,.25)*gauss(t,.66,.20)*front;
      const horsBande=t<.325?1-fondu(t,.285,.325):fondu(t,.425,.447);
      const horsPatch=1-fondu(t,.51,.55)*(1-fondu(a,1.10,1.32));
      let relief=0;
      if(detail) {
        // Trois plis obliques comprimés au poignet, puis éventail vers le pouce.
        for(const [centre,hauteur] of [[.465,.0028],[.520,.0025],[.580,.0019]])
          relief+=plisser(t-centre-.055*ca,.017,hauteur);
        for(const centre of [.68,.79])
          relief+=plisser(t-centre+.13*(a-1.85),.022,.00125)*gauss(a,2.13,.46);
        relief+=plisser(t-.22+.045*ca,.024,.00105);
        relief+=plisser(t-.105-.053*ca,.028,.00145)*(1-.70*ca*ca);
        // La couture pince le dos en deux lèvres. Les plis s'amenuisent
        // au bord du renfort latéral, puis reprennent sous la bande rouge.
        const ecart=a-bordure(t);
        const surpiqure=.0012*gauss(ecart,0,.115)-.00078*gauss(Math.abs(ecart),.20,.10);
        const pince=plisser(t-.325+.043*ca,.026,.0026)
          +plisser(t-.44+.036*ca,.022,.0017)
          +plisser(t-.65-.11*ca,.025,.0025)*gauss(a,1.42,.52)
          +plisser(t-.805+.13*ca,.038,.0022)*gauss(a,1.52,.5);
        relief=(clamp(relief,-.0015,.0028)*horsBande+pince+surpiqure)*front*front*horsPatch;
      }
      // L'extrémité du dos se recourbe derrière la tête de l'index.
      // L'épaisseur décroît dans le virage pour éviter un méplat coupé net.
      const coude=clamp((t-.91)/.09,0,1)**2, section=1-.70*coude;
      const c=add(sub(q.slice(0,3),mul(D,q[4])),mul([.007,.003,-.002],coude));
      const p=add(c,mul(add(mul(W,q[3]*power(ca,.90)),mul(D,(q[4]+surepaisseur)*power(sa,.84)+pli+tendon+relief)),section));
      return {p:degager(p),c,D,W};
    }
    // Réserver les sections aux vrais plis (pas à la manche hors cadre).
    // Les quatre anneaux de la bande restent ceux de la pose reçue.
    const ts=[...Array.from({length:15},(_,i)=>.35*i/14),.375,.4,.425,
      ...Array.from({length:25},(_,i)=>.425+.195*(i+1)/25),
      ...Array.from({length:16},(_,i)=>.62+.38*(i+1)/16)],cotes=32,rows=[];
    for(const t of ts) {
      const s=surface(t,PI/2);
      rows.push({c:s.c,p:Array.from({length:cotes},(_,j)=>surface(t,j*TAU/cotes).p)});
    }
    mailler('dos',rows,(i,j)=> {
      const t=(ts[i]+ts[i+1])*.5,a=(j+.5)*TAU/cotes;
      if(t>=.35&&t<=.425) return 'rouge';
      if(Math.sin(a)<-.12) return 'noir';
      return 'cuir';
    });

    // Les quatre doigts ont chacun trois segments articulés autour du tore, et une pulpe aplatie.
    // L'arc de prise est centré à 15°, index vers le haut et petit doigt sous l'horizontale.
    const doigts=[['index',22.0,.0086],['majeur',15.0,.0090],['annulaire',5.0,.0085],['auriculaire',-4.5,.0074]];
    for(const [nom,angle,largeur] of doigts) {
      const phi=angle*PI/180, V=add(mul(H,Math.sin(phi)),[0,0,-Math.cos(phi)]), L=add(mul(H,Math.cos(phi)),[0,0,Math.sin(phi)]);
      const rowsDoigt=[], steps=22,sides=14;
      function surfaceDoigt(t,a) {
        // La pulpe finit au dos de la jante, pas en crochet dans son ouverture.
        const theta=.43+3.00*t;
        const D=add(mul(N,Math.cos(theta)),mul(V,Math.sin(theta)));
        const axial=R, effile=1-.18*t, bulge=1+.085*gauss(t,.31,.06)+.075*gauss(t,.67,.06);
        const radius=largeur*effile, cap=t>.90?Math.sqrt(Math.max(.04,1-((t-.90)/.11)**2)):1;
        const c=add(O,add(mul(V,axial),mul(D,r+radius*.80+.0015+(nom==='index'?.0017:0))));
        const ca=Math.cos(a),sa=Math.sin(a),visible=Math.max(0,ca);
        const pli=(plisser(t-.30-.018*sa,.030,.00115)+plisser(t-.65+.012*sa,.027,.00105)
          +plisser(t-.84,.026,.00065))*visible;
        // Fourchettes plus étroites après la jointure : un espace réel entre
        // les quatre doigts, sans déplacer leurs axes de prise sur la jante.
        const separation=1-.16*fondu(t,.14,.27);
        const point=add(c,add(mul(D,(radius*(ca<0?.77:.96)*bulge+pli)*ca*cap),mul(L,radius*sa*cap*separation)));
        const fin=add(c,mul(add(mul(N,-Math.sin(theta)),mul(V,Math.cos(theta))),radius*.30));
        return {p:degager(point),c,D,L,fin};
      }
      for(let i=0;i<=steps;i++) {
        const t=i/steps,s=surfaceDoigt(t,0);
        rowsDoigt.push({c:s.c,p:Array.from({length:sides},(_,j)=>surfaceDoigt(t,j*TAU/sides).p),pole:i===steps?s.fin:undefined});
      }
      mailler(nom,rowsDoigt,(i,j)=> {
        const ca=Math.cos((j+.5)*TAU/sides);
        return i/steps>.63||ca<.05?'noir':ca<.43?'creux':'cuir';
      });
      for(const [rang,decalage] of [['a',-.075],['b',.075]]) {
        const chemin=t=> {
          const s=surfaceDoigt(.04+.88*t,.98+decalage);
          return add(s.p,mul(unit(sub(s.p,s.c)),.0004));
        };
        tube(nom+'-couture-'+rang,Array.from({length:12},(_,i)=>chemin(i/11)),.00022,'creux',4);
        piquer(nom+'-points-'+rang,chemin,8);
      }
    }

    // Pouce opposé : large base thénar, articulation IP amincie, bout posé sur la branche.
    const pouce=[
      [.253,.53086,-.12440,.0146],
      [.268,.54525,-.11665,.0150],
      [.281,.55450,-.10530,.0126],
      [.292,.56056,-.09475,.0100],
      [.297,.55943,-.08374,.00025]
    ];
    const thumb=[],nPouce=36,sPouce=20;
    function pointPouce(t,a) {
      const q=courbe(pouce,t), prev=courbe(pouce,Math.max(0,t-.002)), next=courbe(pouce,Math.min(1,t+.002));
      const {D,L}=repere(sub(next.slice(0,3),prev.slice(0,3)),N);
      const rad=t>.75?.0100*Math.sqrt(Math.max(.000025,1-((t-.75)/.25)**2)):q[3];
      const ca=Math.cos(a),sa=Math.sin(a),aplati=1-.38*fondu(t,.38,.76);
      const articulation=1+.09*gauss(t,.52,.06)-.045*gauss(t,.63,.035);
      const h=rad*.52*aplati,c=sub(q.slice(0,3),mul(D,h));
      const angle=Math.atan2(sa,ca);
      const pli=(plisser(t-.23+.19*sa,.032,.0022)*gauss(angle,.38,.48)
        +plisser(t-.39+.14*sa,.024,.00155)*gauss(angle,.55,.42)
        +plisser(t-.61-.05*sa,.022,.00145)*gauss(angle,-.18,.65))
        *Math.max(0,ca)*fondu(t,0,.06)*(1-fondu(t,.83,.97));
      // Superellipse dorsale : la phalange distale repose à plat sur la branche.
      const p=add(c,add(mul(D,h*power(ca,.78)+pli),mul(L,rad*articulation*power(sa,.91))));
      return {p:degager(p),c,D,L,pole:t===1?q.slice(0,3):undefined};
    }
    function sectionPouce(t) {
      const s=pointPouce(t,0);
      return {c:s.c,pole:s.pole,D:s.D,p:Array.from({length:sPouce},(_,j)=>pointPouce(t,j*TAU/sPouce).p)};
    }
    for(let i=0;i<=nPouce;i++) thumb.push(sectionPouce(i/nPouce));
    mailler('pouce',thumb,(i,j)=>Math.cos((j+.5)*TAU/sPouce)<-.22?'noir':'cuir');
    for(const [rang,decalage] of [['a',-.065],['b',.065]]) {
      const chemin=t=> {
        const s=pointPouce(.05+.88*t,1.10+decalage);
        return add(s.p,mul(unit(sub(s.p,s.c)),.00045));
      };
      tube('couture-pouce-'+rang,Array.from({length:24},(_,i)=>chemin(i/23)),.00026,'creux',4);
      piquer('points-pouce-'+rang,chemin,13);
    }

    // La pulpe reste une pièce de cuir unie. Un ourlet transversal discret
    // accompagne le bout, sans pastille ovale imitant un ongle sur le gant.
    for(const rang of [-1,1]) {
      const chemin=u=> {
        const s=pointPouce(.86+rang*.012,-1.15+2.3*u);
        return add(s.p,mul(s.D,.00030));
      };
      tube('couture-bout-pouce-'+(rang<0?'a':'b'),Array.from({length:13},(_,i)=>chemin(i/12)),.00016,'fil',3);
    }

    // Panneau noir bordé de rouge, sur le bord externe du dos ; aucune inscription.
    const patch=[],nl=17,nw=6;
    for(let i=0;i<=nl;i++) {
      const t=.59+.335*i/nl, middle=.71-.16*Math.sin(i/nl*PI), breadth=.31*Math.sin(.32+.68*i/nl*PI);
      const points=[];
      for(let j=0;j<=nw;j++) {
        const a=middle+(j/nw-.5)*2*breadth,s=surface(t,a,0,false);
        const n=unit(add(mul(s.W,Math.cos(a)),mul(s.D,Math.sin(a))));
        points.push(degager(add(s.p,mul(n,.00075))));
      }
      patch.push(points);
    }
    const patchLots={rouge:[],noir:[]}, pn=patch.map(row=>row.map(()=>[0,0,0])), pf=[];
    for(let i=0;i<nl;i++) for(let j=0;j<nw;j++) {
      const mat=i===0||i===nl-1||j===0||j===nw-1?'rouge':'noir';
      for(let ids of [[[i,j],[i+1,j],[i+1,j+1]],[[i,j],[i+1,j+1],[i,j+1]]]) {
        let p=ids.map(([x,y])=>patch[x][y]),n=cross(sub(p[1],p[0]),sub(p[2],p[0]));
        if(dot(n,surface(.59+.335*(i+.5)/nl,.6,0,false).W)<0) {
          ids=[ids[0],ids[2],ids[1]];n=mul(n,-1);
        }
        pf.push({ids,mat});
        for(const [x,y] of ids) pn[x][y]=add(pn[x][y],n);
      }
    }
    for(const {ids,mat} of pf) patchLots[mat].push([...ids.map(([x,y])=>patch[x][y]),...ids.map(([x,y])=>unit(pn[x][y]))]);
    for(const mat of ['rouge','noir']) piece('empiecement-'+mat,patchLots[mat],mat);

    // La manchette prolonge exactement le dernier anneau du dos. Le cuir se
    // retourne autour de la toile au lieu de laisser un jour entre deux tubes.
    const manche=[rows[0]], s0=surface(0,PI/2), ax=unit(sub(dos[0].slice(0,3),dos[1].slice(0,3)));
    // Distance au gant, demi-largeur et épaisseur. Le revers ménage un logement
    // pour le bout de l'avant-bras, même lorsque celui-ci arrive de biais.
    for(const [x,w,h] of [[.002,.0298,.0174],[.006,.0302,.0182],[.011,.0308,.0200],
      [.015,.0309,.0218],[.019,.0310,.0236],[.022,.0311,.0246],[.024,.0321,.0263],
      [.026,.0320,.0265],[.0275,.0312,.0258],[.0277,.0298,.0243],[.025,.0280,.0234]]) {
      const c=add(s0.c,mul(ax,x)),points=[];
      for(let j=0;j<cotes;j++) {
        const a=j*TAU/cotes, t=x/.0277;
        const plis=(.00065*Math.sin(5*a+3*t)+.00045*Math.cos(8*a-t))*Math.sin(PI*t);
        points.push(add(c,add(mul(s0.W,(w+plis)*power(Math.cos(a),.90)),mul(s0.D,(h+plis)*power(Math.sin(a),.84)))));
      }
      manche.push({c,p:points});
    }
    mailler('manche',manche,i=>i===9?'creux':i<9?'cuir':'manche');

    // Couture longitudinale côté pouce, double piqûre et deux ourlets de manchette.
    for(const decalage of [-.029,.029]) {
      const rang=decalage<0?'a':'b',chemin=u=> {
        const t=.96*u,a=bordure(t)+decalage;
        return surface(t,a,.00085).p;
      };
      // La piqûre prolonge celle du dos jusqu'à la lèvre, sur le cuir réel.
      const indice=(2.35+decalage)*cotes/TAU, i=Math.floor(indice);
      const revers=manche.slice(1,8).reverse().map(({p})=>add(add(p[i],mul(sub(p[i+1],p[i]),indice-i)),mul(s0.D,.00066)));
      tube('couture-dos-'+rang,[...revers,...Array.from({length:29},(_,i)=>chemin(i/28))],.00032,'creux',4);
      piquer('points-dos-'+rang,chemin,28);
    }
    for(const t of [.350,.425]) {
      const path=[];
      for(let i=0;i<=24;i++) path.push(surface(t,.10+(PI-.20)*i/24,.00045).p);
      tube('ourlet-'+Math.round(t*1000),path,.00035,'creux',4);
    }
    // Base anatomique commune, puis réglage indépendant des deux prises.
    // Le miroir inverse l'ordre des sommets avant le calcul des normales finales.
    const pieces=[];
    for(const m of morceaux) {
      pieces.push({...m,nom:'gant-g-'+m.nom});
      const miroir=v=>[v[0],v[1],-v[2]];
      pieces.push({nom:'gant-d-'+m.nom,tri:m.tri.map(t=>[miroir(t[0]),miroir(t[2]),miroir(t[1]),miroir(t[3]),miroir(t[5]),miroir(t[4])]),mat:m.mat,couleur:m.couleur.slice(),groupe:'main-d'});
    }
    // Le centre du revers passe par la même déformation que le cuir, y compris
    // le réglage indépendant de chaque prise. C'est l'ancrage physique du bras.
    for(const m of pieces) if(m.nom.endsWith('-manche-manche')) {
      const c=manche.at(-1).c;
      m.poignet=ajuster([c[0],c[1],m.groupe==='main-g'?c[2]:-c[2]],m.groupe,m.nom);
    }
    return poser(pieces);
  }
  B.poste.gants = {creer};
})(globalThis.BITUME=globalThis.BITUME||{});
