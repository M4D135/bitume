(function(B){'use strict';
  B.poste=B.poste||{};
  // Main droite à trois heures : x avant, y haut, z droite. Jante absente,
  // son axe est vertical, centré en x=.025, z=.012 (diamètre 26 mm).
  const NOM='gant-droit-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const signpow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 499;
  }
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Interpolation cubique locale ; les rayons restent positifs même au bout.
  function interp(profil,t){
    const q=clamp(t,0,1)*(profil.length-1),i=Math.min(profil.length-2,Math.floor(q)),u=q-i;
    const a=profil[Math.max(0,i-1)],b=profil[i],c=profil[i+1],d=profil[Math.min(profil.length-1,i+2)];
    return b.map((v,j)=>j>=3?lerp(v,c[j],u):v+.5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*v-a[j]-3*c[j]+d[j]))));
  }
  function surface(profil,t,a,relief,power){
    const p=interp(profil,t),v=interp(profil,Math.min(1,t+.001)),w=interp(profil,Math.max(0,t-.001));
    const T=unit(sub(v.slice(0,3),w.slice(0,3))),U=unit(sub([0,1,0],mul(T,T[1]))),V=cross(T,U);
    const r=relief?relief(t,a):0;
    const Q=add(p.slice(0,3),add(mul(U,(p[3]+r)*signpow(Math.cos(a),power)),mul(V,(p[4]+r)*signpow(Math.sin(a),power))));
    if(profil.prise){const dx=Q[0]-.025,dz=Q[2]-.012,d=Math.hypot(dx,dz);if(d<profil.prise){Q[0]=.025+dx*profil.prise/d;Q[2]=.012+dz*profil.prise/d;}}
    return Q;
  }
  // Loft fermé : U x V = tangente. La connectivité oriente également les
  // doigts concaves, sans heuristique erronée basée sur un centre global.
  function loft(piece,profil,n,m,relief,power=1){
    const P=[],F=[],N=[];
    for(let i=0;i<=m;i++)for(let j=0;j<n;j++){P.push(surface(profil,i/m,j*TAU/n,relief,power));N.push([0,0,0]);}
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;F.push([a,b,c],[a,c,d]);
    }
    const debut=P.length;P.push(profil[0].slice(0,3),profil[profil.length-1].slice(0,3));N.push([0,0,0],[0,0,0]);
    for(let j=0;j<n;j++){const k=(j+1)%n;F.push([debut,k,j],[debut+1,m*n+j,m*n+k]);}
    for(const f of F){
      const A=P[f[0]],B=P[f[1]],C=P[f[2]],face=unit(cross(sub(B,A),sub(C,A)));
      for(let j=0;j<3;j++){
        const k=f[j],u=sub(P[f[(j+1)%3]],P[k]),v=sub(P[f[(j+2)%3]],P[k]);
        N[k]=add(N[k],mul(face,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const S=N.map(unit);
    for(const f of F){const p=f.map(i=>P[i]),face=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
      // Aux plis très serrés, évite qu'une normale lissée traverse sa face.
      piece.tri.push([...p,...f.map(i=>dot(S[i],face)>1e-5?S[i]:face)]);
    }
  }
  function ligne(piece,points,r,n){loft(piece,points.map(p=>[...p,r,r]),n,points.length-1,null);}
  function bande(piece,profil,a,b,m,n,relief,power,r){
    for(const angle of [a,b]){
      const pts=[];for(let i=0;i<=m;i++){const t=.07+.86*i/m;const v=surface(profil,t,angle,relief,power);pts.push(add(v,mul(unit(sub(v,interp(profil,t).slice(0,3))),r*.62)));}
      ligne(piece,pts,r,n);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1,souplesse:0,rayon:.16,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const phase=r()*TAU,patine=.96+.08*r(),decal=(r()-.5)*.0014;
      const pieces=[],p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.map(x=>x*patine),groupe:NOM};pieces.push(a);return a;};
      const cuir=p('cuir-creme',28,[.50,.36,.24]),phalanges=p('doigts-patines',28,[.475,.335,.218]);
      const pouce=p('pouce',28,[.49,.348,.231]),manchette=p('manchette',28,[.43,.30,.195]);
      const rouge=p('bande-rouge',28,[.42,.022,.016]),renfort=p('renfort-paume',28,[.325,.218,.133]);
      const fil=p('double-couture',29.125,[.255,.165,.097]);
      // Toutes les pièces descendent du poignet vers une prise droite ; pas
      // de miroir gauche/droite. Dos sur +z, paume sur -z, pouce en haut.
      const paume=[[-.087,.058,.053,.027,.016],[-.073,.058,.048,.030,.017],[-.052,.057,.044,.038,.018],[-.028,.057,.041,.045,.018],[-.009,.057,.039,.043,.015],[.007,.057,.037,.039,.010],[.015,.057,.035,.030,.006]];
      const plis=(t,a)=>{
        const dos=Math.pow(Math.max(0,Math.sin(a)),2),u=t+.035*Math.cos(a);
        const ride=k=>Math.exp(-(((u-k)*21)**2))-.65*Math.exp(-(((u-k-.038)*26)**2));
        return (loin?.0003:.0019)*dos*(ride(.16)+.8*ride(.32)+.55*ride(.49))+(loin?0:.00025*Math.sin(9*a+28*t+phase));
      };
      loft(cuir,paume,loin?12:32,loin?5:19,plis,.73);
      const poignet=[[-.112,.058,.057,.023,.014],[-.110,.058,.057,.028,.018],[-.104,.058,.056,.031,.020],[-.091,.058,.054,.032,.020],[-.078,.058,.050,.029,.017]];
      const pliPoignet=(t,a)=>(loin?.0002:.0008)*Math.sin(17*t+4*a+phase)*Math.sin(Math.PI*t);
      loft(manchette,poignet,loin?10:24,loin?3:7,pliPoignet,.82);
      const liseret=[[-.105,.058,.056,.0305,.0201],[-.103,.058,.0557,.032,.021],[-.094,.058,.0546,.033,.021],[-.091,.058,.054,.0316,.0201]];
      loft(rouge,liseret,loin?10:24,loin?2:5,null,.82);
      // Quatre doigts aux longueurs, angles et épaisseurs distincts : chacun
      // est une succession de phalanges autour du vide cylindrique de jante.
      for(let i=0;i<4;i++){
        const y=.087-i*.019,petit=i===3,s=petit?.90:i===0?.95:1, d=decal+(i-1.5)*.0004;
        const q=[[-.013,y,.041,.011*s,.010*s],[.004,y+.001,.040,.011*s,.0105*s],[.022,y+.001,.039,.0105*s,.010*s],[.041-(petit?.004:0),y,.032,.010*s,.010*s],[.050-(petit?.005:0),y-.001,.015,.010*s,.010*s],[.044-(petit?.004:0),y-.002,-.001,.0095*s,.009*s],[.028,y-.003,-.012,.009*s,.0085*s],[.014,y-.004,-.009,.007*s,.007*s],[.011,y-.004,-.004,.0035*s,.004*s]].map((v,j)=>{const arc=Math.sin(Math.PI*j/8);v[0]+=[-.001,.002,0,-.002][i]*arc;v[1]+=[.0015,.0006,-.0005,-.0012][i]*arc;v[2]+=d;return v;});
        q.prise=loin?.0168:.0140;
        const pli=(t,a)=>{
          const u=t+.015*Math.cos(a),g=k=>Math.exp(-(((u-k)*30)**2))-.65*Math.exp(-(((u-k-.038)*32)**2)),ext=Math.max(0,-Math.sin(a));
          const rides=g(.25)+.85*g(.40)+.7*g(.57)+.45*g(.77);
          return (loin?.00025:.00185)*rides*(.45+.55*ext)+(loin?0:.00020*Math.sin(9*a+42*t+phase));
        };
        loft(phalanges,q,loin?8:14,loin?8:20,pli,.87);
        if(!loin) bande(fil,q,.32,Math.PI-.32,8,4,pli,.87,.00052);
      }
      // Pouce opposé : il traverse le dessus des doigts vers l'avant.
      const t=[[-.046,.080,.044,.010,.009],[-.025,.096,.049,.015,.013],[-.009,.105,.049,.013,.012],[.014,.109,.043,.0105,.0105],[.034,.104,.033,.010,.0095],[.049,.095,.023,.009,.008],[.054,.089,.016,.004,.0038]];
      t.prise=loin?.0168:.0140;
      const pliPouce=(u,a)=>(loin?.0003:.0013)*Math.exp(-(((u-.61)*8)**2))*Math.cos(69*u+2*Math.cos(a)+phase*.3);
      loft(pouce,t,loin?8:18,loin?6:17,pliPouce,.90);
      // Pièce rapportée, en cuir plus foncé, épouse la face interne de paume.
      const patch=[[-.069,.057,.032,.010,.0014],[-.053,.057,.026,.025,.0024],[-.030,.057,.024,.031,.0027],[-.009,.057,.025,.027,.0021],[.006,.057,.028,.011,.0014]];
      loft(renfort,patch,loin?8:20,loin?3:9,null,.76);
      // Doubles coutures parallèles sur le dos et sur les côtés du pouce.
      // La géométrie des fils suit exactement le relief de la peau.
      bande(fil,paume,.56,.67,loin?4:12,loin?3:4,plis,.73,.00065);
      if(!loin){
        bande(fil,paume,Math.PI-.56,Math.PI-.67,12,4,plis,.73,.00065);
        bande(fil,t,.40,.55,13,4,pliPouce,.90,.00055);
        bande(fil,patch,0,Math.PI,10,4,null,.76,.00055);
        const points=p('points-cousus',29.125,[.62,.45,.30]);
        for(const a of [.615,Math.PI-.615])for(let i=0;i<7;i++){
          const u=.13+.74*i/7,v=u+.020;
          const point=t=>{const s=surface(paume,t,a,plis,.73);return add(s,mul(unit(sub(s,interp(paume,t).slice(0,3))),.00048));};
          ligne(points,[point(u),point(v)],.00062,4);
        }
      }
      // Ancrage au sol exact pour chaque LOD (le petit doigt, pas le poignet).
      let sol=Infinity;for(const piece of pieces)for(const tri of piece.tri)for(let i=0;i<3;i++)sol=Math.min(sol,tri[i][1]);
      for(const piece of pieces)for(const tri of piece.tri)for(let i=0;i<3;i++)tri[i]=add(tri[i],[0,-sol,0]);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
