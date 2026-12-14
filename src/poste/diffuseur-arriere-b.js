(function(B){'use strict';B.poste=B.poste||{};
  // Diffuseur cinq veines. Le flux va de +x vers -x, z est transversal.
  const NOM='diffuseur-arriere-b';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 418;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces jointives. Normales pondérées par angle, arrêtées aux plis francs.
  function mesh(p,V,F){const N=F.map(([a,b,c])=>unit(cross(sub(V[b],V[a]),sub(V[c],V[a]))));
    const adj=V.map(()=>[]);F.forEach((f,i)=>f.forEach((a,j)=>{
      const u=sub(V[f[(j+1)%3]],V[a]),v=sub(V[f[(j+2)%3]],V[a]);
      adj[a].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);}));
    F.forEach((f,i)=>{const normals=f.map(a=>{const s=[0,0,0];for(const [k,w] of adj[a])if(dot(N[i],N[k])>.58)for(let j=0;j<3;j++)s[j]+=N[k][j]*w;
      const n=unit(s);return dot(n,N[i])>.08?n:N[i].slice();});p.tri.push([...f.map(a=>V[a].slice()),...normals]);});}
  // Chaque anneau est orienté vers -x. Les extrémités sont réellement fermées.
  function sweep(p,R,cap){const n=R[0].length,V=R.flat(),F=[];
    for(let k=0;k<R.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;F.push([a,b,c],[a,c,d]);}
    for(const k of [0,R.length-1]){const off=k*n,rev=k===0;
      const face=(a,b,c)=>F.push(rev?[off+a,off+c,off+b]:[off+a,off+b,off+c]);
      if(cap==='sheet'){for(let j=0;j<n/2-1;j++){face(j,j+1,n-2-j);face(j,n-2-j,n-1-j);}}
      else {const v=[0,0,0];for(const a of R[k])for(let j=0;j<3;j++)v[j]+=a[j]/n;const c=V.push(v)-1;for(let j=0;j<n;j++)F.push(rev?[c,off+(j+1)%n,off+j]:[c,off+j,off+(j+1)%n]);}
    }mesh(p,V,F);}
  function seq(n){return Array.from({length:n+1},(_,i)=>i/n);}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.04,souplesse:0,rayon:.57,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[];function part(n,mat,couleur){const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const deck=part('rampe',7.125,[.031,.033,.036]),inner=part('cloisons',7.125,[.023,.025,.028]),outer=part('joues',7.125,[.038,.040,.043]);
      const edge=part('levre',7.125,[.042,.044,.047]),housing=part('boitier',7.375,[.018,.019,.021]),lens=part('lentille',16,[.36,.009,.014]);
      const a=(r()-.5)*.004,b=(r()-.5)*.005,phase=r()*6.283185307179586;
      const half=t=>.405+.095*(.58*t+.42*t*t);
      const x=(t,u)=>.32-.66*t+.029*u*u*t*t+.013*u*u*t*(1-t)+a*u*t*t;
      const roof=(t,u)=>.033+.176*(.25*t+.75*t*t)+.010*u*u*(1-.5*t)+b*u*Math.sin(Math.PI*t)+.0015*Math.sin(3*t+phase)*Math.sin(Math.PI*t);
      const us=seq(lo?5:12).map(v=>2*v-1),ts=seq(lo?4:14);
      function sheet(t,thick,raise){return [...us.map(u=>[x(t,u),roof(t,u)+raise,half(t)*u]),...us.slice().reverse().map(u=>[x(t,u),roof(t,u)+raise+thick,half(t)*u])];}
      sweep(deck,ts.map(t=>sheet(t,.008,0)),'sheet');
      // Quatre séparateurs et deux joues, donc cinq passages ouverts. Les
      // positions des cloisons ne sont pas équidistantes et les profils diffèrent.
      const fractions=[-1,-.604,-.202,.193,.608,1];
      fractions.forEach((f,i)=>{const side=i===0||i===5,p=side?outer:inner;
        const offset=(r()-.5)*.009,warp=(r()-.5)*.012,drop=(r()-.5)*.005,sweepBack=.016+.019*r(),rise=.010+.010*r(),thick=(side?.009:.007)+(r()-.5)*.001;
        const times=lo?[.05,.34,.72,1]:[.05,.10,.18,.27,.39,.52,.65,.72,.82,.91,.97,1];
        const rings=times.map(t=>{const w=half(t),u=side?f:f+offset+warp*Math.sin(Math.PI*t);
          const z=w*u-(side?f*thick*.60:0),h=roof(t,z/w)+.004;
          const bot=(i===0?0:.002+Math.abs(drop))+.028*Math.pow(1-t,3)+rise*Math.max(0,(t-.78)/.22)**2;
          const y=i===0&&t===.72?0:bot,xx=x(t,z/w),s=thick*(.7+.3*t)/2;
          const lowX=xx+sweepBack*t*t,highX=xx;
          return lo?[[lowX,y,z-s],[lowX,y,z+s],[highX,h,z+s],[highX,h,z-s]]:
            [[lowX,y,z-s*.52],[lowX,y,z+s*.52],[lowX,y+.0025,z+s],[highX,h,z+s],[highX,h,z-s],[lowX,y+.0025,z-s]];});
        sweep(p,rings);});
      // Retombée de fuite, sans obturer les canaux. L'angle arrière coupe le flux.
      const lipRing=(t,rear)=>{const h=rear?.013:.006;return [...us.map(u=>[x(t,u),roof(t,u)+.007,half(t)*u]),...us.slice().reverse().map(u=>[x(t,u),roof(t,u)+.007+h,half(t)*u])];};
      sweep(edge,lo?[lipRing(.955,false),lipRing(1,true)]:[lipRing(.955,false),lipRing(.985,true),lipRing(1,false)],'sheet');
      // Feu arrière indépendant, fixé au-dessus de la veine centrale.
      const lz=a*.45,ly=.255;
      function rect(xx,cy,cz,hy,hz,rad,n){const R=[];for(let k=0;k<4;k++){const ay=[-1,-1,1,1][k],az=[-1,1,1,-1][k];
        // coordonnées (y,z) : bas-gauche, bas-droite, haut-droite, haut-gauche.
        const start=[-Math.PI/2,Math.PI,Math.PI/2,0][k];
        for(let j=0;j<n;j++){const t=start-Math.PI/2*j/(n-1);R.push([xx,cy+ay*(hy-rad)+rad*Math.cos(t),cz+az*(hz-rad)+rad*Math.sin(t)]);}}
        return R;}
      const n=lo?2:4;
      function bloc(p,cy,cz,hy,hz,rad,stations,segments=n){sweep(p,stations.map(([xx,s])=>rect(xx,cy,cz,hy*s,hz*s,rad*s,segments)));}
      bloc(housing,ly,lz,.032,.066,.007,[[-.27,.85],[-.335,1]]);
      for(const z of [-.041,.039])sweep(housing,[rect(-.286,.215,lz+z,.023,.007,.002,2),rect(-.329,.226,lz+z,.016,.009,.002,2)]);
      bloc(lens,ly,lz,.024,.056,.005,[[-.334,1],[-.346,.97]]);
      if(!lo){const optic=part('prismes',16,[.56,.022,.027]);
        for(let j=0;j<9;j++){const z=lz+(j-4)*.0113+(r()-.5)*.0005;
          bloc(optic,ly,z,.018,.0043,.0021,[[-.346,.93],[-.348,1]],2);}
        const screw=part('fixations',1.125,[.19,.18,.17]);
        for(const z of [-.055,.055])for(const y of [.232,.278]){const R=[-.335,-.337].map(xx=>Array.from({length:10},(_,i)=>{const t=-i*Math.PI/5;return [xx,y+.0026*Math.cos(t),lz+z+.0026*Math.sin(t)];}));sweep(screw,R);}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
