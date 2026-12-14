(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='triangle-double-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Prismes convexes à sections chanfreinées. Normales pondérées par angle.
  function mesh(piece,p,f){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), n=p.map(()=>[0,0,0]);
    for(const t of f){
      let q=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(q,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];q=mul(q,-1);}
      q=unit(q);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(q,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const ns=n.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>ns[i])]);
  }
  function loft(piece,rings){
    const k=rings[0].length,p=rings.flat(),f=[],last=(rings.length-1)*k;
    for(let i=1;i<k-1;i++)f.push([0,i+1,i],[last,last+i,last+i+1]);
    for(let r=0;r<rings.length-1;r++)for(let i=0;i<k;i++){
      const a=r*k+i,b=r*k+(i+1)%k;
      f.push([a,b,b+k],[a,b+k,a+k]);
    }
    mesh(piece,p,f);
  }
  // Le grand axe du tube suit le plan horizontal de la triangulation.
  function tube(piece,a,b,rx,ry,n,profil){
    const w=unit(sub(b,a)),u=unit(cross([0,1,0],w)),v=cross(w,u);
    const sections=profil||[[0,1],[1,1]];
    loft(piece,sections.map(([t,s])=>Array.from({length:n},(_,i)=>{
      const ang=i*TAU/n;
      return add(mix(a,b,t),add(mul(u,rx*s*Math.cos(ang)),mul(v,ry*s*Math.sin(ang))));
    })));
  }
  function cyl(piece,a,b,r,n,profil){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
    loft(piece,(profil||[[0,1],[1,1]]).map(([t,s])=>Array.from({length:n},(_,i)=>{
      const ang=i*TAU/n;
      return add(mix(a,b,t),mul(add(mul(u,Math.cos(ang)),mul(v,Math.sin(ang))),r*s));
    })));
  }
  // Porte-moyeu forgé : bossage central et extrémités pincées aux rotules.
  function forge(piece,loin){
    const outline=loin?[[.018,.034],[.057,.096],[.061,.204],[-.016,.276],[-.065,.205],[-.069,.102]]:
      [[-.002,.034],[.030,.045],[.051,.100],[.072,.139],[.064,.209],[.012,.263],[-.018,.276],[-.043,.255],[-.062,.204],[-.076,.155],[-.059,.092],[-.023,.047]];
    const c=[-.003,.156];
    const sections=loin?[[.270,1],[.316,1]]:[[.263,.84],[.272,1],[.310,1],[.319,.84]];
    loft(piece,sections.map(([z,s])=>outline.map(([x,y])=>[c[0]+(x-c[0])*s,c[1]+(y-c[1])*s,z])));
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.75,souplesse:0,rayon:.46,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const h=Math.imul(seed(o.graine)^0x93f1a4c7,0x85ebca6b)>>>0;
      // Variations de peinture uniquement : les ancrages restent interchangeables.
      const teinte=.94+.12*(h/4294967295),pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const bras=piece('bras-profiles',17,[.024,.026,.029].map(x=>x*teinte));
      const bielle=piece('biellette-poussee',17,[.037,.039,.043]);
      const fusee=piece('porte-moyeu',7,[.047,.048,.050]);
      const rotules=piece('rotules',1.125,[.18,.19,.20]);
      const supports=piece('ancrages',7,[.032,.033,.036]);
      const moyeu=piece('moyeu',1.125,[.20,.19,.17]);
      const inf=[.014,.055,.256],sup=[-.020,.257,.256];
      const attaches=[[[.208,.028,-.345],[-.238,.034,-.345]],[[.174,.227,-.345],[-.193,.235,-.345]]];
      const profils=loin?undefined:[[0,.82],[.08,1],[.88,1],[1,.74]];
      for(let j=0;j<2;j++)for(const a of attaches[j]){
        tube(bras,a,j?sup:inf,j?.017:.019,j?.009:.011,loin?6:12,profils);
        if(!loin){
          // Paliers traversants et chanfreins, sans hélice ni filet fictif.
          cyl(supports,add(a,[-.024,0,0]),add(a,[.024,0,0]),.016,10,[[0,.80],[.14,1],[.86,1],[1,.80]]);
          cyl(rotules,add(a,[-.028,0,0]),add(a,[-.023,0,0]),.010,6);
          cyl(rotules,add(a,[.023,0,0]),add(a,[.029,0,0]),.009,6);
        }
      }
      const bas=[.039,.078,.214],haut=[.099,.345,-.322];
      tube(bielle,bas,haut,.009,.009,loin?6:12,profils);
      // Le point haut est repris dans le châssis, le bas sur le triangle inférieur.
      if(!loin){
        const embouts=piece('contre-ecrous',1.125,[.26,.24,.21]);
        cyl(embouts,mix(bas,haut,.035),mix(bas,haut,.071),.012,6);
        cyl(embouts,mix(bas,haut,.90),mix(bas,haut,.936),.012,6);
        cyl(rotules,add(haut,[-.017,0,0]),add(haut,[.017,0,0]),.014,10);
      }
      // Chape basse : la biellette rejoint réellement le bras, sans vide.
      cyl(supports,[.039,.050,.214],bas,.012,loin?6:10);
      if(!loin)cyl(rotules,add(bas,[-.016,0,0]),add(bas,[.016,0,0]),.012,10);
      forge(fusee,loin);
      for(const q of [inf,sup]){
        const a=add(q,[0,-.013,0]),b=add(q,[0,.013,0]);
        cyl(rotules,a,b,.018,loin?6:12,loin?undefined:[[0,.65],[.23,1],[.77,1],[1,.65]]);
      }
      // Axe de roue (z droite), face externe exactement à +375 mm.
      if(loin){
        cyl(moyeu,[-.003,.155,.306],[-.003,.155,.375],.042,8);
      }else{
        cyl(moyeu,[-.003,.155,.306],[-.003,.155,.343],.053,16,[[0,.90],[.14,1],[.82,1],[1,.90]]);
        cyl(moyeu,[-.003,.155,.340],[-.003,.155,.375],.024,14,[[0,1],[.79,1],[1,.83]]);
        const boulons=piece('boulonnerie',1.125,[.10,.105,.11]);
        for(let i=0;i<4;i++){
          const a=TAU*(i+.5)/4,x=-.003+.037*Math.cos(a),y=.155+.037*Math.sin(a);
          cyl(boulons,[x,y,.341],[x,y,.348],.008,6);
        }
      }
      // Quatre supports côté châssis ; support bas à y=0, portée à -375 mm.
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const a=attaches[j][i],principal=j===i;
        const y=!j&&!i?.019:a[1],r=!j&&!i?.019:.018;
        cyl(supports,[a[0],y,-.375],[a[0],y,-.338],r,loin?(principal?8:5):12);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
