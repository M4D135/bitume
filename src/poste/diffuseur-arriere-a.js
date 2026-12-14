(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'diffuseur-arriere-a';
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
  const normal = (a,b,c) => unit(cross(sub(b,a),sub(c,a)));
  const mix = (a,b,t) => a+(b-a)*t;
  const palette = {
    coque: [7.125,[.035,.037,.039]],
    cloisons: [7.125,[.030,.032,.035]],
    renforts: [7.125,[.043,.044,.046]],
    chants: [7.125,[.047,.046,.045]],
    fixations: [1.125,[.24,.23,.21]],
    support: [7,[.022,.023,.024]],
    boitier: [7.375,[.018,.019,.021]],
    lentille: [17,[.43,.012,.009]],
    optiques: [16,[.56,.024,.014]]
  };
  function seed(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g==='string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 325;
  }
  // Anneau convexe dans le plan YZ, orienté vers +X ; petit rayon usiné.
  function section(x,y0,y1,z0,z1,b,loin) {
    if (loin) return [[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];
    b=Math.min(b,(y1-y0)*.35,(z1-z0)*.35);
    return [[x,y0+b,z0],[x,y1-b,z0],[x,y1,z0+b],[x,y1,z1-b],
      [x,y1-b,z1],[x,y0+b,z1],[x,y0,z1-b],[x,y0,z0+b]];
  }
  // Stations d'avant en arrière. Chants fermés et normaux distincts des flancs.
  // Les normales de flanc sont pondérées par angle, y compris au raccord des stations.
  function loft(p,rings,sharp=false) {
    const n=rings[0].length, v=rings.flat(), f=[], ns=v.map(()=>[0,0,0]);
    const parBande=sharp?v.map(()=>Object.create(null)):null;
    for(let k=0;k<rings.length-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n,c=b+n,d=a+n;
      f.push([a,d,c],[a,c,b]);
    }
    const fn=f.map(t=>normal(...t.map(i=>v[i])));
    f.forEach((t,k)=>{
      for(let j=0;j<3;j++) {
        const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        const bande=sharp?Math.floor(k/2)%n:0;
        const acc=sharp?(parBande[i][bande]||(parBande[i][bande]=[0,0,0])):ns[i];
        for(let l=0;l<3;l++) acc[l]+=fn[k][l]*w;
      }
    });
    const smooth=sharp?null:ns.map(unit);
    f.forEach((t,k)=>{
      const bande=Math.floor(k/2)%n;
      const q=t.map(i=>sharp?unit(parBande[i][bande]):smooth[i]);
      p.tri.push([...t.map(i=>v[i]),...(q.some(a=>dot(a,fn[k])<=1e-8)?[fn[k],fn[k],fn[k]]:q)]);
    });
    for(const k of [0,rings.length-1]) for(let i=1;i<n-1;i++) {
      const a=rings[k][0],b=rings[k][k===0?i:i+1],c=rings[k][k===0?i+1:i];
      const m=normal(a,b,c); p.tri.push([a,b,c,m,m,m]);
    }
  }
  function bloc(p,front,rear,y0,y1,z0,z1,b,loin) {
    loft(p,[section(front,y0,y1,z0,z1,b,loin),section(rear,y0,y1,z0,z1,b,loin)],loin);
  }
  // Vis à tête ronde : axe Y. Le cercle est en XZ, les deux embases sont fermées.
  function vis(p,x,y,z,r,n) {
    const a=[],b=[];
    for(let i=0;i<n;i++) {const t=2*Math.PI*i/n; a.push([x+r*Math.cos(t),y,z+r*Math.sin(t)]); b.push([x+.80*r*Math.cos(t),y+.0025,z+.80*r*Math.sin(t)]);}
    for(let i=0;i<n;i++) {
      const j=(i+1)%n, na=unit([Math.cos(2*Math.PI*i/n),.3,Math.sin(2*Math.PI*i/n)]),nb=unit([Math.cos(2*Math.PI*j/n),.3,Math.sin(2*Math.PI*j/n)]);
      p.tri.push([a[i],b[i],b[j],na,na,nb],[a[i],b[j],a[j],na,nb,nb]);
    }
    for(let i=1;i<n-1;i++) p.tri.push([a[0],a[i],a[i+1],[0,-1,0],[0,-1,0],[0,-1,0]],[b[0],b[i+1],b[i],[0,1,0],[0,1,0],[0,1,0]]);
  }
  B.poste[NOM] = {
    placement: {recul:[0,0],pas:1.15,souplesse:0,rayon:.58,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const g=seed(o.graine), pieces=[], index={};
      const piece=nom=>{
        if(!index[nom]) {const [mat,couleur]=palette[nom]; index[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[nom]);}
        return index[nom];
      };
      // Largeur 1 m au débouché arrière. Rampe progressive, gorge basse à l'avant.
      // x avant positif ; les cinq tunnels s'ouvrent en x négatif, sous la coque.
      const stations=loin?[0,.38,.72,1]:[0,.12,.24,.36,.48,.60,.72,.84,.94,1];
      const x=t=>mix(.29,-.29,t);
      const haut=t=>.043+.145*Math.pow(t,1.66);
      const demi=t=>.416+.084*Math.pow(t,.85);
      const b=loin?0:.0025;
      loft(piece('coque'),stations.map(t=>section(x(t),haut(t),haut(t)+.013, -demi(t),demi(t),b,loin)),loin);
      // Six parois dont quatre séparateurs internes ; largeur des canaux croissante.
      for(let i=0;i<6;i++) {
        const ext=i===0||i===5, s=[-1,-.60,-.215,.215,.60,1][i];
        const rings=stations.map(t=>{
          const ep=ext?.012:.007, z=s*(demi(t)-ep*.5);
          const bas=ext? .004*(1-t):.016+.015*Math.sin(Math.PI*t)+.010*t*t;
          const retrait=ext?0:.012+.009*(1-Math.abs(s));
          const tt=t-retrait*Math.pow(t,4)/.58;
          return section(x(tt),bas,haut(tt)+.004,z-ep*.5,z+ep*.5,ext?.003:.0015,loin);
        });
        loft(piece(ext?'renforts':'cloisons'),rings,loin);
      }
      // Lèvre de sortie en stratifié plus clair ; ne barre pas le passage de l'air.
      loft(piece('chants'), (loin?[0,1]:[0,.45,1]).map(t=>
        section(mix(-.273,-.291,t),mix(.188,.191,t),mix(.199,.206,t),-mix(.492,.497,t),mix(.492,.497,t),.0025,loin)),loin);
      // Retours de stratification aux joues : lèvres étroites vers l'intérieur,
      // sans ajouter de cloison ni modifier l'encombrement extérieur.
      for(const s of [-1,1]) {
        const ts=loin?[.32,1]:[.32,.48,.64,.80,.94,1];
        loft(piece('renforts'),ts.map(t=>{
          const bord=demi(t)-.0018, dedans=bord-mix(.012,.024,t);
          const z0=s>0?dedans:-bord,z1=s>0?bord:-dedans;
          const y=.004*(1-t)+.0008;
          return section(x(t),y,y+.0075,z0,z1,.0018,loin);
        }),loin);
      }
      // Bride d'assemblage au-dessus du plancher, fixations noyées dans le carbone.
      bloc(piece('renforts'),.29,.257,.056,.067,-.408,.408,.002,loin);
      if(!loin) for(let i=0;i<10;i++) {
        const t=i/9,z=mix(-.373,.373,t), r=.0038+((g>>>((i*3)%28))&3)*.00014;
        vis(piece('fixations'),.272,.067,z,r,8);
      }
      // Feu central, à l'extérieur des tunnels, lentille orientée vers l'arrière.
      bloc(piece('support'),-.238,-.278,.194,.222,-.037,.037,.003,loin);
      bloc(piece('boitier'),-.255,-.300,.215,.290,-.060,.060,.005,loin);
      bloc(piece('lentille'),-.298,-.309,.223,.282,-.055,.055,.004,loin);
      // Optiques prismatiques réellement géométriques, sans image ni effet émissif.
      if(!loin) for(let i=0;i<8;i++) for(let j=0;j<3;j++) {
        const z=(i-3.5)*.0123,y=.234+j*.018;
        const anneaux=[[-.3088,1],[-.3105,.93],[-.312,.61]].map(([xx,k])=>
          section(xx,y-.0066*k,y+.0066*k,z-.0048*k,z+.0048*k,.0022*k,false));
        loft(piece('optiques'),anneaux);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
