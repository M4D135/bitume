(function(B){'use strict';B.poste=B.poste||{};
  // Double branche de triangle, portée entre axe des pivots et centre de rotule : 0,500 m.
  // x avant, y haut, z vers la roue. Les matières sont des indices FERRO ; RGB linéaire.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hash(x){x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;}
  function frame(w){const u=unit(cross(Math.abs(w[1])>.9?[0,0,1]:[0,1,0],w));return [u,cross(w,u)];}
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Normales lissées par angle, indépendamment pour chaque volume. Les faces sont
  // orientées par construction, y compris les faces internes des alésages.
  function mesh(p,pts,faces){
    const ns=pts.map(()=>[0,0,0]);
    for(const f of faces){
      const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){
        const i=f[j],a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const normals=ns.map(unit);
    for(const [a,b,c] of faces)tri(p,pts[a],pts[b],pts[c],normals[a],normals[b],normals[c]);
  }
  function sides(f,n,rings,closed){
    for(let k=0;k<(closed?rings:rings-1);k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%rings)*n+(j+1)%n,d=((k+1)%rings)*n+j;
      f.push([a,b,c],[a,c,d]);
    }
  }
  // Section profilée : nez arrondi, fuite mince mais non nulle ; renflements
  // aux emmanchements. Les deux longerons rejoignent le même oeil extérieur.
  function arm(p,a,b,n,loin,variation){
    const w=unit(sub(b,a)),[u,v]=frame(w),pts=[],f=[];
    const stations=loin?[[0,.017,.010],[.52,.023,.009],[1,.014,.010]]:
      [[0,.017,.010],[.08,.022,.012],[.20,.023,.010],[.48,.023,.009],[.73,.021,.009],[.90,.018,.010],[1,.014,.010]];
    for(const [t,chord,thick] of stations){
      const centre=add(mix(a,b,t),mul(v,.003*Math.sin(Math.PI*t)*variation));
      for(let j=0;j<n;j++){
        const q=j*TAU/n,c=Math.cos(q),s=Math.sin(q);
        pts.push(add(centre,add(mul(u,chord*c),mul(v,thick*s*(.77+.23*c)))));
      }
    }
    sides(f,n,stations.length,false);mesh(p,pts,f);
    const last=(stations.length-1)*n,neg=mul(w,-1);
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      tri(p,a,pts[k],pts[j],neg,neg,neg);
      tri(p,b,pts[last+j],pts[last+k],w,w,w);
    }
  }
  // Profil axial fermé d'un anneau (rayon, position axiale), sans disque
  // masquant l'alésage. La normale interne regarde bien vers le vide.
  function ring(p,centre,w,n,profile){
    const [u,v]=frame(w),pts=[],f=[];
    for(const [r,h] of profile)for(let j=0;j<n;j++){
      const q=j*TAU/n;
      pts.push(add(add(centre,mul(w,h)),add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q)))));
    }
    sides(f,n,profile.length,true);mesh(p,pts,f);
  }
  function sphere(p,c,r,n,m){
    const pts=[],f=[];
    for(let k=1;k<m;k++){
      const t=-Math.PI/2+k*Math.PI/m;
      for(let j=0;j<n;j++){
        const q=j*TAU/n;pts.push(add(c,[r*Math.cos(t)*Math.cos(q),r*Math.sin(t),-r*Math.cos(t)*Math.sin(q)]));
      }
    }
    sides(f,n,m-1,false);
    const bot=pts.length,top=bot+1,last=(m-2)*n;
    pts.push(add(c,[0,-r,0]),add(c,[0,r,0]));
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([bot,k,j],[top,last+j,last+k]);}
    const normals=pts.map(a=>unit(sub(a,c)));
    for(const [a,b,d] of f)tri(p,pts[a],pts[b],pts[d],normals[a],normals[b],normals[d]);
  }
  function stud(p,c,n,rings){
    const pts=[],f=[];
    for(const [r,h] of rings)for(let j=0;j<n;j++){
      const q=j*TAU/n;pts.push(add(c,[r*Math.cos(q),h,-r*Math.sin(q)]));
    }
    sides(f,n,rings.length,false);mesh(p,pts,f);
    const a=add(c,[0,rings[0][1],0]),b=add(c,[0,rings.at(-1)[1],0]),last=(rings.length-1)*n;
    for(let j=0;j<n;j++){const k=(j+1)%n;tri(p,a,pts[k],pts[j],[0,-1,0],[0,-1,0],[0,-1,0]);tri(p,b,pts[last+j],pts[last+k],[0,1,0],[0,1,0],[0,1,0]);}
  }
  const placement={recul:[0,0],pas:.65,souplesse:0,rayon:.58,raccord:0};
  B.poste['biax-carbone']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-biax-carbone-'+nom,tri:[],mat,couleur,groupe:'biax-carbone'};pieces.push(p);return p;};
    const teinte=.015+hash(g)*.005;
    const carbone=piece('bras-tresses',7.125,[teinte,teinte*1.03,teinte*1.08]);
    const axes=piece('paliers-carbone',7.125,[teinte*.88,teinte*.91,teinte*.96]);
    const metal=piece('cuvette',1.125,[.18,.19,.205]);
    const boule=piece('mono-boule',1.25,[.32,.34,.36]);
    const pivot=piece('axe-rotule',1.125,[.21,.22,.23]);
    const c=[0,.031,.5];
    for(const signe of [-1,1]){
      const a=[signe*.148,.031,0],b=[signe*.022,.031,.476];
      arm(carbone,add(a,[0,0,.009]),b,loin?6:20,loin,hash(g^(signe<0?149:503))-.5);
      ring(axes,a,[1,0,0],loin?8:20,loin?[[.014,-.025],[.031,-.025],[.031,.025],[.014,.025]]:
        [[.014,-.026],[.027,-.026],[.031,-.021],[.031,.021],[.027,.026],[.014,.026],[.012,.022],[.012,-.022]]);
      if(!loin)ring(metal,a,[1,0,0],16,[[.008,-.029],[.013,-.029],[.013,.029],[.008,.029]]);
    }
    const oeil=piece('oeil-carbone',7.125,[teinte*.92,teinte*.95,teinte]);
    ring(oeil,c,[0,1,0],loin?6:20,loin?[[.027,-.012],[.035,-.012],[.035,.012],[.027,.012]]:
      [[.027,-.012],[.032,-.012],[.036,-.008],[.036,.008],[.032,.012],[.027,.012]]);
    ring(metal,c,[0,1,0],loin?6:20,loin?[[.022,-.011],[.028,-.011],[.028,.013],[.022,.013]]:
      [[.023,-.014],[.027,-.014],[.029,-.010],[.029,.013],[.027,.015],[.023,.015],[.0215,.009],[.0215,-.009]]);
    if(!loin){const liner=piece('bague-rotule',7.375,[.028,.030,.032]);ring(liner,c,[0,1,0],20,[[.021,-.007],[.023,-.007],[.023,.008],[.021,.008]]);}
    sphere(boule,c,.022,loin?6:20,loin?3:8);
    stud(pivot,c,loin?6:16,loin?[[.010,.012],[.008,.040]]:[[.011,.012],[.012,.019],[.008,.027],[.008,.041],[.0065,.043]]);
    if(!loin){
      // Ecrou de retenue six pans : les chanfreins restent lisibles en gros plan.
      const ecrou=piece('ecrou-six-pans',1.125,[.24,.25,.26]);
      ring(ecrou,c,[0,1,0],6,[[.0078,.030],[.010,.030],[.012,.032],[.012,.038],[.010,.040],[.0078,.040]]);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
