(function(B){'use strict';B.poste=B.poste||{};
  // Axe de roue z, face visible +z ; centre à 180 mm du sol.
  const T=2*Math.PI, R=.18;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const point=(r,a,z)=>[r*Math.cos(a),R+r*Math.sin(a),z];
  function triangle(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,...[na,nb,nc].map(v=>dot(n,v)>1e-8?v:n)]);
  }
  // Révolution d'un profil fermé (rayon, z). Les plis aigus restent francs,
  // les chanfreins et cylindres partagent leurs normales analytiques.
  function couronne(p,profil,N,phase=0,facettes=false){
    const M=profil.length;
    const ns=profil.map(([r,z],j)=>{const [s,t]=profil[(j+1)%M];return unit([t-z,r-s]);});
    const lisser=(j,k)=>dot(ns[j],ns[k])>.20?unit(add(ns[j],ns[k])):ns[j];
    const pts=Array.from({length:N},(_,i)=>profil.map(([r,z])=>point(r,phase+i*T/N,z)));
    for(let i=0;i<N;i++){
      const k=(i+1)%N, a=phase+i*T/N,b=phase+(i+1)*T/N;
      const normale=(n,t)=>[n[0]*Math.cos(t),n[0]*Math.sin(t),n[1]];
      for(let j=0;j<M;j++){
        const l=(j+1)%M, u=lisser(j,(j+M-1)%M),v=lisser(j,l);
        const aa=facettes?(a+b)/2:a,bb=facettes?(a+b)/2:b;
        const A=pts[i][j],C=pts[k][l],D=pts[i][l],E=pts[k][j];
        const nA=normale(u,aa),nE=normale(u,bb),nC=normale(v,bb),nD=normale(v,aa);
        triangle(p,A,E,C,nA,nE,nC);triangle(p,A,C,D,nA,nC,nD);
      }
    }
  }
  // Extrusion radiale à sections chanfreinées. Les caps sont distincts afin
  // de ne pas rabattre les normales des surfaces visibles.
  function rayon(p,angle,sections,forme){
    const u=[Math.cos(angle),Math.sin(angle),0],v=[-u[1],u[0],0];
    const P=sections.map(([r,t,z,w,h])=>forme.map(([a,b])=>[
      r*u[0]+(t+a*w)*v[0],R+r*u[1]+(t+a*w)*v[1],z+b*h]));
    const m=forme.length, n=P.length, faces=[], normals=P.flat().map(()=>[0,0,0]);
    const pts=P.flat();
    for(let k=0;k<n-1;k++)for(let j=0;j<m;j++){
      const a=k*m+j,b=k*m+(j+1)%m,c=b+m,d=a+m;
      faces.push([a,b,c],[a,c,d]);
    }
    for(const f of faces){
      const normal=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]));
      for(const i of f)normals[i]=add(normals[i],normal);
    }
    const l=normals.map(unit);
    for(const [a,b,c] of faces)triangle(p,pts[a],pts[b],pts[c],l[a],l[b],l[c]);
    const bas=u.map(x=>-x), haut=u;
    for(let j=1;j<m-1;j++){
      triangle(p,P[0][0],P[0][j+1],P[0][j],bas,bas,bas);
      triangle(p,P[n-1][0],P[n-1][j],P[n-1][j+1],haut,haut,haut);
    }
  }
  function phaseDe(graine){
    let h=46;
    if(typeof graine==='number'&&Number.isFinite(graine))h=graine>>>0;
    else if(typeof graine==='string'){h=2166136261;for(let i=0;i<graine.length;i++)h=Math.imul(h^graine.charCodeAt(i),16777619)>>>0;}
    return ((Math.imul(h^h>>>16,0x45d9f3b)>>>0)/4294967296-.5)*.11;
  }
  B.poste['jante-sombre-e']={placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.18,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,phase=phaseDe(o.graine),pieces=[];
    function piece(nom,mat,couleur){const p={nom:'poste-jante-sombre-e-'+nom,tri:[],mat,couleur,groupe:'jante-sombre-e'};pieces.push(p);return p;}
    // Lèvres de talon et fût : diamètre nominal 360 mm, largeur 260 mm.
    const fut=piece('fut',1.125,[.052,.054,.058]);
    couronne(fut,loin?[[.18,-.13],[.18,.120],[.167,.13],[.158,-.13]]:
      [[.176,-.13],[.18,-.126],[.18,-.116],[.173,-.111],[.173,.102],[.18,.108],[.18,.125],[.176,.13],[.170,.13],[.166,.127],[.166,.121],[.162,.118],[.162,.112],[.166,.105],[.154,.091],[.153,-.093],[.164,-.109],[.164,-.13]],loin?20:48);
    const branches=piece('branches',1.125,[.057,.060,.065]);
    const rectangle=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const chanfrein=[[-.76,-1],[.76,-1],[1,0],[.76,1],[-.76,1],[-1,0]];
    for(let i=0;i<5;i++)for(const s of [-1,1]){
      const a=phase+i*T/5;
      rayon(branches,a,loin?[[.043,s*.009,.021,.0075,.012],[.165,s*.027,.039,.010,.010]]:
        [[.041,s*.009,.020,.0085,.014],[.096,s*.014,.029,.0068,.009],[.165,s*.029,.042,.011,.011]],loin?rectangle:chanfrein);
    }
    const moyeu=piece('moyeu',1.125,[.041,.044,.049]);
    couronne(moyeu,loin?[[.050,-.040],[.050,.051],[.014,.051],[.014,-.040]]:
      [[.046,-.040],[.050,-.036],[.050,.038],[.046,.050],[.018,.053],[.014,.049],[.014,-.040]],loin?8:20,phase);
    const ecrou=piece('ecrou',1.25,[.38,.215,.041]);
    couronne(ecrou,loin?[[.028,.051],[.028,.075],[.013,.075],[.013,.051]]:
      [[.025,.051],[.029,.055],[.029,.072],[.024,.077],[.013,.077],[.013,.051]],6,phase,true);
    const valve=piece('valve',1.125,[.16,.145,.12]);
    const f=Array.from({length:loin?3:8},(_,i)=>[Math.cos(i*T/(loin?3:8)),Math.sin(i*T/(loin?3:8))]);
    rayon(valve,phase+T*.13,loin?[[.150,0,.108,.003,.003],[.169,0,.108,.003,.003]]:
      [[.149,0,.108,.0034,.0034],[.155,0,.108,.0034,.0034],[.168,0,.108,.0026,.0026]],f);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
