(function(B){'use strict';B.poste=B.poste||{};
  // Instrument vertical, face +x, z vers la droite. Construction en mm, sortie en m.
  const NOM='drift-score', TAU=2*Math.PI;
  const PALETTE={coque:[7.375,[.032,.023,.017]],cerclage:[1.125,[.24,.15,.09]],
    joint:[7.25,[.009,.007,.006]],tambours:[17,[.024,.019,.016]],
    separateur:[7,[.047,.031,.019]],chiffres:[18.125,[.90,.69,.40]],
    multiplicateur:[16,[1,.39,.035]],filet:[1.25,[.78,.32,.045]]};
  const SEG=['abcedf','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const borne=(v,min,max,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
  // Les surfaces convexes sont orientées par leur centre. Les biseaux sont
  // lissés par angles, avec rupture volontaire sur les faces plates du LOD.
  function volume(piece,p,f,lisse,axePlat=-1){
    const c=p.reduce((s,v)=>s.map((a,i)=>a+v[i]/p.length),[0,0,0]);
    const n=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      let [a,b,d]=t, v=cross(sub(p[b],p[a]),sub(p[d],p[a]));
      if(dot(v,sub(p[a],c))<0){[b,d]=[d,b];v=v.map(x=>-x);}
      const normale=unit(v), ids=[a,b,d];
      if(lisse)for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        n[i]=n[i].map((x,k)=>x+angle*normale[k]);
      }
      return {ids,normale};
    });
    const ns=lisse?n.map(unit):n, pts=p.map(v=>v.map(x=>x/1000));
    for(const {ids,normale} of faces){
      const normals=ids.map(i=>lisse&&Math.abs(normale[axePlat]||0)<.999999&&dot(ns[i],normale)>1e-8?ns[i]:normale);
      piece.tri.push([...ids.map(i=>pts[i]),...normals]);
    }
  }
  // Profil rectangle à coins coupés (z,y).
  function profil(z,y,w,h,b){
    const l=z-w/2,r=z+w/2,d=y-h/2,t=y+h/2;
    return b?[[l+b,d],[r-b,d],[r,d+b],[r,t-b],[r-b,t],[l+b,t],[l,t-b],[l,d+b]]:[[l,d],[r,d],[r,t],[l,t]];
  }
  function facesAnneaux(n,k,ferme=false){
    const f=[];
    for(let j=0;j<(ferme?k:k-1);j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=((j+1)%k)*n+i,d=((j+1)%k)*n+(i+1)%n;
      f.push([a,b,d],[a,d,c]);
    }
    if(!ferme)for(let i=1;i<n-1;i++)f.push([0,i,i+1],[(k-1)*n,(k-1)*n+i,(k-1)*n+i+1]);
    return f;
  }
  function bloc(piece,z,y,w,h,x0,x1,b=0){
    const q=profil(z,y,w,h,b),p=[x0,x1].flatMap(x=>q.map(([z,y])=>[x,y,z]));
    volume(piece,p,facesAnneaux(q.length,2),b>0,0);
  }
  // Anneau creux : orientation par normale attendue, pas par le centre du trou.
  function cadre(piece,loin,fin=false){
    const q=fin?[[2.62,29.05,39.05],[2.78,29.05,39.05],[2.78,28.65,38.65],[2.62,28.65,38.65]]:
      [[-.8,29.8,39.8],[2.65,29.8,39.8],[2.65,27.1,37.1],[-.8,27.1,37.1]];
    const n=loin?4:8, p=q.flatMap(([x,w,h],j)=>profil(0,20,w,h,loin?0:fin?(j<2?1.32:1.16):(j<2?1.5:.85)).map(([z,y])=>[x/1000,y/1000,z/1000]));
    const f=facesAnneaux(n,4,true);
    // Les profils sont CCW dans le plan z/y ; cette topologie tourne vers l'intérieur.
    const normals=p.map(()=>[0,0,0]), faces=f.map(t=>{
      const ids=[t[0],t[2],t[1]], normal=unit(cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]])));
      if(!loin)for(const i of ids)normals[i]=normals[i].map((v,k)=>v+normal[k]);
      return {ids,normal};
    });
    const ns=loin?normals:normals.map(unit);
    for(const {ids,normal} of faces)piece.tri.push([...ids.map(i=>p[i]),...ids.map(i=>!loin&&dot(ns[i],normal)>1e-8?ns[i]:normal)]);
  }
  function tambour(piece,z,y,loin){
    if(loin){bloc(piece,z,y,5.75,8.5,-4.7,3.2);return;}
    const n=16, r=4.25, p=[];
    for(const [dz,rayon] of [[-2.875,r-.23],[-2.645,r],[2.645,r],[2.875,r-.23]])for(let i=0;i<n;i++){
      const a=TAU*i/n;p.push([-1.05+rayon*Math.cos(a),y+rayon*Math.sin(a),z+dz]);
    }
    volume(piece,p,facesAnneaux(n,4),true,2);
  }
  // Chiffres en segments géométriques, sans fonte. Chaque trait est un solide.
  // La tangente au tambour suit la position verticale du segment.
  function trait(piece,z,y,a,b,largeur,loin,roue=true){
    const dz=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dz,dy),uz=dz/len,uy=dy/len;
    const cz=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
    const theta=roue&&!loin?Math.asin(cy/4.25):0;
    const x=roue?(loin?3.2:-1.05+4.25*Math.cos(theta)):1.05;
    const point=(s,t,d)=>{const v=s*uy+t*uz;return [x-v*Math.sin(theta)+d*Math.cos(theta),y+cy+v*Math.cos(theta)+d*Math.sin(theta),z+cz+s*uz-t*uy];};
    const L=len/2,W=largeur/2;
    if(loin){
      const p=[point(-L,-W,.18),point(L,-W,.18),point(L,W,.18),point(-L,W,.18),point(0,0,roue?-.17:-1.95)];
      volume(piece,p,[[0,1,2],[0,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]],false);return;
    }
    const p=[], chanfrein=Math.min(W*.66,L*.2);
    for(const [d,l,w] of [[-.36,L,W],[.13,L,W],[.24,L-.055,W-.055]]){
      const c=Math.min(chanfrein,w*.8,l*.25);
      for(const [s,t] of [[-l+c,-w],[l-c,-w],[l,-w+c],[l,w-c],[l-c,w],[-l+c,w],[-l,w-c],[-l,-w+c]])p.push(point(s,t,d));
    }
    volume(piece,p,facesAnneaux(8,3),true);
  }
  function chiffre(piece,z,y,d,loin){
    const traits={a:[[-1.42,3.07],[1.42,3.07]],b:[[1.68,2.77],[1.68,.36]],
      c:[[1.68,-.36],[1.68,-2.77]],d:[[-1.42,-3.07],[1.42,-3.07]],
      e:[[-1.68,-2.77],[-1.68,-.36]],f:[[-1.68,.36],[-1.68,2.77]],g:[[-1.42,0],[1.42,0]]};
    for(const k of SEG[d])trait(piece,z,y,...traits[k],.60,loin);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.04,souplesse:0,rayon:.017,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const score=Math.floor(borne(o.score,0,999999,0)),multi=Math.floor(borne(o.multiplicateur,1,9,1));
      const pieces=[],parNom=Object.create(null);
      const piece=nom=>parNom[nom]||(pieces.push(parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat:PALETTE[nom][0],couleur:PALETTE[nom][1].slice(),groupe:NOM}),parNom[nom]);
      bloc(piece('coque'),0,20,30,40,-5.7,-.85,loin?0:1.55);
      cadre(piece('cerclage'),loin);
      if(!loin){
        cadre(piece('filet'),false,true);
        bloc(piece('joint'),0,20,26.9,36.9,-1.1,-.72,.8);
        bloc(piece('separateur'),7.95,20,10.45,14.4,-.7,.92,.75);
        for(const y of [13.35,26.65])bloc(piece('filet'),7.95,y,8.5,.24,.92,1.08,.08);
        for(const y of [14,26])bloc(piece('separateur'),-5.8,y,13.2,.65,-.7,2.5,.15);
        for(const y of [2.4,37.6])bloc(piece('filet'),-5.8,y,12.9,.26,2.6,2.78,.09);
      }
      bloc(piece('separateur'),1.8,20,.75,36.5,-.7,2.7,loin?0:.18);
      const digits=String(score).padStart(6,'0');
      for(let i=0;i<6;i++){
        const z=i%2?-2.65:-9.05,y=32-12*Math.floor(i/2);
        tambour(piece('tambours'),z,y,loin);chiffre(piece('chiffres'),z,y,Number(digits[i]),loin);
      }
      tambour(piece('tambours'),10.15,20,loin);chiffre(piece('multiplicateur'),10.15,20,multi,loin);
      // Croix de multiplication purement géométrique, à droite du score.
      trait(piece('multiplicateur'),5.15,20,[-.95,-.95],[.95,.95],.43,loin,false);
      trait(piece('multiplicateur'),5.15,20,[-.95,.95],[.95,-.95],.43,loin,false);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
