(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='flaque-creux-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 667;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Lissage par groupe de faces : surface continue, arêtes du dessous franches.
  function mesh(piece,p,faces,blend=1){
    const sums=p.map(()=>[0,0,0]), normals=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    faces.forEach((f,i)=>f.forEach((id,j)=>{
      const a=sub(p[f[(j+1)%3]],p[id]),b=sub(p[f[(j+2)%3]],p[id]);
      const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
      sums[id]=add(sums[id],mul(normals[i],w));
    }));
    faces.forEach((f,i)=>piece.tri.push([...f.map(id=>p[id]),...f.map(id=>{
      const s=unit(sums[id]),n=normals[i];
      return dot(s,n)>.05?unit(mix(n,s,blend)):n.slice();
    })]));
  }
  function ring(piece,inside,outside,topNormals,mid){
    const n=inside.length,p=[...inside,...outside,...inside.map(v=>[v[0],0,v[2]]),...outside.map(v=>[v[0],0,v[2]]),...(mid||[])];
    const top=[],inner=[],outer=[],bottom=[];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      if(mid){const a=4*n+i,b=4*n+j;top.push([i,j,b],[i,b,a],[a,b,n+j],[a,n+j,n+i]);}
      else top.push([i,j,n+j],[i,n+j,n+i]);
      inner.push([2*n+i,2*n+j,j],[2*n+i,j,i]);
      outer.push([3*n+i,n+i,n+j],[3*n+i,n+j,3*n+j]);
      bottom.push([2*n+i,3*n+i,3*n+j],[2*n+i,3*n+j,2*n+j]);
    }
    if(topNormals)for(const f of top)piece.tri.push([...f.map(i=>p[i]),...f.map(i=>topNormals[i])]);
    else mesh(piece,p,top);
    for(const f of [inner,outer,bottom])mesh(piece,p,f);
  }
  function eau(piece,edge){
    const n=edge.length,p=[[0,.006,0],[0,.001,0],...edge,...edge.map(v=>[v[0]*.997,.001,v[2]*.997])];
    const top=[],wall=[],bottom=[];
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=2+i,b=2+j,c=2+n+i,d=2+n+j;
      top.push([0,b,a]);wall.push([c,a,b],[c,b,d]);bottom.push([1,c,d]);
    }
    for(const f of [top,wall,bottom])mesh(piece,p,f);
  }
  function grain(piece,c,r,angle,rand){
    const p=[[c[0]+r*.16,c[1]+r*(.58+.30*rand()),c[2]-r*.13],[c[0],Math.max(.0002,c[1]-r*.57),c[2]]],faces=[];
    for(let i=0;i<4;i++){
      const a=angle+i*TAU/4,rr=r*(.70+.30*rand());
      p.push([c[0]+rr*Math.cos(a),c[1]+r*.13*(rand()-.5),c[2]+rr*.76*Math.sin(a)]);
    }
    for(let i=0;i<4;i++){const a=i+2,b=(i+1)%4+2;faces.push([0,b,a],[1,a,b]);}
    mesh(piece,p,faces,.38);
  }
  B.poste[NOM]={
    placement:{recul:[0,.65],pas:7.5,souplesse:0,rayon:1.12,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,n=lo?10:32;
      const s=seed(o.graine),r=rng(s),p1=r()*TAU,p2=r()*TAU,p3=r()*TAU;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      // Une cuvette irrégulière de 1,60 m, pas une ellipse parfaite. Les deux
      // LOD échantillonnent la même silhouette. L'eau ne suit jamais les bosses.
      const edge=[],wet=[],outer=[];
      for(let i=0;i<n;i++){
        const a=i*TAU/n,c=Math.cos(a),v=Math.sin(a);
        const x=.8*c+.035*v*v*Math.sin(2*a+p1);
        const z=.41*v*(1+.18*Math.cos(a+p1)+.12*Math.sin(3*a+p2)+.07*Math.sin(5*a+p3)+.054*Math.sin(9*a+p1)+.018*Math.cos(13*a+p3));
        const f=1.085+.038*Math.sin(4*a+p2)+.022*Math.cos(7*a+p3);
        const g=f+.12+.055*Math.sin(3*a+p3)+.025*Math.cos(8*a+p1);
        edge.push([x,.006,z]);wet.push([x*f,.011+.0025*Math.sin(5*a+p2),z*f]);outer.push([x*g,.0006,z*g]);
      }
      eau(piece('eau-plane',1.25,[.105,.091,.073]),edge);
      if(lo)ring(piece('enrobe-humide',17,[.064,.054,.047]),edge,outer,null,wet);
      else{
        // Normales partagées au raccord humide/sec, malgré le changement de matière.
        const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
        const ns=wet.map((v,i)=>{
          const j=(i+n-1)%n,k=(i+1)%n;
          return unit(add(normal(v,wet[k],outer[i]),normal(v,wet[j],edge[i])));
        });
        const up=edge.map(()=>[0,1,0]);
        ring(piece('liseret-mouille',17,[.052,.043,.037]),edge,wet,[...up,...ns]);
        ring(piece('enrobe',7,[.075,.062,.055]),wet,outer,[...ns,...up]);
      }
      const couleurs=[[.102,.085,.070],[.142,.125,.105],[.058,.050,.044]];
      const stones=Array.from({length:lo?1:3},(_,i)=>piece('granulats-'+i,23,couleurs[i].slice()));
      const rr=rng(s^0x9e3779b9),count=lo?1:44;
      for(let i=0;i<count;i++){
        const pos=(i+rr())*n/count,j=Math.floor(pos),k=(j+1)%n,t=pos-j;
        const a=mix(edge[j],edge[k],t),b=mix(wet[j],wet[k],t);
        const u=lo?-.03:(i%4===0?.65+.22*rr():-.16+.44*rr()),center=mix(a,b,u);
        if(lo)center[1]=.006;
        const radius=.0045+.006*rr();grain(stones[i%stones.length],center,radius,rr()*TAU,rr);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
