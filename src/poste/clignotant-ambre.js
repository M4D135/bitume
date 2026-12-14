(function(B){'use strict';B.poste=B.poste||{};
  const NOM = 'clignotant-ambre';
  const PERIODE = .7;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  // Temps de simulation en secondes, pas d'horloge ni de minuterie.
  function intensite(temps=0, actif=true){
    if(!actif || !Number.isFinite(temps)) return 0;
    const cycles=temps/PERIODE;
    if(!Number.isFinite(cycles)) return 0;
    const phase=cycles-Math.floor(cycles);
    return phase<.5-1e-10 || phase>1-1e-10 ? 1 : 0;
  }
  // Solides convexes, orientation exterieure et normales de coin ponderees.
  // Les couvercles et les plis vifs ne lissent pas les flancs adjacents.
  function maillage(piece,p,faces){
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length);
    const adj=p.map(()=>[]);
    const fs=faces.map(f=>{
      const ids=f.slice();
      let n=cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]]));
      if(dot(n,sub(p[ids[0]],centre))<0){[ids[1],ids[2]]=[ids[2],ids[1]];n=mul(n,-1);}
      n=unit(n);
      ids.forEach((id,j)=>{
        const u=sub(p[ids[(j+1)%3]],p[id]),v=sub(p[ids[(j+2)%3]],p[id]);
        adj[id].push([n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      });
      return {ids,n};
    });
    for(const {ids,n} of fs){
      const ns=ids.map(id=>unit(adj[id].reduce((s,[v,a])=>dot(v,n)>.55?add(s,mul(v,a)):s,[0,0,0])));
      piece.tri.push([...ids.map(i=>p[i]),...ns]);
    }
  }
  // Sections dans le plan yz : les quatre coins sont arrondis par arcs.
  function contour(x,y,z,hy,hz,r,n){
    if(n===0)return [[x,y-hy,z-hz],[x,y+hy,z-hz],[x,y+hy,z+hz],[x,y-hy,z+hz]];
    const p=[];
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2, cy=y+(hy-r)*(k<2?1:-1),cz=z+(hz-r)*(k===0||k===3?1:-1);
      for(let j=0;j<=n;j++){
        const t=a+j*Math.PI/(2*n);
        p.push([x,cy+r*Math.sin(t),cz+r*Math.cos(t)]);
      }
    }
    return p;
  }
  function coque(piece,sections,n,diagonale=false){
    const p=sections.flatMap(s=>contour(...s,n)),m=p.length/sections.length,f=[];
    for(let k=0;k<sections.length-1;k++)for(let i=0;i<m;i++){
      const a=k*m+i,b=k*m+(i+1)%m;
      f.push([a,b,b+m],[a,b+m,a+m]);
    }
    const fin=p.length-m;
    for(let i=1;i<m-1;i++)f.push([0,i,i+1]);
    if(diagonale && m===4){
      // Au LOD, un pli optique diagonal remplace les prismes individuels.
      const a=p.length,b=a+1;
      p.push(add(p[fin],add(mul(sub(p[fin+2],p[fin]),.18),[.0012,0,0])),
        add(p[fin],add(mul(sub(p[fin+2],p[fin]),.82),[.0012,0,0])));
      f.push([fin,fin+1,a],[fin+1,b,a],[fin+1,fin+2,b],
        [fin,a,fin+3],[a,b,fin+3],[b,fin+2,fin+3]);
    }else for(let i=1;i<m-1;i++)f.push([fin,fin+i,fin+i+1]);
    maillage(piece,p,f);
  }
  function boite(piece,x0,x1,y,z,hy,hz){
    coque(piece,[[x0,y,z,hy,hz,0],[x1,y,z,hy,hz,0]],0);
  }
  // Prismes triangulaires continus, optique diagonale moulee dans la lentille.
  function strie(piece,x,z0,y0,z1,y1,w,h){
    const dy=y1-y0,dz=z1-z0,l=Math.hypot(dy,dz),ay=w*dz/l,az=-w*dy/l;
    const p=[[x,y0-ay,z0-az],[x,y0+ay,z0+az],[x+h,y0,z0],
      [x,y1-ay,z1-az],[x,y1+ay,z1+az],[x+h,y1,z1]];
    maillage(piece,p,[[0,1,2],[3,4,5],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.04,raccord:0},
    periode:PERIODE,intensite,
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const allume=intensite(o.temps,o.actif),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const corps=piece('boitier',7.375,[.018,.019,.021]);
      const joint=loin?null:piece('joint',7.25,[.009,.008,.007]);
      const lentille=piece('lentille',16,allume?[.85,.235,.006]:[.28,.060,.003]);
      const cosses=piece('cosses',1.125,[.51,.44,.28]);
      if(loin){
        boite(corps,-.014,0,.020,0,.020,.030);
        coque(lentille,[[0,.020,0,.018,.028,0],[.007,.020,0,.018,.028,0],[.0083,.020,0,.016,.026,0]],0,true);
        for(const z of [-.011,.011])boite(cosses,-.029,-.013,.020,z,.00065,.003);
      }else{
        coque(corps,[[-.014,.020,0,.018,.028,.004],[-.012,.020,0,.020,.030,.004],[-.003,.020,0,.020,.030,.004]],2);
        coque(joint,[[-.003,.020,0,.0188,.0288,.0034],[.0005,.020,0,.0188,.0288,.0034]],2);
        coque(lentille,[[0,.020,0,.0179,.0279,.0038],[.006,.020,0,.0179,.0279,.0038],[.009,.020,0,.0159,.0259,.0038]],2);
        const rayures=piece('prismes',16,allume?[.94,.29,.012]:[.35,.082,.004]);
        for(let i=-7;i<=7;i++){
          const b=.020+i*.00415,s=.66;
          const z0=Math.max(-.0244,(.0057-b)/s),z1=Math.min(.0244,(.0343-b)/s);
          if(z1-z0>.0015)strie(rayures,.00895,z0,b+s*z0,z1,b+s*z1,.00105,.00048);
        }
        const isolants=piece('isolants',7.375,[.035,.030,.025]);
        for(const z of [-.011,.011]){
          boite(isolants,-.017,-.013,.020,z,.0022,.0042);
          coque(cosses,[[-.029,.020,z,.00045,.0022,0],[-.0275,.020,z,.00065,.003,0],[-.0165,.020,z,.00065,.003,0]],0);
          // Petit cran de retenue embouti dans chaque cosse.
          const p=[[-.023,.0206,z-.001],[-.023,.0206,z+.001],[-.020,.0206,z],[-.021,.02125,z]];
          maillage(cosses,p,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
