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
    cuir: {mat:28.125,couleur:[.34,.27,.19]},
    frotte: {mat:28.125,couleur:[.30,.23,.16]},
    patine: {mat:28.125,couleur:[.25,.185,.125]},
    usure: {mat:28.125,couleur:[.15,.105,.07]},
    noir: {mat:28.125,couleur:[.014,.012,.010]},
    rouge: {mat:28.125,couleur:[.245,.029,.017]},
    fil: {mat:28.125,couleur:[.39,.30,.21]},
    creux: {mat:28.125,couleur:[.095,.063,.039]},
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
      if(!tri.length) return;
      const existant=morceaux.find(p=>p.nom===nom);
      if(existant) existant.tri.push(...tri);
      else morceaux.push({nom,tri,mat:palette[matiere].mat,couleur:palette[matiere].couleur.slice(),groupe:'main-g'});
    }
    // Normales calculées AVANT la séparation des matières : pas de facette à la couture.
    function mailler(nom,rows,choix,fermer=true) {
      const n=rows[0].p.length, vertices=rows.flatMap(row=>row.p.map(degager)), faces=[];
      let orientation=0;
      const usures=rows.flatMap(row=>row.p.map((_,j)=>row.usure?row.usure[j]:0));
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
        usures.push(rows[i].usure?rows[i].usure.reduce((a,b)=>a+b,0)/n:0);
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
        // Une seule normale par sommet, partagée aussi aux limites de patine.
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
      function couper(poly,seuil,garderBas) {
        const out=[];
        for(let i=0;i<poly.length;i++) {
          const a=poly[i],b=poly[(i+1)%poly.length],ia=garderBas?a.w<=seuil:a.w>=seuil,ib=garderBas?b.w<=seuil:b.w>=seuil;
          if(ia) out.push(a);
          if(ia!==ib) {
            const t=(seuil-a.w)/(b.w-a.w);
            out.push({p:add(a.p,mul(sub(b.p,a.p),t)),n:unit(add(a.n,mul(sub(b.n,a.n),t))),w:seuil});
          }
        }
        return out;
      }
      for(const {f,mat} of faces) {
        let poly=f.map(i=>({p:vertices[i],n:normals[i],w:usures[i]}));
        if(mat!=='cuir') {ranger(mat,poly);continue;}
        // Contours interpolés dans les triangles : aucune case ni coloration
        // aléatoire par facette. Quatre peaux cohérentes avec les zones frottées.
        for(const [seuil,teinte] of [[.28,'cuir'],[.54,'frotte'],[.82,'patine']]) {
          ranger(teinte,couper(poly,seuil,true));poly=couper(poly,seuil,false);
          if(!poly.length) break;
        }
        if(poly.length) ranger('usure',poly);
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
        tube(nom,[evaluer(t-dt),evaluer(t+dt)],.00024,'fil',3);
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
    function surface(t,a,surepaisseur=0,detail=true) {
      const q=courbe(dos,t), tangent=sub(courbe(dos,Math.min(1,t+.002)).slice(0,3),courbe(dos,Math.max(0,t-.002)).slice(0,3));
      const T=unit(tangent), W=unit(sub([0,0,-1],mul(T,dot([0,0,-1],T)))), D=unit(cross(T,W));
      const ca=Math.cos(a),sa=Math.sin(a), front=Math.max(0,sa);
      const pli=(.00125*Math.cos(t*43+2.7*ca)*gauss(t,.37,.17)+.00080*Math.cos(t*39-4*ca)*gauss(t,.66,.13))*front*front;
      const tendon=.00065*(gauss(ca,-.27,.13)+gauss(ca,.32,.13))*Math.sin(t*PI)*front
        +.0022*gauss(ca,-.55,.25)*gauss(t,.66,.20)*front;
      const horsBande=t<.325?1-fondu(t,.285,.325):fondu(t,.425,.447);
      const horsPatch=1-fondu(t,.51,.55)*(1-fondu(a,1.10,1.32));
      let relief=0;
      if(detail) {
        // Trois plis obliques comprimés au poignet, puis éventail vers le pouce.
        for(const [centre,hauteur] of [[.465,.0020],[.515,.0019],[.570,.0015]])
          relief+=plisser(t-centre-.035*ca,.013,hauteur);
        for(const centre of [.68,.79])
          relief+=plisser(t-centre+.13*(a-1.85),.022,.00125)*gauss(a,2.13,.46);
        relief+=plisser(t-.22+.045*ca,.024,.00105);
        relief=clamp(relief,-.0012,.0020)*front*front*horsBande*horsPatch;
      }
      const c=sub(q.slice(0,3),mul(D,q[4]));
      const p=add(c,add(mul(W,q[3]*power(ca,.90)),mul(D,(q[4]+surepaisseur)*power(sa,.84)+pli+tendon+relief)));
      return {p:degager(p),c,D,W};
    }
    // Réserver les sections aux vrais plis (pas à la manche hors cadre).
    // Les quatre anneaux de la bande restent ceux de la pose reçue.
    const ts=[...Array.from({length:15},(_,i)=>.35*i/14),.375,.4,.425,
      ...Array.from({length:25},(_,i)=>.425+.195*(i+1)/25),
      ...Array.from({length:16},(_,i)=>.62+.38*(i+1)/16)],cotes=36,rows=[];
    function usureDos(t,a) {
      // Les zones débouchent sur un bord de panneau, sans auréoles emboîtées.
      const bord=.065*Math.sin(t*27+1.6*a)+.028*Math.sin(t*59-3*a);
      return .08+.62*fondu(a,1.10,2.70)+.20*(1-fondu(t,.42,.72))+bord;
    }
    for(const t of ts) {
      const s=surface(t,PI/2);
      rows.push({c:s.c,p:Array.from({length:cotes},(_,j)=>surface(t,j*TAU/cotes).p),usure:Array.from({length:cotes},(_,j)=>usureDos(t,j*TAU/cotes))});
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
      const rowsDoigt=[], steps=28,sides=16;
      function surfaceDoigt(t,a) {
        const theta=.43+4.20*t;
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
        rowsDoigt.push({c:s.c,p:Array.from({length:sides},(_,j)=>surfaceDoigt(t,j*TAU/sides).p),pole:i===steps?s.fin:undefined,
          usure:Array.from({length:sides},(_,j)=>.08+.68*fondu(t,.10,.65)+.18*Math.abs(Math.sin(j*TAU/sides))+.035*Math.sin(t*31+j))});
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
    const thumb=[],nPouce=40,sPouce=20;
    function pointPouce(t,a) {
      const q=courbe(pouce,t), prev=courbe(pouce,Math.max(0,t-.002)), next=courbe(pouce,Math.min(1,t+.002));
      const {D,L}=repere(sub(next.slice(0,3),prev.slice(0,3)),N);
      const rad=t>.75?.0100*Math.sqrt(Math.max(.000025,1-((t-.75)/.25)**2)):q[3];
      const ca=Math.cos(a),sa=Math.sin(a),aplati=1-.27*fondu(t,.48,.78);
      const articulation=1+.09*gauss(t,.52,.06)-.045*gauss(t,.63,.035);
      const h=rad*.66*aplati,c=sub(q.slice(0,3),mul(D,h));
      const angle=Math.atan2(sa,ca);
      const pli=(plisser(t-.23+.19*sa,.032,.0017)*gauss(angle,.38,.48)
        +plisser(t-.39+.14*sa,.024,.00105)*gauss(angle,.55,.42)
        +plisser(t-.61-.05*sa,.022,.00145)*gauss(angle,-.18,.65))
        *Math.max(0,ca)*fondu(t,0,.06)*(1-fondu(t,.83,.97));
      // Superellipse dorsale : la phalange distale repose à plat sur la branche.
      const p=add(c,add(mul(D,h*power(ca,.78)+pli),mul(L,rad*articulation*power(sa,.91))));
      return {p:degager(p),c,D,L,pole:t===1?q.slice(0,3):undefined};
    }
    function sectionPouce(t) {
      const s=pointPouce(t,0);
      return {c:s.c,pole:s.pole,D:s.D,p:Array.from({length:sPouce},(_,j)=>pointPouce(t,j*TAU/sPouce).p),
        usure:Array.from({length:sPouce},(_,j)=>.06+.55*(1-fondu(t,.10,.65))
          +.30*fondu(Math.acos(Math.cos(j*TAU/sPouce)),.4,1.4)+.04*Math.sin(t*33+2*j*TAU/sPouce))};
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

    // Petit onglet de cuir cousu, fermé et épais de 0,55 mm : pas d'ongle humain.
    // Son contour épouse la phalange aplatie sans toucher le repère du bout.
    const ongle=[],nOngle=12;
    const angleOngle=u=>.43*Math.sqrt(Math.max(.045,1-((u-.5)/.54)**2));
    for(let i=0;i<=nOngle;i++) {
      const u=i/nOngle,t=.65+.305*u,w=angleOngle(u),points=[];
      for(let j=0;j<10;j++) {
        const haut=j<5,v=haut?j/4:(9-j)/4,a=(2*v-1)*w,s=pointPouce(t,a);
        points.push(add(s.p,mul(s.D,haut?.00070:.00015)));
      }
      ongle.push({c:mul(points.reduce(add,[0,0,0]),.1),p:points});
    }
    mailler('ongle-pouce',ongle,()=> 'frotte');
    for(const [rang,inset] of [['a',1],['b',.78]]) {
      const contour=u=> {
        const theta=TAU*u,t=.8025+.143*inset*Math.cos(theta),a=.40*inset*Math.sin(theta),s=pointPouce(t,a);
        return add(s.p,mul(s.D,.00088));
      };
      tube('couture-ongle-'+rang,Array.from({length:21},(_,i)=>contour(i/20)),.00020,'patine',4);
      piquer('points-ongle-'+rang,contour,10);
    }

    // Panneau noir bordé de rouge, sur le bord externe du dos ; aucune inscription.
    const patch=[],nl=17,nw=6;
    for(let i=0;i<=nl;i++) {
      const t=.57+.39*i/nl, middle=.78-.16*Math.sin(i/nl*PI), breadth=.34*Math.sin(.28+.44*i/nl*PI);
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
        if(dot(n,surface(.57+.39*(i+.5)/nl,.6,0,false).W)<0) {
          ids=[ids[0],ids[2],ids[1]];n=mul(n,-1);
        }
        pf.push({ids,mat});
        for(const [x,y] of ids) pn[x][y]=add(pn[x][y],n);
      }
    }
    for(const {ids,mat} of pf) patchLots[mat].push([...ids.map(([x,y])=>patch[x][y]),...ids.map(([x,y])=>unit(pn[x][y]))]);
    for(const mat of ['rouge','noir']) piece('empiecement-'+mat,patchLots[mat],mat);

    // Couture longitudinale côté pouce, double piqûre et deux ourlets de manchette.
    for(const decalage of [-.029,.029]) {
      const rang=decalage<0?'a':'b',chemin=u=> {
        const t=.07+.89*u,a=2.35-.8*t-.25*gauss(t,.62,.15)+.15*gauss(t,.4,.10)+decalage;
        return surface(t,a,.00085).p;
      };
      tube('couture-dos-'+rang,Array.from({length:27},(_,i)=>chemin(i/26)),.00024,'patine',4);
      piquer('points-dos-'+rang,chemin,26);
    }
    for(const t of [.350,.425]) {
      const path=[];
      for(let i=0;i<=24;i++) path.push(surface(t,.10+(PI-.20)*i/24,.00045,false).p);
      tube('ourlet-'+Math.round(t*1000),path,.00035,'creux',4);
    }
    // Début de manche ignifugée, sans bras démesuré ni bord ouvert visible.
    const manche=[];
    const s0=surface(0,PI/2), ax=unit(sub(dos[0].slice(0,3),dos[1].slice(0,3)));
    for(let i=0;i<=4;i++) {
      const t=i/4,c=add(s0.c,mul(ax,.003+.055*t)),points=[];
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
