(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='pare-brise-fume-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function hasard(g,i){
    let x=(g^Math.imul(i+1,0x9e3779b1))>>>0;
    x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  // Normales par angle de sommet, indépendantes aux plis et aux bouchons.
  // Le sens des faces est défini par les profils, y compris dans les concavités.
  function mesh(piece,p,faces){
    const sums=new Map(), normals=[];
    for(const [a,b,c,g] of faces){
      const ids=[a,b,c], n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      normals.push(n);
      for(let k=0;k<3;k++){
        const i=ids[k],u=sub(p[ids[(k+1)%3]],p[i]),v=sub(p[ids[(k+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),key=i+':'+g;
        sums.set(key,add(sums.get(key)||[0,0,0],mul(n,angle)));
      }
    }
    for(let i=0;i<faces.length;i++){
      const [a,b,c,g]=faces[i],f=normals[i],ids=[a,b,c];
      const ns=ids.map(j=>{const n=unit(sums.get(j+':'+g));return dot(n,f)>1e-8?n:f;});
      piece.tri.push([p[a],p[b],p[c],...ns]);
    }
  }
  // t=-1/+1 : retours latéraux ; t=0 : nez du cockpit.
  function courbe(t,haut){
    const a=t*Math.PI/2,rx=haut?.220:.280,rz=haut?.270:.266;
    const x=-.130+rx*Math.cos(a);
    const y=haut?.1365-.121*Math.pow(Math.abs(t),2.6):.0085;
    return {p:[x,y,rz*Math.sin(a)],n:unit([rz*Math.cos(a),0,rx*Math.sin(a)])};
  }
  // Profil antihoraire (radial extérieur, hauteur). Balayage d'un volume
  // fermé, sans doubles surfaces coplanaires, avec épaisseur réelle.
  function balayage(piece,n,k,point,lisse){
    const p=[],f=[];
    for(let i=0;i<=n;i++)for(let j=0;j<k;j++)p.push(point(2*i/n-1,j));
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k,c=b+k,d=a+k,g=lisse?0:j;
      f.push([a,b,c,g],[a,c,d,g]);
    }
    for(let j=1;j<k-1;j++)f.push([0,j+1,j,k],[n*k,n*k+j,n*k+j+1,k+1]);
    mesh(piece,p,f);
  }
  function pointVitre(t,j){
    const h=j===1||j===2,c=courbe(t,h);
    return add(c.p,mul(c.n,j<2?.0019:-.0019));
  }
  function vitrage(piece,n){balayage(piece,n,4,pointVitre,false);}
  function bourrelet(piece,n,k,haut){
    balayage(piece,n,k,(t,j)=>{
      const c=courbe(t,haut),a=j*TAU/k;
      const r=haut?.005:.008,ry=haut?.0035:.006;
      const p=add(c.p,mul(c.n,r*Math.cos(a)));
      p[1]=(haut?c.p[1]:.006)+ry*Math.sin(a);
      return p;
    },true);
  }
  // Vis à tête bombée et empreinte hexagonale réellement creusée. Les
  // sept axes suivent la pente du vitrage, pas la seule horizontale.
  function vis(piece,t,phase,loin,nSeg){
    const b=courbe(t,false),h=courbe(t,true),y=.0175+.0035*(1-Math.abs(t));
    const q=(y-b.p[1])/(h.p[1]-b.p[1]),n=unit(mix(b.n,h.n,q));
    const axe=unit([n[0],-dot(n,sub(h.p,b.p))/(h.p[1]-b.p[1]),n[2]]);
    // Ancrage sur le triangle réel du LOD, y compris entre deux méridiens.
    const s=(t+1)*nSeg/2,i=Math.floor(s),u0=s-i;
    const t0=2*i/nSeg-1,t1=2*(i+1)/nSeg-1;
    const a=pointVitre(t0,0),b0=pointVitre(t0,1),c0=pointVitre(t1,1),d=pointVitre(t1,0);
    let c;
    if(y<=a[1]+u0*(c0[1]-a[1])){
      const v0=(y-a[1])/(c0[1]-a[1]);
      c=add(add(mul(a,1-u0),mul(c0,v0)),mul(d,u0-v0));
    }else{
      const v0=(y-a[1]-u0*(c0[1]-b0[1]))/(b0[1]-a[1]);
      c=add(add(mul(a,1-v0),mul(b0,v0-u0)),mul(c0,u0));
    }
    const u=unit(cross([0,1,0],axe)),v=cross(axe,u),k=loin?6:12;
    const profil=loin?[[.0033,-.0005],[.0036,.0017]]:
      [[.00335,-.0006],[.0040,.0007],[.00345,.0022],[.00185,.0022],[.00185,.00025]];
    const p=[],f=[];
    for(let j=0;j<profil.length;j++)for(let i=0;i<k;i++){
      const a=phase+i*TAU/k;
      const r=profil[j][0]*(j>=3&&i%2?Math.cos(Math.PI/6):1);
      p.push(add(add(c,mul(axe,profil[j][1])),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
    }
    for(let j=0;j<profil.length-1;j++)for(let i=0;i<k;i++){
      const a=j*k+i,b=j*k+(i+1)%k;
      // Flanc arrondi ; face de la tête et paroi de l'empreinte séparées.
      const g=j<2?0:j;
      f.push([a,b,b+k,g],[a,b+k,a+k,g]);
    }
    const fin=(profil.length-1)*k;
    for(let i=1;i<k-1;i++)f.push([0,i+1,i,10]);
    if(loin){for(let i=1;i<k-1;i++)f.push([fin,fin+i,fin+i+1,11]);}
    else{
      // Les milieux des six arêtes de l'hexagone sont colinéaires : le
      // fond de l'empreinte utilise un centre pour éviter les faces nulles.
      const centre=p.length;p.push(add(c,mul(axe,profil[profil.length-1][1])));
      for(let i=0;i<k;i++)f.push([centre,fin+i,fin+(i+1)%k,11]);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.60,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const pieces=[],p=(nom,mat,couleur)=>{
        const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;
      };
      const n=loin?8:32,k=loin?4:8;
      // Polycarbonate fumé brun-gris, rendu par laque faute d'alpha dans le contrat.
      vitrage(p('vitrage',16,[.034,.031,.029]),n);
      bourrelet(p('chant-poli',16,[.067,.057,.046]),n,k,true);
      bourrelet(p('joint',7.25,[.018,.016,.014]),n,k,false);
      const fixation=p('sept-vis',1.125,[.130,.120,.105]),g=seed(o.graine);
      for(let i=0;i<7;i++)vis(fixation,(i-3)*.28,TAU*hasard(g,i),loin,n);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
