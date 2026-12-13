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
  const O = [.308,.513,0], N = unit([-.9605,.2783,0]), H = [N[1],-N[0],0];
  const R = .126, r = .0149;
  const palette = {
    cuir: {mat:28.125,couleur:[.365,.279,.198]},
    patine: {mat:28.125,couleur:[.338,.255,.178]},
    usure: {mat:28.125,couleur:[.384,.296,.214]},
    noir: {mat:28.125,couleur:[.014,.012,.010]},
    rouge: {mat:28.125,couleur:[.245,.029,.017]},
    fil: {mat:28.125,couleur:[.455,.350,.252]},
    creux: {mat:28.125,couleur:[.215,.155,.104]},
    manche: {mat:29.125,couleur:[.305,.253,.189]}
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

  function creer(options = {}) {
    // La pose est fixe ; options est réservé au contrat commun des pièces du poste.
    void options;
    const morceaux=[];
    function piece(nom,tri,matiere) {
      if(tri.length) morceaux.push({nom,tri,mat:palette[matiere].mat,couleur:palette[matiere].couleur.slice(),groupe:'main-g'});
    }
    // Normales calculées AVANT la séparation des matières : pas de facette à la couture.
    function mailler(nom,rows,choix,fermer=true) {
      const n=rows[0].p.length, vertices=rows.flatMap(row=>row.p.map(degager)), faces=[];
      function face(a,b,c,interieur,mat) {
        let f=[a,b,c], g=cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a]));
        if(dot(g,sub(mul(add(add(vertices[a],vertices[b]),vertices[c]),1/3),interieur))<0) f=[a,c,b];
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
        for(let j=0;j<n;j++) face(pole,i*n+j,i*n+(j+1)%n,rows[voisin].c,choix(i===0?0:i-1,j));
      }
      const normals=vertices.map(()=>[0,0,0]);
      for(const {f,g} of faces) for(const v of f) normals[v]=add(normals[v],g);
      for(let i=0;i<normals.length;i++) normals[i]=unit(normals[i]);
      const lots=new Map();
      for(const {f,g,mat} of faces) {
        const nf=unit(g), ns=f.map(i=>dot(normals[i],nf)>.01?normals[i]:unit(add(normals[i],mul(nf,.05-dot(normals[i],nf)))));
        if(!lots.has(mat)) lots.set(mat,[]);
        lots.get(mat).push([...f.map(i=>vertices[i]),...ns]);
      }
      for(const [mat,tri] of lots) piece(nom+'-'+mat,tri,mat);
    }
    function tube(nom,points,rayon,mat,cotes=6) {
      const rows=points.map((c,i)=> {
        const {D,L}=repere(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]),N);
        return {c,p:Array.from({length:cotes},(_,j)=>add(c,add(mul(D,rayon*Math.cos(j*TAU/cotes)),mul(L,rayon*Math.sin(j*TAU/cotes)))))};
      });
      mailler(nom,rows,()=>mat);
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
    function surface(t,a,surepaisseur=0) {
      const q=courbe(dos,t), tangent=sub(courbe(dos,Math.min(1,t+.002)).slice(0,3),courbe(dos,Math.max(0,t-.002)).slice(0,3));
      const T=unit(tangent), W=unit(sub([0,0,-1],mul(T,dot([0,0,-1],T)))), D=unit(cross(T,W));
      const ca=Math.cos(a),sa=Math.sin(a), front=Math.max(0,sa);
      const pli=(.00125*Math.cos(t*43+2.7*ca)*gauss(t,.37,.17)+.00080*Math.cos(t*39-4*ca)*gauss(t,.66,.13))*front*front;
      const tendon=.00065*(gauss(ca,-.27,.13)+gauss(ca,.32,.13))*Math.sin(t*PI)*front
        +.0022*gauss(ca,-.55,.25)*gauss(t,.66,.20)*front;
      const c=sub(q.slice(0,3),mul(D,q[4]));
      const p=add(c,add(mul(W,q[3]*power(ca,.90)),mul(D,(q[4]+surepaisseur)*power(sa,.84)+pli+tendon)));
      return {p:degager(p),c,D,W};
    }
    const lignes=40,cotes=36,rows=[];
    for(let i=0;i<=lignes;i++) {
      const t=i/lignes,s=surface(t,PI/2);
      rows.push({c:s.c,p:Array.from({length:cotes},(_,j)=>surface(t,j*TAU/cotes).p)});
    }
    mailler('dos',rows,(i,j)=> {
      const t=(i+.5)/lignes,a=(j+.5)*TAU/cotes;
      if(t>=.34&&t<=.42) return 'rouge';
      if(Math.sin(a)<-.12) return 'noir';
      const trace=Math.sin(t*21+Math.sin(a*4))*Math.sin(a*9-t*8);
      return trace>.40?'patine':trace<-.66?'usure':'cuir';
    });

    // Les quatre doigts ont chacun trois segments articulés autour du tore, et une pulpe aplatie.
    // L'arc de prise est centré à 15°, index vers le haut et petit doigt sous l'horizontale.
    const doigts=[['index',22.0,.0086],['majeur',15.0,.0090],['annulaire',5.0,.0085],['auriculaire',-4.5,.0074]];
    for(const [nom,angle,largeur] of doigts) {
      const phi=angle*PI/180, V=add(mul(H,Math.sin(phi)),[0,0,-Math.cos(phi)]), L=add(mul(H,Math.cos(phi)),[0,0,Math.sin(phi)]);
      const rowsDoigt=[], steps=28,sides=16;
      for(let i=0;i<=steps;i++) {
        const t=i/steps, theta=.43+4.20*t;
        const D=add(mul(N,Math.cos(theta)),mul(V,Math.sin(theta)));
        const axial=R, effile=1-.18*t, bulge=1+.065*gauss(t,.31,.06)+.05*gauss(t,.67,.06);
        const radius=largeur*effile, cap=t>.90?Math.sqrt(Math.max(.04,1-((t-.90)/.11)**2)):1;
        const c=add(O,add(mul(V,axial),mul(D,r+radius*.80+.0015+(nom==='index'?.0017:0))));
        const points=[];
        for(let j=0;j<sides;j++) {
          const a=j*TAU/sides, ca=Math.cos(a),sa=Math.sin(a);
          const pli=.00025*(gauss(t,.31,.07)*Math.cos(t*155)+gauss(t,.67,.065)*Math.cos(t*164))*Math.max(0,ca);
          points.push(add(c,add(mul(D,(radius*(ca<0?.77:.96)*bulge+pli)*ca*cap),mul(L,radius*sa*cap))));
        }
        const fin=add(c,mul(add(mul(N,-Math.sin(theta)),mul(V,Math.cos(theta))),radius*.30));
        rowsDoigt.push({c,p:points,pole:i===steps?fin:undefined});
      }
      mailler(nom,rowsDoigt,(i,j)=>i/steps>.58||Math.cos((j+.5)*TAU/sides)<.05?'noir':'cuir');
      // Petite couture de fourchette, posée sur le côté visible du doigt.
      const ligne=[];
      for(let i=0;i<=19;i++) {
        const row=rowsDoigt[Math.round(i/19*steps)],p=row.p[3];
        ligne.push(add(p,mul(unit(sub(p,row.c)),.00025)));
      }
      tube(nom+'-couture',ligne,.00028,'fil',5);
    }

    // Pouce opposé : large base thénar, articulation IP amincie, bout posé sur la branche.
    const pouce=[
      [.253,.53086,-.12440,.0146],
      [.268,.54525,-.11665,.0150],
      [.281,.55450,-.10530,.0126],
      [.292,.56056,-.09475,.0100],
      [.297,.55943,-.08374,.00025]
    ];
    const thumb=[],nPouce=38,sPouce=20;
    function sectionPouce(t) {
      const q=courbe(pouce,t), prev=courbe(pouce,Math.max(0,t-.002)), next=courbe(pouce,Math.min(1,t+.002));
      const {D,L}=repere(sub(next.slice(0,3),prev.slice(0,3)),N);
      const rad=t>.75?.0100*Math.sqrt(Math.max(.000025,1-((t-.75)/.25)**2)):q[3];
      const c=sub(q.slice(0,3),mul(D,rad*.66)),p=[];
      for(let j=0;j<sPouce;j++) {
        const a=j*TAU/sPouce,ca=Math.cos(a),sa=Math.sin(a);
        const pli=.00035*gauss(t,.60,.12)*Math.cos(t*106+sa)*Math.max(0,ca);
        p.push(add(c,add(mul(D,(rad*.66+pli)*ca),mul(L,rad*sa))));
      }
      return {c,p,pole:t===1?q.slice(0,3):undefined,D};
    }
    for(let i=0;i<=nPouce;i++) thumb.push(sectionPouce(i/nPouce));
    mailler('pouce',thumb,(i,j)=>Math.cos((j+.5)*TAU/sPouce)<-.22?'noir':'cuir');
    const suturePouce=[];
    for(let i=0;i<=31;i++) {
      const s=sectionPouce(.05+.88*i/31),p=s.p[4];
      suturePouce.push(add(p,mul(unit(sub(p,s.c)),.0004)));
    }
    tube('couture-pouce',suturePouce,.00040,'fil');

    // Panneau noir bordé de rouge, sur le bord externe du dos ; aucune inscription.
    const patch=[],nl=17,nw=6;
    for(let i=0;i<=nl;i++) {
      const t=.57+.39*i/nl, middle=.78-.16*Math.sin(i/nl*PI), breadth=.34*Math.sin(.28+.44*i/nl*PI);
      const points=[];
      for(let j=0;j<=nw;j++) {
        const a=middle+(j/nw-.5)*2*breadth,s=surface(t,a);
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
        if(dot(n,surface(.57+.39*(i+.5)/nl,.6).W)<0) {
          ids=[ids[0],ids[2],ids[1]];n=mul(n,-1);
        }
        pf.push({ids,mat});
        for(const [x,y] of ids) pn[x][y]=add(pn[x][y],n);
      }
    }
    for(const {ids,mat} of pf) patchLots[mat].push([...ids.map(([x,y])=>patch[x][y]),...ids.map(([x,y])=>unit(pn[x][y]))]);
    for(const mat of ['rouge','noir']) piece('empiecement-'+mat,patchLots[mat],mat);

    // Couture longitudinale côté pouce, double piqûre et deux ourlets de manchette.
    for(const decalage of [-.018,.018]) {
      const path=[];
      for(let i=0;i<=35;i++) {
        const t=.07+.89*i/35,a=2.35-.8*t-.25*gauss(t,.62,.15)+.15*gauss(t,.4,.10)+decalage;
        path.push(surface(t,a,.00060).p);
      }
      tube('couture-dos-'+(decalage<0?'a':'b'),path,.00032,'fil');
    }
    for(const t of [.350,.425]) {
      const path=[];
      for(let i=0;i<=26;i++) path.push(surface(t,.10+(PI-.20)*i/26,.00045).p);
      tube('ourlet-'+Math.round(t*1000),path,.00035,'creux');
    }
    // Début de manche ignifugée, sans bras démesuré ni bord ouvert visible.
    const manche=[];
    const s0=surface(0,PI/2), ax=unit(sub(dos[0].slice(0,3),dos[1].slice(0,3)));
    for(let i=0;i<=9;i++) {
      const t=i/9,c=add(s0.c,mul(ax,.003+.055*t)),points=[];
      for(let j=0;j<24;j++) {
        const a=j*TAU/24,wrinkle=.00065*Math.cos(a*7+t*16)*Math.sin(t*PI);
        points.push(add(c,add(mul(s0.W,(.0298+.001*t+wrinkle)*Math.cos(a)),mul(s0.D,(.014+.003*t+wrinkle)*Math.sin(a)))));
      }
      manche.push({c,p:points});
    }
    mailler('manche',manche,()=> 'manche');

    // Miroir z : inversion de l'ordre des sommets indispensable au culling extérieur.
    const pieces=[];
    for(const m of morceaux) {
      pieces.push({...m,nom:'gant-g-'+m.nom});
      const miroir=v=>[v[0],v[1],-v[2]];
      pieces.push({nom:'gant-d-'+m.nom,tri:m.tri.map(t=>[miroir(t[0]),miroir(t[2]),miroir(t[1]),miroir(t[3]),miroir(t[5]),miroir(t[4])]),mat:m.mat,couleur:m.couleur.slice(),groupe:'main-d'});
    }
    return pieces;
  }
  B.poste.gants = {creer};
})(globalThis.BITUME=globalThis.BITUME||{});
