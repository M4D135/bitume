(function(B){'use strict';B.poste=B.poste||{};
  // 25 cm transversal (z), 18 cm longitudinal (x). Montage sur capot, y=0.
  // La surpression interne est en Pa; l'angle facultatif est en degrés.
  const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const palette={cadre:[7.125,[.028,.030,.033]],lamelles:[7.125,[.041,.044,.048]],
    axes:[1.125,[.18,.19,.19]],paliers:[7,[.024,.025,.026]],vis:[1.25,[.40,.41,.42]],
    butees:[7.25,[.021,.020,.019]],joint:[7.25,[.012,.013,.014]]};
  function seed(x){if(Number.isFinite(x))return x>>>0;let h=2166136261;
    if(typeof x==='string')for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);
    return h>>>0;}
  // Prisme convexe : flancs chanfreinés lissés, bouchons à arête franche.
  // L'orientation des faces est vérifiée indépendamment du repère d'extrusion.
  function prisme(p,profil,a,b,repere,lissage){
    const n=profil.length, pts=[...profil.map(q=>repere(q,a)),...profil.map(q=>repere(q,b))];
    const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length);
    const normale=(i,j,k)=>unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));
    const orient=(i,j,k)=>dot(normale(i,j,k),sub(pts[i],centre))>=0?[i,j,k]:[i,k,j];
    const faces=Array.from({length:n},(_,i)=>orient(i,(i+1)%n,(i+1)%n+n));
    const ns=faces.map(f=>normale(...f));
    const blend=(v,w)=>dot(v,w)>.45?unit(add(v,mul(w,lissage))):v;
    function emit(i,j,k,ni,nj,nk){const f=orient(i,j,k);p.tri.push(f[1]===j?
      [pts[i],pts[j],pts[k],ni,nj,nk]:[pts[i],pts[k],pts[j],ni,nk,nj]);}
    for(let i=0;i<n;i++){
      const j=(i+1)%n,v=ns[i], u=blend(v,ns[(i+n-1)%n]),w=blend(v,ns[j]);
      emit(i,j,j+n,u,w,w);emit(i,j+n,i+n,u,w,u);
    }
    for(let end=0;end<2;end++)for(let i=1;i<n-1;i++){
      const f=orient(end*n,end*n+i,end*n+i+1),v=normale(...f);
      p.tri.push([...f.map(k=>pts[k]),v,v,v]);
    }
  }
  const rect=(x0,x1,y0,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  function chanfrein(x0,x1,y0,y1,c){return [[x0,y0],[x1,y0],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c]];}
  const xy=(q,t)=>[q[0],q[1],t], zy=(q,t)=>[t,q[1],q[0]], xz=(q,t)=>[q[0],t,q[1]];
  function cylindre(p,a,b,r,n,repere,cx,cy,lissage=1){
    const profil=Array.from({length:n},(_,i)=>[cx+r*Math.cos(TAU*i/n),cy+r*Math.sin(TAU*i/n)]);
    prisme(p,profil,a,b,repere,lissage);
  }
  function ouverture(o){
    if(Number.isFinite(o.angle))return clamp(o.angle,0,48);
    const pa=Number.isFinite(o.pression)?o.pression:360;
    const t=clamp((pa-80)/1120,0,1);
    return 48*t*(2-t); // seuil du ressort, puis saturation mécanique
  }
  B.poste['exit-flap']={placement:{recul:[0,0],pas:.30,souplesse:0,rayon:.155,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const h=seed(o.graine),pieces=[],par=Object.create(null);
      const piece=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];
        par[nom]={nom:'poste-exit-flap-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'exit-flap'};
        pieces.push(par[nom]);}return par[nom];};
      const cadre=piece('cadre'),lamelles=piece('lamelles');
      // Faible variation de teinte de résine entre lots, sans texture externe.
      const teinte=.96+.08*((h>>>8)&255)/255;
      lamelles.couleur=lamelles.couleur.map(v=>v*teinte);
      const rail=(a,b,bas,haut,fin,debut,rep)=>prisme(cadre,loin?rect(a,b,bas,haut):chanfrein(a,b,bas,haut,.0022),fin,debut,rep,.4);
      const bas=loin?0:.0015;
      rail(-.09,-.076,bas,.013,-.125,.125,xy);rail(.076,.09,bas,.013,-.125,.125,xy);
      rail(-.125,-.111,bas,.013,-.0758,.0758,zy);rail(.111,.125,bas,.013,-.0758,.0758,zy);
      if(!loin){ // Joint périphérique comprimé sous la bride, retrait de 0,6 mm.
        const j=piece('joint');
        prisme(j,rect(-.0894,-.0766,0,bas),-.1244,.1244,xy,0);
        prisme(j,rect(.0766,.0894,0,bas),-.1244,.1244,xy,0);
        prisme(j,rect(-.1244,-.1116,0,bas),-.0764,.0764,zy,0);
        prisme(j,rect(.1116,.1244,0,bas),-.0764,.0764,zy,0);
      }
      const angle=ouverture(o)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
      for(let i=0;i<5;i++){
        const x=.0735-i*.030, y=.015;
        // Chaque lamelle pivote autour de son axe avant (z); le bord arrière monte.
        const rep=(q,z)=>[x-q[0]*c+q[1]*s,y+q[0]*s+q[1]*c,z];
        const profil=loin?rect(0,.029,-.0017,.0017):
          [[0,-.0008],[.0015,-.0018],[.0255,-.0012],[.029,-.0004],[.029,.0004],[.0255,.0013],[.0015,.0022],[0,.0008]];
        prisme(lamelles,profil,-.109,.109,rep,.65);
        if(loin)continue;
        // Axes courts et bagues à chaque extrémité; aucun barreau dans le conduit.
        for(const z of [-1,1]){
          const a=z<0?-.116:.108,b=z<0?-.108:.116;
          cylindre(piece('axes'),a,b,.0025,7,xy,x,y);
          cylindre(piece('paliers'),z<0?-.119:.112,z<0?-.112:.119,.0035,6,xy,x,y);
          if(i===4)prisme(piece('axes'),rect(.002,.009,-.0015,.0015),z<0?-.113:.109,z<0?-.109:.113,rep,0);
        }
      }
      if(!loin){
        // Six têtes hexagonales basses, sans marquage; deux appuis élastomère.
        for(const z of [-.118,.118])for(const x of [-.061,0,.061])
          cylindre(piece('vis'),.0127,.014,.0023,6,xz,x,z,0);
        for(const z of [-.106,.106])prisme(piece('butees'),rect(-.074,-.068,.010,.0142),z-.002,z+.002,xy,0);
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
