(function(B){'use strict';B.poste=B.poste||{};
  const NOM='glissiere-double-b', TAU=2*Math.PI;
  const PALETTE={haute:[1.125,[.34,.29,.25]],basse:[1.125,[.31,.267,.233]],
    poteaux:[1.125,[.215,.195,.176]],entretoises:[1.125,[.25,.226,.199]],
    rondelles:[1.125,[.29,.257,.226]],boulons:[1.25,[.37,.33,.29]],ecrous:[1.125,[.235,.208,.18]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(g){let s=g>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque composante est orientée par son volume signé. Les groupes de lissage
  // séparent les chants de la tôle et les plis vifs, pas les stations successives.
  function mesh(piece,p,faces){
    let volume=0;const origine=p[0];
    for(const [a,b,c] of faces)volume+=dot(sub(p[a],origine),cross(sub(p[b],origine),sub(p[c],origine)));
    if(volume<0)for(const f of faces)[f[1],f[2]]=[f[2],f[1]];
    const accum=new Map(), normals=[];
    const key=(i,g)=>i+'|'+g;
    for(const [a,b,c,g] of faces){
      const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normals.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),k=key(i,g),sum=accum.get(k)||[0,0,0];
        for(let l=0;l<3;l++)sum[l]+=n[l]*w;accum.set(k,sum);}
    }
    for(const [k,v] of accum)accum.set(k,unit(v));
    faces.forEach(([a,b,c,g],i)=>{const n=normals[i],ns=[a,b,c].map(j=>{const v=accum.get(key(j,g));return dot(v,n)>1e-6?v:n;});piece.tri.push([p[a],p[b],p[c],...ns]);});
  }
  function quad(f,a,b,c,d,g){f.push([a,b,c,g],[a,c,d,g]);}
  // Triangulation d'un contour plan CCW, notamment du H concave.
  function cap(poly){const v=poly.map((_,i)=>i),out=[];
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const inside=(p,a,b,c)=>turn(a,b,p)>=-1e-12&&turn(b,c,p)>=-1e-12&&turn(c,a,p)>=-1e-12;
    while(v.length>3){let cut=false;for(let j=0;j<v.length;j++){
      const a=v[(j+v.length-1)%v.length],b=v[j],c=v[(j+1)%v.length];
      if(turn(poly[a],poly[b],poly[c])<=1e-12||v.some(i=>i!==a&&i!==b&&i!==c&&inside(poly[i],poly[a],poly[b],poly[c])))continue;
      out.push([a,b,c]);v.splice(j,1);cut=true;break;}
      if(!cut)throw Error('Contour de glissière invalide');}
    out.push(v);return out;
  }
  // Anneaux de même topologie ; groupes distincts sur les faces planes et aux caps.
  function prism(piece,poly,rings,round){const n=poly.length,p=rings.flat(),f=[],last=(rings.length-1)*n;
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n,a=i*n;quad(f,a+j,a+k,a+n+k,a+n+j,round?'flanc':j);}
    for(const [a,b,c] of cap(poly)){f.push([c,b,a,'base'],[last+a,last+b,last+c,'sommet']);}mesh(piece,p,f);
  }
  // Profil W : deux crêtes larges, gorge médiane en retrait, lèvres de rive rabattues.
  const Y=[-.155,-.151,-.139,-.120,-.092,-.069,-.046,-.024,0,.026,.052,.077,.102,.127,.144,.152,.155];
  const Z=[-.060,-.078,-.084,-.100,-.110,-.108,-.086,-.060,-.048,-.057,-.080,-.103,-.110,-.101,-.080,-.065,-.060];
  function deformation(g,i){const r=rng(g^Math.imul(i+1,0x9e3779b1)),s=r()*TAU,t=r()*TAU;
    const bosses=Array.from({length:3},()=>({x:-1.55+3.1*r(),y:-.11+.22*r(),w:.17+.36*r(),h:.045+.09*r(),d:(r()-.53)*.042}));
    return (x,y)=>{const env=(x===-2||x===2)?0:Math.sin(Math.PI*(x+2)/4)**2;
      let z=.007*Math.sin(x*2.7+s)+.0035*Math.sin(x*5.1+t+y*18);
      for(const b of bosses)z+=b.d*Math.exp(-(((x-b.x)/b.w)**2+((y-b.y)/b.h)**2));
      return [env*(.007*Math.sin(x*2.1+t)+.004*Math.sin(y*17+x*3+s)),env*z];};
  }
  function surface(cy,def,x,j,back=0){const d=def(x,Y[j]);return [x,cy+Y[j]+d[0],Z[j]+d[1]+back];}
  function rail(piece,cy,def,xs,ids){const p=[],f=[],m=ids.length,n=xs.length,k=m*n;
    for(const back of [0,.004])for(const x of xs)for(const j of ids)p.push(surface(cy,def,x,j,back));
    for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+m;
      quad(f,a,b,b+1,a+1,'avant');quad(f,k+a,k+a+1,k+b+1,k+b,'arriere');}
    for(let i=0;i<n-1;i++){const a=i*m,b=a+m,c=a+m-1,d=b+m-1;
      quad(f,a,k+a,k+b,b,'bas');quad(f,c,d,k+d,k+c,'haut');}
    for(let j=0;j<m-1;j++){const a=j,b=(n-1)*m+j;
      quad(f,a,a+1,k+a+1,k+a,'debut');quad(f,b,k+b,k+b+1,b+1,'fin');}
    mesh(piece,p,f);
  }
  function poteau(piece,x,top,dx,dz,loin){
    const a=.063,b=.068,w=.010,t=.012;
    const poly=[[-a,-b],[a,-b],[a,-b+t],[w,-b+t],[w,b-t],[a,b-t],[a,b],[-a,b],[-a,b-t],[-w,b-t],[-w,-b+t],[-a,-b+t]];
    const rings=loin?[[0,1],[top,1]]:[[0,1],[top-.004,1],[top,.94]];
    prism(piece,poly,rings.map(([y,s])=>poly.map(([u,v])=>[x+u*s+dx*y/top,y,.170+v*s+dz*y/top])),false);
  }
  function entretoise(piece,x,y,z0,z1,loin){const w=.054,h=.073,t=.008;
    // Bloc d'écartement en tôle pliée, ouvert sur le côté au niveau proche.
    const poly=loin?[[-w,z0],[w,z0],[w,z1],[-w,z1]]:[[-w,z0],[w,z0],[w,z0+t],[-w+t,z0+t],[-w+t,z1-t],[w,z1-t],[w,z1],[-w,z1]];
    prism(piece,poly,[y-h,y+h].map(v=>poly.map(([u,z])=>[x+u,v,z])),false);
  }
  function fixation(piece,x,y,z0,z1,r,n,angle,round){
    const poly=Array.from({length:n},(_,i)=>[r*Math.cos(angle+TAU*i/n),r*Math.sin(angle+TAU*i/n)]);
    prism(piece,poly,[z0,z1].map(z=>poly.map(([u,v])=>[x+u,y+v,z])),round);
  }
  B.poste[NOM]={placement:{recul:[.45,1.3],pas:4,souplesse:0,rayon:2.03,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1,pieces=[],cache=Object.create(null);
    const piece=k=>{if(!cache[k]){const [mat,couleur]=PALETTE[k];cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];};
    const r=rng(g^0xa3c59ac3),cy=[.405,.755],defs=cy.map((_,i)=>deformation(g,i));
    for(let i=0;i<2;i++){
      const ids=Y.map((_,j)=>j).filter(j=>!loin||j%2===0),rs=rng(g^Math.imul(i+3,0x85ebca6b));
      // Stations serrées au recouvrement, ailleurs non périodiques ; appuis exacts.
      const xs=loin?[-2,-1,1,2]:[-2,-1.91,-1.70,-1.45,-1.21,-1,-.77,-.50,-.26,0,.24,.46,.74,1,1.22,1.45,1.68,1.91,2].map(x=>[-2,-1,1,1.91,2].includes(x)?x:x+(rs()-.5)*.075);
      rail(piece(i?'haute':'basse'),cy[i],defs[i],xs,ids);
    }
    for(const x of [-1,1]){
      const top=.903+.012*r(),dx=(r()-.5)*.012,dz=(r()-.5)*.014;
      poteau(piece('poteaux'),x,top,dx,dz,loin);
      for(let i=0;i<2;i++){
        const [u,y,z]=surface(cy[i],defs[i],x,8),p=x+dx*y/top,q=.104+dz*y/top;
        entretoise(piece('entretoises'),p,y,z+.003,q+.014,loin);
        const angle=r()*TAU;
        if(!loin)fixation(piece('rondelles'),u,y,z-.005,z+.001,.021,10,angle,true);
        fixation(piece('boulons'),u,y,z-(loin?.013:.015),z-.002,.014,6,angle,false);
        if(!loin){fixation(piece('rondelles'),p,y,q+.133,q+.137,.019,10,angle,true);
          fixation(piece('ecrous'),p,y,q+.137,q+.150,.014,6,angle,false);}
      }
    }
    // Les boulons d'assemblage sont à un seul bout : pas de doublon au raccord.
    if(!loin)for(let i=0;i<2;i++)for(const j of [4,12]){
      const x=1.91,[u,y,z]=surface(cy[i],defs[i],x,j),a=r()*TAU;
      fixation(piece('rondelles'),u,y,z-.005,z+.001,.019,10,a,true);
      fixation(piece('boulons'),u,y,z-.013,z-.002,.012,6,a,false);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
