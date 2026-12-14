(function(B){'use strict';B.poste=B.poste||{};
  const NOM='siege-baquet-d', PI=Math.PI, TAU=2*PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Courbe de profil : nez, assise, sacrum, lombaires, épaules. x avant.
  const profil=[[0,.33,.079,.215,.095,0],[.15,.20,.060,.228,.13,.008],
    [.31,-.03,.059,.224,.155,.026],[.45,-.22,.101,.205,.135,.075],
    [.56,-.30,.22,.192,.075,.14],[.68,-.34,.40,.205,.025,.13],
    [.80,-.40,.61,.255,.005,.12],[.88,-.43,.73,.265,0,.10],[1,-.48,.86,.205,0,.04]];
  function station(t){t=clamp(t,0,1);let i=0;while(i<profil.length-2&&t>profil[i+1][0])i++;
    const a=profil[i],b=profil[i+1],p=profil[Math.max(0,i-1)],q=profil[Math.min(profil.length-1,i+2)];
    const d=b[0]-a[0],v=(t-a[0])/d,v2=v*v,v3=v2*v;
    return a.slice(1).map((x,j)=>{j++;const m=(b[j]-p[j])/(b[0]-p[0])*d,n=(q[j]-a[j])/(q[0]-a[0])*d;
      return (2*v3-3*v2+1)*x+(v3-2*v2+v)*m+(-2*v3+3*v2)*b[j]+(v3-v2)*n;});}
  function surface(t,u){const [x,y,w,h,r]=station(t),a=Math.abs(u),c=a**3.4;
    return [x+r*c,y+h*c-.048*Math.max(0,(t-.90)/.10)*a*a,w*u];}
  function normale(t,u){return unit(cross(sub(surface(Math.min(1,t+.0001),u),surface(Math.max(0,t-.0001),u)),
    sub(surface(t,Math.min(1,u+.0001)),surface(t,Math.max(-1,u-.0001)))));}
  const point=(t,u,d)=>add(surface(t,u),mul(normale(t,u),d));
  // Triangulation avec normales pondérées par angle, pli dur seulement si nécessaire.
  function mesh(p,V,F){const N=V.map(()=>[0,0,0]),faces=[];
    for(const f of F){const a=V[f[0]],b=V[f[1]],c=V[f[2]],n=unit(cross(sub(b,a),sub(c,a)));faces.push(n);
      for(let k=0;k<3;k++){const i=f[k],v=sub(V[f[(k+1)%3]],V[i]),w=sub(V[f[(k+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(v,w)),dot(v,w))));}}
    const normals=N.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    F.forEach((f,i)=>p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(normals[j],faces[i])>1e-5?normals[j]:faces[i])]));}
  // Deux nappes, couture périphérique et contours des trous réellement traversants.
  function plaque(p,ts,us,front,back,skip){const V=[],F=[],edges=new Map(),W=us.length,L=ts.length*W;
    for(const fn of [front,back])for(const t of ts)for(const u of us)V.push(fn(t,u));
    function face(a,b,c){F.push([a,b,c],[a+L,c+L,b+L]);for(const [i,j] of [[a,b],[b,c],[c,a]]){const k=Math.min(i,j)+','+Math.max(i,j);if(edges.has(k))edges.delete(k);else edges.set(k,[i,j]);}}
    for(let i=0;i<ts.length-1;i++)for(let j=0;j<W-1;j++){if(skip&&skip((ts[i]+ts[i+1])/2,(us[j]+us[j+1])/2))continue;
      const a=i*W+j,b=a+W;face(a,b,b+1);face(a,b+1,a+1);}
    for(const [a,b] of edges.values())F.push([b,a,a+L],[b,a+L,b+L]);mesh(p,V,F);}
  const lin=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  // Boudin tubulaire fermé le long d'un contour, axe local dans la surface.
  function tube(p,coords,r,k){const V=[],F=[],n=coords.length;
    for(let i=0;i<n;i++){const [t,u]=coords[i],c=point(t,u,-.004),prev=coords[(i+n-1)%n],next=coords[(i+1)%n];
      const tangent=unit(sub(point(...next,-.004),point(...prev,-.004))),a=unit(cross(tangent,normale(t,u))),b=cross(tangent,a);
      for(let j=0;j<k;j++){const v=TAU*j/k;V.push(add(c,add(mul(a,r*Math.cos(v)),mul(b,r*Math.sin(v)))));}}
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k,c=((i+1)%n)*k+j,d=((i+1)%n)*k+(j+1)%k;F.push([a,b,d],[a,d,c]);}mesh(p,V,F);}
  function contour(ts,us){const a=ts[0],b=ts.at(-1),l=us[0],r=us.at(-1);return [...ts.map(t=>[t,l]),...us.slice(1).map(u=>[b,u]),...ts.slice(0,-1).reverse().map(t=>[t,r]),...us.slice(1,-1).reverse().map(u=>[a,u])];}
  function coussin(p,t0,t1,u0,u1,nt,nu,h,phase,decal=0){const ts=lin(t0,t1,nt),us=lin(u0,u1,nu);
    const arrondi=(t,u)=>{const a=(t-t0)/(t1-t0),b=(u-u0)/(u1-u0),k=.065*Math.pow(Math.abs(2*a-1)*Math.abs(2*b-1),3);return [t+(t1-t0)*k*(1-2*a),u+(u1-u0)*k*(1-2*b)];};
    plaque(p,ts,us,(t,u)=>{const a=(t-t0)/(t1-t0),b=(u-u0)/(u1-u0),puff=Math.max(0,Math.sin(PI*a)*Math.sin(PI*b))**.58;
      const pli=.0015*Math.sin(phase+17*a+4*b)*Math.sin(PI*a)*Math.sin(PI*b);return point(...arrondi(t,u),.009+decal+h*puff+pli);},(t,u)=>point(...arrondi(t,u),-.004));}
  // Petit volume fermé aplati, utilisé pour pieds et éclats superficiels.
  function bloc(p,c,ex,ey,ez){const V=[];for(const z of [-1,1])for(const y of [-1,1])for(const x of [-1,1])V.push(add(c,add(mul(ex,x),add(mul(ey,y),mul(ez,z)))));
    mesh(p,V,[[0,2,3],[0,3,1],[4,5,7],[4,7,6],[0,1,5],[0,5,4],[2,6,7],[2,7,3],[0,4,6],[0,6,2],[1,3,7],[1,7,5]]);}
  function poser(p,t,u){const n=normale(t,u),o=point(t,u,.11),d=mul(n,-1);let distance=Infinity;
    for(const [a,b,c] of p.tri){const e=sub(b,a),f=sub(c,a),h=cross(d,f),det=dot(e,h);if(det<1e-10)continue;
      const v=sub(o,a),x=dot(v,h)/det,q=cross(v,e),y=dot(d,q)/det,z=dot(f,q)/det;
      if(x>=0&&y>=0&&x+y<=1&&z>=0&&z<distance)distance=z;}
    return Number.isFinite(distance)?add(o,mul(d,distance)):null;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.63,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
    function piece(n,mat,couleur){const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
    const coque=piece('coque-carbone',7.125,[.023,.025,.027]);
    const ts=loin?[0,.15,.31,.45,.56,.68,.82,.86,1]:[0,.075,.15,.23,.31,.38,.45,.505,.56,.62,.68,.74,.79,.82,.86,.89,.94,1];
    const us=loin?[-1,-.59,-.25,0,.25,.59,1]:[-1,-.85,-.71,-.59,-.42,-.25,0,.25,.42,.59,.71,.85,1];
    const trou=(t,u)=>t>.82&&t<.86&&Math.abs(u)>.25&&Math.abs(u)<.59;
    plaque(coque,ts,us,(t,u)=>point(t,u,0),(t,u)=>point(t,u,-.008),trou);
    const bord=piece('bord-roule',28,[.031,.029,.028]);tube(bord,contour(ts,us),loin?.009:.010,loin?3:6);
    if(!loin){const oeil=piece('oeillets-harnais',7.375,[.018,.019,.02]);for(const s of [-1,1]){
      const a=s<0?-.59:.25,b=s<0?-.25:.59;tube(oeil,contour([.82,.86],[a,(a+b)/2,b]),.006,6);}}
    const assise=piece('cuir-assise',28,[.030,.028,.026]),dossier=piece('cuir-dossier',28,[.026,.025,.024]);
    const cote=piece('cuir-bourrelets',28,[.036,.032,.029]);
    if(loin){coussin(assise,.025,.395,-.61,.61,2,2,.028,r()*TAU,.012);coussin(dossier,.41,.78,-.60,.60,3,2,.028,r()*TAU,.012);
      for(const s of [-1,1]){const a=s<0?-.96:.66,b=s<0?-.66:.96;coussin(cote,.035,.39,a,b,2,2,.031,s,.012);coussin(cote,.40,.76,a,b,2,2,.028,s,.012);}}
    else{const rangs=[[.025,.153],[.158,.278],[.283,.397],[.404,.503],[.507,.593],[.597,.683],[.687,.78]];
      rangs.forEach(([a,b],i)=>{for(const s of [-1,1])coussin(i<3?assise:dossier,a,b,s<0?-.61:.012,s<0?-.012:.61,3,4,i<3?.028:.024,r()*TAU);});
      for(const s of [-1,1]){const a=s<0?-.96:.65,b=s<0?-.65:.96;
        coussin(cote,.025,.39,a,b,6,4,.037,r()*TAU);coussin(cote,.40,.78,a,b,8,4,.032,r()*TAU);}
      coussin(dossier,.905,.98,-.52,.52,3,4,.017,r()*TAU);
      // Coutures et poussière ténues : volumes minuscules, aucun motif imprimé.
      const fil=piece('coutures-patinees',29.125,[.064,.057,.048]);
      const usure=piece('frottements',28,[.048,.042,.037]);
      for(const s of [-1,1])for(let i=0;i<15;i++){const t=.055+i*.047,u=s*.724;
        const n=normale(t,u),e=unit(sub(surface(t+.001,u),surface(t-.001,u))),w=cross(n,e);
        const c=poser(cote,t,u);if(c)bloc(fil,add(c,mul(n,.00028)),mul(e,.0024),mul(w,.00062),mul(n,.00065));}
      for(const s of [-1,1])for(let i=0;i<8;i++){const t=.09+r()*.29,u=s*(.90+r()*.035),n=normale(t,u),e=unit(sub(surface(t+.001,u),surface(t-.001,u))),w=cross(n,e);
        const c=poser(cote,t,u),a=.001+r()*.002,b=.0007+r()*.001;if(c)bloc(usure,add(c,mul(n,.00012)),mul(e,a),mul(w,b),mul(n,.00035));}
    }
    const rails=piece('ancrages',7,[.047,.048,.048]);for(const s of [-1,1])bloc(rails,[.015,.030,s*.087],[.135,0,0],[0,.030,0],[0,0,.014]);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
