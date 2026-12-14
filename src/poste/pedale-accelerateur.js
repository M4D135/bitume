(function(B){'use strict';B.poste=B.poste||{};
  const NOM='pedale-accelerateur', TAU=2*Math.PI, PENTE=.12;
  const palette={
    fonderie:[1.125,[.27,.28,.27]], nervures:[1.125,[.34,.35,.33]],
    poli:[1.125,[.37,.38,.36]], gomme:[7.25,[.026,.025,.023]],
    relief:[7.25,[.039,.037,.034]], usure:[7.25,[.057,.054,.049]],
    chape:[1.125,[.25,.26,.25]], axe:[1.25,[.64,.65,.66]],
    rondelles:[1.125,[.22,.23,.24]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function tirage(g){let s=seed(g);return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Coques convexes fermées. Normales pondérées par angle, indépendantes
  // entre composants ; le capuchon plat conserve sa normale de plan.
  function maillage(piece,p,f){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), acc=p.map(()=>[0,0,0]);
    const faces=f.map(([a,b,d,plat])=>{
      let n=cross(sub(p[b],p[a]),sub(p[d],p[a]));
      if(dot(n,sub(p[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}
      n=unit(n); const ids=[a,b,d];
      if(!plat)for(let k=0;k<3;k++){
        const i=ids[k],u=sub(p[ids[(k+1)%3]],p[i]),v=sub(p[ids[(k+2)%3]],p[i]);
        acc[i]=add(acc[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return {ids,n,plat};
    });
    const ns=acc.map(a=>Math.hypot(...a)>0?unit(a):null);
    for(const {ids,n,plat} of faces)piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>!plat&&ns[i]&&dot(ns[i],n)>1e-8?ns[i]:n)]);
  }
  // Sections rectangulaires arrondies, mêmes angles sur chaque chanfrein.
  // Profil [hauteur, retrait] ; dimensions nominales dans le plan x-z.
  function bloc(piece,x,z,hx,hz,r,profil,q,pente=PENTE){
    const p=[],f=[],n=4*(q+1);
    for(const [y,retrait] of profil){
      const a=hx-retrait,b=hz-retrait,rr=r-retrait;
      for(let k=0;k<4;k++)for(let j=0;j<=q;j++){
        const t=(k+j/q)*Math.PI/2;
        const xx=x+(k===0||k===3?1:-1)*(a-rr)+rr*Math.cos(t);
        const zz=z+(k<2?1:-1)*(b-rr)+rr*Math.sin(t);
        p.push([xx,y+pente*xx,zz]);
      }
    }
    const last=(profil.length-1)*n;
    const bas=p.length,haut=bas+1;
    p.push([x,profil[0][0]+pente*x,z],[x,profil.at(-1)[0]+pente*x,z]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([bas,i,j,true],[haut,last+j,last+i,true]);
      for(let k=0;k<profil.length-1;k++){
        const a=k*n+i,b=k*n+j;f.push([a,b,b+n,false],[a,b+n,a+n,false]);
      }
    }
    maillage(piece,p,f);
  }
  // Axe orienté suivant z ; les épaulements et les congés sont coaxiaux.
  function axe(piece,x,y,profil,n){
    const p=[],f=[];
    for(const [z,r] of profil)for(let i=0;i<n;i++){
      const a=i*TAU/n;p.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);
    }
    const bas=p.length,haut=bas+1,last=(profil.length-1)*n;
    p.push([x,y,profil[0][0]],[x,y,profil.at(-1)[0]]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([bas,j,i,true],[haut,last+i,last+j,true]);
      for(let k=0;k<profil.length-1;k++){
        const a=k*n+i,b=k*n+j;f.push([a,b,b+n,false],[a,b+n,a+n,false]);
      }
    }
    maillage(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.059,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=tirage(o.graine);
      const pieces=[],table=Object.create(null);
      function piece(nom){
        if(!table[nom]){const [mat,couleur]=palette[nom];table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[nom]);}
        return table[nom];
      }
      // Semelle moulée de 100 x 60 mm, nez et talon arrondis.
      bloc(piece('fonderie'),0,0,.05,.03,.009,loin?[[.0115,.0015],[.0155,0],[.017,.0015]]:[[.0115,.0018],[.0128,0],[.0155,0],[.017,.0015]],loin?1:5);
      // Sept arêtes en relief, séparées par des canaux longitudinaux ouverts.
      // Les deux LOD conservent le nombre et l'espacement des rainures.
      for(let i=0;i<7;i++){
        const z=(i-3)*.0075, largeur=.00245+(r()-.5)*.00016;
        const poli=i===2||i===3||i===4, h=.0195-(poli?.0002*r():0);
        // Le poli est porté par la nervure elle-même : aucune surface
        // superposée, même lors d'une observation rasante.
        bloc(piece(poli?'poli':'nervures'),0,z,.029,largeur,.0018,loin?[[.0165,0],[h,.00055]]:[[.0165,.00025],[.0172,0],[h-.0007,0],[h,.00055]],loin?1:3);
      }
      if(!loin)for(const z of [-.014,.014]){
        // Raidisseurs moulés sous la semelle, entre le pivot et le nez.
        bloc(piece('chape'),.009,z,.029,.0027,.0019,[[.0088,.0006],[.010,0],[.013,0]],3);
      }
      for(const s of [-1,1]){
        const x=s*.0395;
        bloc(piece('gomme'),x,0,.0095,.025,.004,loin?[[.016,0],[.0208,.001]]:[[.016,.0006],[.017,0],[.0198,0],[.0208,.001]],loin?1:5);
        if(!loin)for(let i=0;i<7;i++){
          const z=(i-3)*.0063,central=1-Math.abs(i-3)/3;
          const h=.0222-central*.0008-r()*.00025;
          // Les crêtes centrales sont tassées, irrégulièrement raccourcies et
          // légèrement éclaircies par la semelle, sans texture ni décalque.
          const nom=i>1&&i<5?'usure':'relief';
          bloc(piece(nom),x+(r()-.5)*.0012,z,.0071-r()*.0012-central*.0007,.00225,.00145,[[.0205,0],[h-.0004,0],[h,.00045]],3);
        }
      }
      // Les oreilles de pivot prennent la semelle par dessous ; l'arbre
      // traverse dans le sens transversal. Génération au repos, sans animation.
      for(const z of [-.018,.018]){
        bloc(piece('chape'),-.033,z,.010,.0038,.0028,loin?[[.004,0],[.010,0]]:[[.004,.0006],[.005,0],[.009,0],[.010,.0007]],loin?1:3,0);
      }
      axe(piece('axe'),-.033,.0055,loin?[[-.029,.0055],[.029,.0055]]:[[-.028,.0042],[-.0274,.0045],[.0274,.0045],[.028,.0042]],loin?12:32);
      if(!loin)for(const s of [-1,1]){
        const z=s*.0225, bout=s*.0274;
        axe(piece('rondelles'),-.033,.0055,[[z-.001,.0048],[z-.0006,.0053],[z+.0006,.0053],[z+.001,.0048]],16);
        axe(piece('axe'),-.033,.0055,[[bout-.0016,.0048],[bout-.001,.0055],[bout+.001,.0055],[bout+.0016,.0048]],20);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
