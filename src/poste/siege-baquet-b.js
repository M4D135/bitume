(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='siege-baquet-b', PI=Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 410;}
  // Courbe sagittale, du bord sous les cuisses au haut du dossier.
  const profil=[[0,.37,.18,.232],[.16,.19,.114,.245],[.34,-.06,.105,.238],
    [.52,-.23,.25,.195],[.66,-.29,.48,.225],[.79,-.35,.67,.274],[.90,-.40,.80,.238],[1,-.42,.88,.188]];
  function courbe(t,k){let i=0;while(i<profil.length-2&&t>profil[i+1][0])i++;
    const a=profil[i],b=profil[i+1],p=profil[Math.max(0,i-1)],q=profil[Math.min(profil.length-1,i+2)];
    const d=b[0]-a[0],s=(t-a[0])/d,s2=s*s,s3=s2*s;
    const m=(b[k]-p[k])/(b[0]-p[0]),n=(q[k]-a[k])/(q[0]-a[0]);
    return (2*s3-3*s2+1)*a[k]+(s3-2*s2+s)*d*m+(-2*s3+3*s2)*b[k]+(s3-s2)*d*n;
  }
  // Surfaces fermées, normales moyennées par angle, pli franc seulement si nécessaire.
  function mesh(piece,p,f){const ns=p.map(()=>[0,0,0]),fn=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>p[i]),n=unit(cross(sub(b,a),sub(c,a)));fn.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const normals=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((ids,i)=>piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(normals[j],fn[i])>.035?normals[j]:fn[i])]));
  }
  function volume(piece,front,back,nt,nu,skip){const p=[],f=[],edges=new Map(),len=(nt+1)*(nu+1);
    for(const fn of [front,back])for(let i=0;i<=nt;i++)for(let j=0;j<=nu;j++)p.push(fn(i,j));
    function edge(a,b){const k=Math.min(a,b)+','+Math.max(a,b);if(edges.has(k))edges.delete(k);else edges.set(k,[a,b]);}
    for(let i=0;i<nt;i++)for(let j=0;j<nu;j++)if(!skip(i,j)){
      const a=i*(nu+1)+j,b=a+nu+1,c=b+1,d=a+1;
      f.push([a,b,c],[a,c,d],[a+len,c+len,b+len],[a+len,d+len,c+len]);
      edge(a,b);edge(b,c);edge(c,d);edge(d,a);
    }
    for(const [a,b] of edges.values())f.push([b,a,a+len],[b,a+len,b+len]);
    mesh(piece,p,f);return [...edges.values()].map(([a,b])=>[p[a],p[b]]);
  }
  function tube(piece,path,r,sides,closed){const p=[],f=[],n=path.length;
    for(let i=0;i<n;i++){const a=path[i],w=unit(sub(path[(i+1)%n],path[(i+n-1)%n]));
      const u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0])),v=cross(w,u);
      for(let j=0;j<sides;j++){const th=j*2*PI/sides;p.push(add(a,add(mul(u,r*Math.cos(th)),mul(v,r*Math.sin(th)))));}}
    for(let i=0;i<(closed?n:n-1);i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=((i+1)%n)*sides+(j+1)%sides,d=((i+1)%n)*sides+j;f.push([a,b,c],[a,c,d]);}
    if(!closed)for(let j=1;j<sides-1;j++)f.push([0,j+1,j],[(n-1)*sides,(n-1)*sides+j,(n-1)*sides+j+1]);
    mesh(piece,p,f);
  }
  const subdiv=(a,n)=>a.flatMap((v,i)=>i===a.length-1?[v]:Array.from({length:n},(_,j)=>v+(a[i+1]-v)*j/n));
  const ts=[0,.16,.34,.52,.66,.70,.765,.90,1],us=[-1,-.80,-.72,-.27,0,.27,.72,.80,1];
  B.poste[NOM]={placement:{recul:[0,0],pas:1.05,souplesse:0,rayon:.58,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const phase=((Math.imul(g^0x9e3779b9,0x85ebca6b)^Math.imul(g>>>16,0xc2b2ae35))>>>0)/4294967296*2*PI, biais=.0035*Math.sin(phase+.4),pieces=[];
    function piece(n,mat,couleur){const p={nom:'poste-'+NOM+'-'+n,mat,couleur,groupe:NOM,tri:[]};pieces.push(p);return p;}
    const carbone=piece('coque-carbone',7.125,[.024,.027,.030]), cuir=piece('capitonnage',28,[.025,.026,.028]),
      flanc=piece('bourrelets',28,[.028,.029,.031]), bord=piece('joncs',7.375,[.018,.019,.020]);
    const peau=(t,u)=>{const a=Math.abs(u),c= Math.pow(a,2.7),d=.089+.095*Math.sin(PI*t),r=.95+.05*Math.sin(4.6*t+.7);
      const w=courbe(t,3), asym=(biais+.002*Math.sin(11*t+phase))*u;
      const haut=Math.pow(t,6),front=Math.pow(1-t,6);
      return [courbe(t,1)+c*d*(.40+.74*t)-.018*haut*a*a+asym,
        courbe(t,2)+c*d*(1.55-1.11*t)-.035*haut*a*a+.008*front*a*a+asym*.7,
        w*u*r+(.004*Math.sin(6.7*t+.6)+biais)*a*a];};
    const normale=(t,u)=>unit(cross(sub(peau(clamp(t+.0001,0,1),u),peau(clamp(t-.0001,0,1),u)),
      sub(peau(t,clamp(u+.0001,-1,1)),peau(t,clamp(u-.0001,-1,1)))));
    const offset=(t,u,h)=>add(peau(t,u),mul(normale(t,u),h));
    const T=subdiv(ts,loin?1:2),U=subdiv(us,loin?1:2);
    const trou=(t,u)=>t>.70&&t<.765&&Math.abs(u)>.27&&Math.abs(u)<.72;
    // Les ouvertures ne sont pas des textures : parois de tranche et coque arrière.
    function coords(i,j){let t=T[i],u=U[j];const a=Math.abs(u),s=Math.sign(u);
      if(!loin&&(t===.70||t===.765)&&(a===.27||a===.72)){
        t+=(t===.70?1:-1)*.008;u+=s*(a===.27?1:-1)*.034;}
      return [t,u];}
    volume(carbone,(i,j)=>offset(...coords(i,j),0),(i,j)=>offset(...coords(i,j),-.007),T.length-1,U.length-1,
      (i,j)=>trou((T[i]+T[i+1])/2,(U[j]+U[j+1])/2));
    // Projection barycentrique sur les triangles de la coque : le cuir suit
    // aussi les facettes du LOD et non une autre approximation de la courbe.
    function support(t,u){let i=0,j=0;while(i<T.length-2&&t>T[i+1])i++;while(j<U.length-2&&u>U[j+1])j++;
      const a=(t-T[i])/(T[i+1]-T[i]),b=(u-U[j])/(U[j+1]-U[j]);
      const p=offset(...coords(i,j),0),q=offset(...coords(i+1,j+1),0);
      return a>=b?add(add(mul(p,1-a),mul(offset(...coords(i+1,j),0),a-b)),mul(q,b)):
        add(add(mul(p,1-b),mul(offset(...coords(i,j+1),0),b-a)),mul(q,a));}
    function coussin(p,t0,t1,u0,u1,h,nt,nu,phase2){
      const pos=(i,j,face)=>{const s=i/nt,v=j/nu,t=t0+(t1-t0)*s,u=u0+(u1-u0)*v;
        const e=Math.pow(Math.max(0,Math.sin(PI*s)*Math.sin(PI*v)),.60);
        const pli=1+.09*Math.sin(s*9.5+phase2)*Math.sin(v*5.2+.8);
        return add(support(t,u),mul(normale(t,u),face? .012+h*e*pli:.003));};
      volume(p,(i,j)=>pos(i,j,true),(i,j)=>pos(i,j,false),nt,nu,()=>false);
    }
    // Coussins distincts : rainures réelles entre les traversins, espace libre aux sangles.
    const pads=[[.016,.204,-.71,.70,.048],[.216,.397,-.71,.70,.045],
      [.409,.686,-.66,.65,.044],[.781,.974,-.68,.67,.041]];
    for(let i=0;i<pads.length;i++)coussin(cuir,...pads[i],loin?2:6,loin?2:8,phase+i*1.72);
    for(const s of [-1,1]){
      const u0=s<0?-.965:.69,u1=s<0?-.69:.965;
      coussin(flanc,.045+(s+1)*.004,.675-(s+1)*.005,u0,u1,.075+(s+1)*.0015,loin?4:10,loin?2:5,phase+s);
      if(!loin)coussin(flanc,.785,.948,u0,u1,.018,4,4,phase+s*2);
    }
    if(!loin){
      const path=[];for(let j=0;j<U.length;j++)path.push(offset(0,U[j],-.001));
      for(let i=1;i<T.length;i++)path.push(offset(T[i],1,-.001));
      for(let j=U.length-2;j>=0;j--)path.push(offset(1,U[j],-.001));
      for(let i=T.length-2;i>0;i--)path.push(offset(T[i],-1,-.001));
      tube(bord,path,.006,6,true);
      // Joncs fins autour des deux lumières de harnais, mêmes sommets que la découpe.
      for(const s of [-1,1]){const a=s<0?-.72:.27,b=s<0?-.27:.72,ia=U.indexOf(a),ib=U.indexOf(b),i0=T.indexOf(.70),i1=T.indexOf(.765),p=[];
        for(let j=ia;j<=ib;j++)p.push(offset(...coords(i0,j),-.001));
        for(let i=i0+1;i<=i1;i++)p.push(offset(...coords(i,ib),-.001));
        for(let j=ib-1;j>=ia;j--)p.push(offset(...coords(i1,j),-.001));
        for(let i=i1-1;i>i0;i--)p.push(offset(...coords(i,ia),-.001));
        tube(bord,p,.004,6,true);
      }
      const couture=piece('coutures',29.125,[.048,.046,.044]);
      for(const s of [-1,1])for(let k=0;k<15;k++){
        const t=.085+.037*k+.002*Math.sin(k*2.7+phase+s),u=s*(.757+.003*Math.sin(k*1.7));
        const point=(t,u)=>add(support(t,u),mul(normale(t,u),.012+(.075+(s+1)*.0015)*Math.pow(Math.max(0,Math.sin(PI*(t-(.045+(s+1)*.004))/(.675-(s+1)*.005-(.045+(s+1)*.004)))*Math.sin(PI*(Math.abs(u)-.69)/.275)),.60)* (1+.09*Math.sin((t-(.045+(s+1)*.004))/(.675-(s+1)*.005-(.045+(s+1)*.004))*9.5+phase+s)*Math.sin((s<0?(u+.965)/.275:(u-.69)/.275)*5.2+.8))+.0015));
        const p=[point(t,u),point(t+.010,u+s*.003)];
        // Petits points de fil, ouverts visuellement mais volumes clos.
        const a=p[0],b=p[1],w=unit(sub(b,a)),v=unit(cross(w,normale(t,u))),n=cross(w,v),r=.00065;
        const q=[add(a,mul(v,r)),add(a,mul(n,r)),add(a,mul(v,-r)),add(a,mul(n,-r)),
          add(b,mul(v,r)),add(b,mul(n,r)),add(b,mul(v,-r)),add(b,mul(n,-r))];
        mesh(couture,q,[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]);
      }
    }else{
      // LOD : les bords restent en relief, le carbone et les deux trous restent distincts.
      for(const s of [-1,1]){const a=s<0?-.72:.27,b=s<0?-.27:.72;
        tube(bord,[[.70,a],[.70,b],[.765,b],[.765,a]].map(([t,u])=>offset(t,u,-.001)),.004,4,true);}
    }
    // Translation commune : assise ancrée au sol, sans déformer le maillage.
    let ymin=Infinity;const vus=new Set();for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++){vus.add(tr[i]);ymin=Math.min(ymin,tr[i][1]);}
    for(const p of vus)p[1]-=ymin;
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
