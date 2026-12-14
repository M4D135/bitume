(function(B){'use strict';B.poste=B.poste||{};
  const NOM='disque-etrier-a', T=2*Math.PI, H=.14;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const pol=(r,a,z)=>[r*Math.cos(a),H+r*Math.sin(a),z];
  const angle=.20, ca=Math.cos(angle), sa=Math.sin(angle);
  const loc=(r,t,z)=>[r*ca-t*sa,H+r*sa+t*ca,z];
  function tri(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Profil fermé (rayon, z), arêtes franches axiales, lissage circonférentiel.
  function tour(p,profil,n,cx=0,cy=H,phase=0){
    for(let k=0;k<profil.length;k++){
      const [r,z]=profil[k],[s,w]=profil[(k+1)%profil.length];
      if(r===0&&s===0)continue;
      for(let j=0;j<n;j++){
        const a=phase+T*j/n,b=phase+T*((j+1)%n)/n;
        const v=(q,t,h)=>[cx+q*Math.cos(t),cy+q*Math.sin(t),h];
        const normal=t=>unit([(w-z)*Math.cos(t),(w-z)*Math.sin(t),r-s]);
        const A=v(r,a,z),B=v(r,b,z),C=v(s,b,w),D=v(s,a,w),na=normal(a),nb=normal(b);
        if(r===0)tri(p,A,C,D,na,nb,na);
        else if(s===0)tri(p,A,B,C,na,nb,nb);
        else quad(p,A,B,C,D,na,nb,nb,na);
      }
    }
  }
  // Polygone convexe dans le plan radial/tangent, extrusion chanfreinée.
  function bloc(p,contour,z0,z1,biseau=0){
    const n=contour.length,cr=contour.reduce((s,v)=>s+v[0],0)/n,ct=contour.reduce((s,v)=>s+v[1],0)/n;
    const rings=(biseau?[[z0,.90],[z0+biseau,1],[z1-biseau,1],[z1,.90]]:[[z0,1],[z1,1]])
      .map(([z,s])=>contour.map(([r,t])=>loc(cr+(r-cr)*s,ct+(t-ct)*s,z)));
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]);
    }
    const a=rings[0],b=rings[rings.length-1];
    for(let i=1;i<n-1;i++){tri(p,a[0],a[i+1],a[i]);tri(p,b[0],b[i],b[i+1]);}
  }
  // Deux pistes distinctes. Les perçages traversent chaque joue ; les saignées
  // sont des poches borgnes à fond géométrique, et non des décalques noirs.
  function joue(p,n,detail,sign,arriereSimple){
    const lo=.0065,hi=.013,rad=detail?[.072,.105,.14]:[.072,.14];
    const mir=v=>[v[0],v[1],sign*v[2]], f=(a,b,c,na,nb,nc)=>{
      if(sign===1)tri(p,a,b,c,na,nb,nc);
      else tri(p,mir(a),mir(c),mir(b),na&&mir(na),nc&&mir(nc),nb&&mir(nb));
    };
    const q=(a,b,c,d,na,nb,nc,nd)=>{f(a,b,c,na,nb,nc);f(a,c,d,na,nc,nd);};
    const at=(v,z)=>[v[0],v[1],z];
    for(let k=0;k<rad.length-1;k++)for(let i=0;i<n;i++){
      const a=T*i/n,b=T*((i+1)%n)/n,m=T*(i+.5)/n,r=rad[k],s=rad[k+1],u=(r+s)/2;
      const O=(detail?[pol(r,a,hi),pol(u,a,hi),pol(s,a,hi),pol(s,m,hi),pol(s,b,hi),pol(u,b,hi),pol(r,b,hi),pol(r,m,hi)]:
        [pol(r,a,hi),pol(s,a,hi),pol(s,b,hi),pol(r,b,hi)]);
      const fin=detail&&k===rad.length-2;
      if(fin){O.splice(3,0,pol(s,T*(i+.25)/n,hi));O.splice(5,0,pol(s,T*(i+.75)/n,hi));}
      const len=O.length, U=O.map(v=>at(v,lo));
      const groove=detail&&(i+3*k)%4===0, blind=groove&&!arriereSimple;
      const ac=m+(detail?(k?-.055:.055):0), C=pol(u,ac,hi);
      if(arriereSimple){for(let j=1;j<len-1;j++){f(O[0],O[j],O[j+1]);f(U[0],U[j+1],U[j]);}}
      else{
        const phi=ac+(blind?.37:0),c=Math.cos(phi),d=Math.sin(phi),rx=blind?.0115:.0044,ry=blind?.0021:.0044;
        const I=O.map(v=>{const x=v[0]-C[0],y=v[1]-C[1],t=Math.atan2(-d*x+c*y,c*x+d*y);return [C[0]+rx*Math.cos(t)*c-ry*Math.sin(t)*d,C[1]+rx*Math.cos(t)*d+ry*Math.sin(t)*c,hi];});
        const L=I.map(v=>at(v,blind?hi-.0012:lo));
        const inward=I.map((v,j)=>{const a=sub(v,I[(j+len-1)%len]),b=sub(I[(j+1)%len],v);return unit(add(unit([-a[1],a[0],0]),unit([-b[1],b[0],0])));});
        for(let j=0;j<len;j++){
          const l=(j+1)%len;q(O[j],O[l],I[l],I[j]);
          q(I[j],I[l],L[l],L[j],inward[j],inward[l],inward[l],inward[j]);
          if(blind){f(at(C,hi-.0032),L[j],L[l]);f(at(C,lo),U[l],U[j]);}
          else q(U[j],L[j],L[l],U[l]);
        }
      }
      // Parois uniquement sur les deux bords physiques de la couronne.
      const bord=(j,l)=>{const a=O[j],b=O[l],outer=k===rad.length-2&&(detail?j>=2&&j<=5:j===1);
        const nrm=v=>unit([(outer?1:-1)*v[0],(outer?1:-1)*(v[1]-H),0]);q(U[j],U[l],b,a,nrm(a),nrm(b),nrm(b),nrm(a));};
      if(k===rad.length-2){if(detail){for(let j=2;j<6;j++)bord(j,j+1);}else bord(1,2);}
      if(k===0){if(detail){bord(6,7);bord(7,0);}else bord(3,0);}
    }
  }
  // Ailettes courbes au centre du disque, indépendantes de la piste.
  function ailette(p,a,detail){
    const outline=detail?[[.078,-.055],[.105,-.017],[.137,.085],[.137,.108],[.105,.016],[.078,-.015]]:
      [[.078,-.055],[.137,.085],[.137,.12],[.078,-.005]];
    const rings=[-.0065,.0065].map(z=>outline.map(([r,t])=>pol(r,a+t,z))), n=outline.length;
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[0][i],rings[0][j],rings[1][j],rings[1][i]);}
    // La forme détaillée est deux bandes adjacentes, sans triangle croisé.
    const fs=detail?[[0,1,4],[0,4,5],[1,2,3],[1,3,4]]:[[0,1,2],[0,2,3]];
    for(const [a,b,c] of fs){tri(p,rings[1][a],rings[1][b],rings[1][c]);tri(p,rings[0][a],rings[0][c],rings[0][b]);}
  }
  function tube(p,points,r,n){
    const normals=[],rings=[];
    for(let i=0;i<points.length;i++){
      const w=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
      const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0])),v=cross(w,u);
      const ns=Array.from({length:n},(_,j)=>add(mul(u,Math.cos(T*j/n)),mul(v,Math.sin(T*j/n))));
      normals.push(ns);rings.push(ns.map(q=>add(points[i],mul(q,r))));
    }
    for(let i=0;i<points.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=normals[i],b=normals[i+1];quad(p,rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],a[j],a[k],b[k],b[j]);
    }
    const last=points.length-1;
    for(let j=1;j<n-1;j++){tri(p,rings[0][0],rings[0][j+1],rings[0][j]);tri(p,rings[last][0],rings[last][j],rings[last][j+1]);}
    return {rings,normals};
  }
  const rect=(r,s,t,u)=>[[r,t],[s,t],[s,u],[r,u]];
  B.poste[NOM]={placement:{recul:[0,0],pas:.4,souplesse:0,rayon:.20,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},detail=o.niveau!==1, pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const disque=piece('pistes-percees',1.125,[.30,.285,.265]);
    joue(disque,detail?12:8,detail,1,false);joue(disque,detail?12:8,detail,-1,!detail);
    const vent=piece('ailettes',1.125,[.13,.12,.105]);for(let i=0;i<(detail?10:6);i++)ailette(vent,T*i/(detail?10:6),detail);
    const moyeu=piece('bol',1.125,[.17,.155,.135]);
    tour(moyeu,detail?[[.031,-.018],[.060,-.018],[.073,-.010],[.073,.006],[.060,.010],[.056,.025],[.031,.025]]:[[.031,-.018],[.073,-.010],[.073,.006],[.056,.025],[.031,.025]],detail?20:8);
    if(detail){const fix=piece('fixations',1.25,[.32,.30,.27]);for(let i=0;i<4;i++){const a=T*i/4+.2,c=pol(.044,a,0);tour(fix,[[0,.025],[.006,.025],[.006,.030],[0,.030]],6,c[0],c[1],a);}}
    const or=piece('etrier-forge',1.125,[.43,.235,.061]);
    const contour=detail?[[.105,-.035],[.110,-.047],[.120,-.054],[.142,-.054],[.153,-.046],[.164,-.024],[.166,.024],[.153,.046],[.142,.054],[.120,.054],[.110,.047],[.105,.035]]:
      [[.105,-.04],[.135,-.054],[.164,-.035],[.164,.035],[.135,.054],[.105,.04]];
    bloc(or,contour,.018,.039,detail?.003:0);bloc(or,contour,-.039,-.018,detail?.003:0);
    for(const t of [-.032,.032])bloc(or,rect(.149,.161,t-.012,t+.012),-.018,.018,detail?.002:0);
    const piston=piece('quatre-pistons',1.125,[.34,.182,.047]);
    for(const z of [-1,1])for(const t of [-.027,.027]){
      const c=loc(.130,t,0);const prof=detail?[[0,.039],[.019,.039],[.019,.044],[.015,.048],[0,.048]]:[[0,.039],[.018,.039],[.016,.046],[0,.046]];
      tour(piston,z>0?prof:prof.map(([r,h])=>[r,-h]).reverse(),detail?10:5,c[0],c[1]);
    }
    const plaquettes=piece('plaquettes',7,[.047,.039,.030]);for(const z of [-1,1])bloc(plaquettes,rect(.104,.137,-.043,.043),z>0?.014:-.018,z>0?.018:-.014);
    const cable=piece('durite',7,[.037,.041,.045]);
    const pts=[],steps=detail?12:4;
    for(let i=0;i<=steps;i++){const t=i/steps,u=1-t;pts.push(loc(.158*u*u*u+3*.192*u*u*t+3*.132*u*t*t+.060*t*t*t,.038*u*u*u+3*.066*u*u*t+3*.138*u*t*t+.158*t*t*t,-.033-.019*t));}
    const section=tube(cable,pts,.004,detail?8:5);
    if(detail){const braid=piece('tresse-inox',1.125,[.22,.21,.19]);
      for(let strand=0;strand<2;strand++){
        const line=[];for(let i=0;i<=steps*2;i++){const k=Math.min(steps-1,i>>1),t=i/2-k,j=(strand*4+(strand?-i:i)+8*steps)%8;const c=add(mul(pts[k],1-t),mul(pts[k+1],t));const n=unit(add(mul(section.normals[k][j],1-t),mul(section.normals[k+1][j],t)));line.push(add(c,mul(n,.00375)));}tube(braid,line,.00090,3);
      }
      const raccord=piece('raccord',1.25,[.32,.28,.22]);tube(raccord,[pts[0],add(pts[0],mul(unit(sub(pts[1],pts[0])),.011))],.006,6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
