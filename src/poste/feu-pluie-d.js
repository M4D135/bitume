(function(B){'use strict';B.poste=B.poste||{};
  // Feu arrière 110 mm, axe optique -x. Cotes en mètres, couleurs linéaires.
  const N='feu-pluie-d', T=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales angulaires, indépendantes pour chaque volume. Le repli à la
  // normale de face préserve les plis serrés des microprismes optiques.
  function mesh(p,v,f){const sums=v.map(()=>[0,0,0]), normals=[];
    for(const t of f){const n=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));normals.push(n);
      for(let j=0;j<3;j++){const a=sub(v[t[(j+1)%3]],v[t[j]]),b=sub(v[t[(j+2)%3]],v[t[j]]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));for(let k=0;k<3;k++)sums[t[j]][k]+=w*n[k];}}
    const ns=sums.map(unit);f.forEach((t,i)=>p.tri.push([...t.map(j=>v[j]),...t.map(j=>dot(ns[j],normals[i])>1e-5?ns[j]:normals[i])]));}
  // Section rectangulaire à coins arrondis dans yz, profils croissants en x.
  // Les chanfreins captent la lumière sans peindre de faux reflets.
  function profile(p,rings,cy,cz,n){const v=[],f=[];let m=0;
    for(const [x,w,h,r] of rings){const a=[];for(let k=0;k<4;k++)for(let j=0;j<=n;j++){
      const t=(k+j/n)*Math.PI/2,sz=k===0||k===3?1:-1,sy=k<2?1:-1;
      a.push([x,cy+sy*(h/2-r)+r*Math.sin(t),cz+sz*(w/2-r)+r*Math.cos(t)]);}
      m=a.length;v.push(...a);}
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<m;i++){const a=k*m+i,b=k*m+(i+1)%m;f.push([a,a+m,b+m],[a,b+m,b]);}
    const a=v.length,b=a+1,last=(rings.length-1)*m;v.push([rings[0][0],cy,cz],[rings.at(-1)[0],cy,cz]);
    for(let i=0;i<m;i++){const j=(i+1)%m;f.push([a,i,j],[b,last+j,last+i]);}mesh(p,v,f);}
  function box(p,x0,x1,y0,y1,z0,z1){const v=[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]];
    mesh(p,v,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);}
  // Patte pliée d'une seule épaisseur : pas de faces en double au pli.
  function bracket(p){const xy=[[.020,0],[.044,0],[.044,.004],[.025,.004],[.025,.044],[.020,.044]],v=[],f=[];
    for(const z of [-.026,.026])for(const [x,y] of xy)v.push([x,y,z]);
    const cap=[[0,1,2],[0,2,3],[0,3,5],[3,4,5]];
    for(const [a,b,c] of cap)f.push([a,c,b],[a+6,b+6,c+6]);
    for(let i=0;i<6;i++){const j=(i+1)%6;f.push([i,j,j+6],[i,j+6,i+6]);}mesh(p,v,f);}
  function screw(p,x0,x1,y,z,r,n){const v=[],f=[];for(const x of [x0,x1])for(let i=0;i<n;i++){const a=i*T/n;v.push([x,y+r*Math.sin(a),z+r*Math.cos(a)]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,i+n,j+n],[i,j+n,j]);}for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);mesh(p,v,f);}
  // Lentille monobloc : sillons horizontaux moulés, bombé transversal, bord
  // arrondi. Le dos fermé et la lèvre séparée évitent tout plan coplanaire.
  function optics(p,loin){const v=[],f=[],rows=loin?7:25,cols=loin?3:11,cy=.049;
    for(let i=0;i<rows;i++){const t=i/(rows-1),y=(t-.5)*.043;
      const dy=Math.max(0,Math.abs(y)-.0165),half=.045-.005+Math.sqrt(Math.max(0,.005**2-dy**2));
      const relief=loin?[0,.65,.1,1,.1,.65,0][i]:[0,.38,1,.52][i%4];
      for(let j=0;j<cols;j++){const u=2*j/(cols-1)-1,z=u*half;
        const env=Math.max(0,1-Math.pow(Math.abs(2*t-1),8))*Math.max(0,1-Math.pow(Math.abs(u),8));
        v.push([-.0137-.0018*(1-u*u)-.00135*relief*env-(loin?0:.00072*(j%2)*(0.35+.65*relief)*env),cy+y,z]);}}
    for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const a=i*cols+j,b=a+cols;f.push([a,a+1,b+1],[a,b+1,b]);}
    const edge=[];for(let j=0;j<cols;j++)edge.push(j);for(let i=1;i<rows;i++)edge.push(i*cols+cols-1);
    for(let j=cols-2;j>=0;j--)edge.push((rows-1)*cols+j);for(let i=rows-2;i>0;i--)edge.push(i*cols);
    const start=v.length,m=edge.length;for(const i of edge)v.push([-.0108,v[i][1],v[i][2]]);
    const center=v.length;v.push([-.0108,cy,0]);
    for(let i=0;i<m;i++){const j=(i+1)%m;f.push([edge[i],start+i,start+j],[edge[i],start+j,edge[j]],[center,start+j,start+i]);}mesh(p,v,f);}
  // Éclat minuscule triangulaire, volume fermé, sur la face arrière du support.
  function grain(p,x,y,z,w,h,ang){const ca=Math.cos(ang),sa=Math.sin(ang),v=[[x-.00015,y,z]];
    for(let i=0;i<3;i++){const t=i*T/3,u=w*Math.cos(t),q=h*Math.sin(t);v.push([x,y+u*sa+q*ca,z+u*ca-q*sa]);}
    mesh(p,v,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);}
  B.poste[N]={placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.065,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
    const p=(nom,mat,couleur)=>{const a={nom:'poste-'+N+'-'+nom,tri:[],mat,couleur,groupe:N};pieces.push(a);return a;};
    const n=loin?1:4,cy=.049;
    profile(p('boitier',7.375,[.018,.019,.020]),loin?[[ -.008,.108,.058,.005],[.003,.110,.060,.006],[.027,.100,.052,.005]]:
      [[-.008,.106,.056,.005],[-.005,.110,.060,.007],[.018,.108,.058,.006],[.027,.100,.052,.005]],cy,0,n);
    profile(p('joint',7.25,[.009,.008,.008]),[[-.010,.100,.050,.005],[-.007,.102,.052,.006]],cy,0,n);
    profile(p('cerclage-rouge',16,[.205,.013,.009]),[[-.013,.094,.047,.005],[-.009,.098,.049,.006]],cy,0,n);
    const lentille=p('lentille-striee',16,[.43,.017,.012]);optics(lentille,loin);
    const support=p('support',17,[.030,.031,.032]);
    bracket(support);
    const vis=p('fixations',1.125,[.29,.25,.21]);
    for(const z of [-.0505,.0505])screw(vis,-.0114,-.007,cy,z,.0025,loin?4:10);
    if(!loin){for(const z of [-.018,.018])screw(vis,.018,.021,.012,z,.0031,10);
      const slots=p('empreintes',7,[.014,.012,.010]);for(const z of [-.0505,.0505])box(slots,-.0116,-.0113,cy-.00034,cy+.00034,z-.00155,z+.00155);
      for(const z of [-.018,.018])box(slots,.0177,.0181,.0116,.0124,z-.0018,z+.0018);
      const poussiere=p('poussiere',18.125,[.105,.075,.047]);
      for(let i=0;i<16;i++){const z=(r()-.5)*.088,y=.0221+r()*.0015;grain(poussiere,-.00803,y,z,.00022+r()*.00046,.00012+r()*.0002,r()*T);}
      const traces=p('micro-rayures-lentille',17,[.25,.045,.030]);
      for(const [i,j] of [[3,1],[4,8],[6,1],[20,8],[21,2]]){
        const t=lentille.tri[2*(i*10+j)],a=t[0],b=t[1],c=t[2];
        const q=a.map((v,k)=>(v+b[k]+c[k])/3);
        grain(traces,q[0]+.00003,q[1],q[2],.00052+r()*.00045,.00007+r()*.00006,.15+r()*.6);}
      const usure=p('eclats-support',1.125,[.19,.16,.13]);
      for(let i=0;i<6;i++)grain(usure,.0199,.005+r()*.006,(r()-.5)*.045,.0007+r()*.0007,.00022+r()*.0003,r()*T);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
