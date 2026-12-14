(function(B){'use strict';B.poste=B.poste||{};
  // Instrument de tableau de bord, regard depuis -x. Cotes en metres.
  const NOM='petit-cadran-b', TAU=2*Math.PI, CY=.0275;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 403;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function creer(o){
    o=o&&typeof o==='object'?o:{};
    const loin=o.niveau===1,r=rng(seed(o.graine)),phase=r()*TAU,phase2=r()*TAU;
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    // Outil de revolution autour de x. Le faux-rond est continu et submillimetrique,
    // commun aux bagues : pas d'alternance de bosses ni de facettes decoratives.
    function forme(a){const s=Math.sin(a),c=Math.cos(a),q=.004*Math.sin(3*a+phase)+.0018*Math.cos(5*a+phase2);
      const dq=.012*Math.cos(3*a+phase)-.009*Math.sin(5*a+phase2);
      const f=1+s*s*q,df=2*s*c*q+s*s*dq;
      return {y:f*c,z:f*s,ny:df*s+f*c,nz:f*s-df*c};}
    function lathe(p,profil,n,ferme,ovalise=true){
      const k=profil.length,ns=ferme?k:k-1;
      const formes=Array.from({length:n},(_,i)=>ovalise?forme(i*TAU/n):{y:Math.cos(i*TAU/n),z:Math.sin(i*TAU/n),ny:Math.cos(i*TAU/n),nz:Math.sin(i*TAU/n)});
      const pts=profil.map(([x,rad])=>formes.map(f=>[x,CY+rad*f.y,rad*f.z]));
      const dirs=Array.from({length:ns},(_,j)=>{const a=profil[j],b=profil[(j+1)%k];return unit([b[1]-a[1],a[0]-b[0]]);});
      // Arêtes de portée nettes, chanfreins et couronnes lissés.
      function bord(j,autre){const d=dirs[j],e=dirs[autre];return e&&dot(d,e)>.48?unit([d[0]+e[0],d[1]+e[1]]):d;}
      function normale(d,f,rad){if(rad===0)return [Math.sign(d[0]),0,0];
        const l=Math.hypot(f.ny,f.nz),ny=f.ny/l,nz=f.nz/l;
        return unit([d[0]*(f.y*ny+f.z*nz),d[1]*ny,d[1]*nz]);}
      for(let j=0;j<ns;j++){
        const h=(j+1)%k,ra=profil[j][1],rb=profil[h][1];if(!ra&&!rb)continue;
        const d0=ra?bord(j,ferme?(j+ns-1)%ns:j-1):dirs[j];
        const d1=rb?bord(j,ferme?(j+1)%ns:j+1):dirs[j];
        const na=formes.map(f=>normale(d0,f,ra)),nb=formes.map(f=>normale(d1,f,rb));
        for(let i=0;i<n;i++){const m=(i+1)%n,A=pts[j][i],B=pts[h][i],C=pts[h][m],D=pts[j][m];
          if(rb)p.tri.push([A,B,C,na[i],nb[i],nb[m]]);
          if(ra)p.tri.push([A,C,D,na[i],nb[m],na[m]]);
        }
      }
    }
    function poly(p,v,faces){const c=v[0].map((_,i)=>v.reduce((s,a)=>s+a[i],0)/v.length);
      for(const f of faces){let [a,b,d]=f.map(i=>v[i]);let n=unit(cross(sub(b,a),sub(d,a)));
        if(dot(n,sub(a,c))<0){[b,d]=[d,b];n=n.map(x=>-x);}p.tri.push([a,b,d,n,n,n]);}}
    function prisme(p,contour,x0,x1){const n=contour.length,v=[...contour.map(([y,z])=>[x0,y,z]),...contour.map(([y,z])=>[x1,y,z])],f=[];
      for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i,n+i+1]);
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}poly(p,v,f);}
    const corps=piece('boitier',7.375,[.028,.029,.031]);
    lathe(corps,loin?[[.014,0],[.014,.025],[-.002,.025],[-.002,0]]:
      [[.014,0],[.014,.0238],[.0115,.025],[-.002,.025],[-.002,0]],loin?12:48,false);
    const chrome=piece('lunette',1.25,[.58,.565,.54]);
    lathe(chrome,loin?[[.001,.0247],[.001,.0275],[-.0064,.0275],[-.0064,.0247]]:
      [[.001,.0247],[.001,.02665],[-.0008,.0275],[-.0036,.0275],[-.0056,.02705],[-.0064,.0260],[-.0061,.02505],[-.0044,.0247]],loin?16:64,true);
    const fond=piece('fond',18.125,[.012,.013,.015]);
    lathe(fond,[[-.0021,0],[-.0021,.02495],[-.004,.02495],[-.004,0]],loin?16:48,false);
    if(!loin){const joint=piece('joint',7.25,[.025,.024,.022]);
      lathe(joint,[[-.00402,.02408],[-.00402,.02472],[-.0046,.02470],[-.0048,.02420]],32,true);}
    const courts=piece('graduations-courtes',17,[.52,.49,.43]),longs=piece('graduations-longues',17,[.72,.67,.58]);
    // 20 traits, 5 principaux, sur un arc de 270 degres. Aucune inscription.
    const angles=[];
    for(let i=0;i<20;i++){
      const a=(-.75+i*1.5/19)*Math.PI+(r()-.5)*.010;
      angles.push(a);
      const majeur=i===0||i===5||i===10||i===15||i===19;
      const R=.02265+(r()-.5)*.00023,L=(majeur?.0035:.00195)*(1+(r()-.5)*.12),w=(majeur?.00084:.00049)*(1+(r()-.5)*.16),b=(r()-.5)*.00014;
      const yz=(rad,t)=>[CY+rad*Math.cos(a)-t*Math.sin(a),rad*Math.sin(a)+t*Math.cos(a)];
      const p=majeur?longs:courts;
      if(loin){const v=[];for(const rad of [R-L,R])for(const [x,t] of [[-.00402,-w/2],[-.00402,w/2],[-.00478,b]])v.push([x,...yz(rad,t)]);
        poly(p,v,[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
      }else{const t=.00013;prisme(p,[[R-L,-w/2+t],[R-L+t,-w/2],[R-t,-w/2],[R,w/2-t],[R-t,w/2],[R-L,w/2]].map(([rad,u])=>yz(rad,u+b)), -.00488,-.00402);}
    }
    const a=angles[6]+.18+(r()-.5)*.25;
    const yz=(rad,t)=>[CY+rad*Math.cos(a)-t*Math.sin(a),rad*Math.sin(a)+t*Math.cos(a)];
    const aiguille=piece('aiguille',16,[.86,.19,.014]);
    prisme(aiguille,(loin?[[.0191,0],[-.0015,-.00095],[-.0051,.00002],[-.001,.001]]:[[.0189,.00007],[.0191,-.00007],[-.0015,-.00088],[-.0051,-.00053],[-.00485,.00064],[-.001,.00098]]).map(([rad,t])=>yz(rad,t)),-.00615,-.00512);
    const moyeu=piece('moyeu',1.125,[.23,.22,.205]);
    lathe(moyeu,loin?[[-.0050,0],[-.0050,.0025],[-.0069,.0025],[-.0069,0]]:
      [[-.0050,0],[-.0050,.0026],[-.00635,.0026],[-.00695,.00185],[-.00695,0]],loin?8:24,false,false);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.055,souplesse:0,rayon:.028,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
