(function(B){'use strict';
  B.poste=B.poste||{};
  // Roue nue, axe z, face extérieure +z. Centre à 180 mm du sol.
  const NOM='jante-sombre-d', TAU=2*Math.PI, H=.18;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=(r,a,z)=>[r*Math.cos(a),H+r*Math.sin(a),z];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261; for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function alea(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Indices orientés, normales lissées pondérées par angle, repli au pli vif.
  function mesh(piece,p,f,crease=.015){
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){
      const u=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));faces.push(u);
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(u,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const ns=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],faces[i])>crease?ns[j]:faces[i])]));
  }
  // Profil fermé dans (rayon,z), de la lèvre arrière vers la face puis retour intérieur.
  function lathe(piece,profile,n,hex=false,phase=0){
    const p=[],f=[],m=profile.length;
    for(const [r,z,blend=0] of profile)for(let i=0;i<n;i++){
      const a=i*TAU/n+phase, local=((i*TAU/n)%(TAU/6))-TAU/12;
      const fac=hex?1-blend+blend*Math.cos(TAU/12)/Math.cos(local):1;
      p.push(polar(r*fac,a,z));
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=((k+1)%m)*n+(i+1)%n,d=((k+1)%m)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    mesh(piece,p,f,hex?.91:.015);
  }
  // Tube fermé avec sections ordonnées, orientées selon le repère local.
  function loft(piece,rings){
    const p=rings.flat(), f=[],m=rings.length,n=rings[0].length;
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=(k+1)*n+(i+1)%n,d=(k+1)*n+i;
      f.push([a,b,c],[a,c,d]);
    }
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[(m-1)*n,(m-1)*n+i,(m-1)*n+i+1]);
    mesh(piece,p,f);
  }
  function tube(piece,a,b,sections,n){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w)),v=cross(w,u);
    loft(piece,sections.map(([t,r])=>Array.from({length:n},(_,i)=>{
      const q=TAU*i/n;return add(add(a,mul(sub(b,a),t)),add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q))));
    })));
  }
  // Petits éclats de matière, volume triangulaire très bas, pas de texture plaquée.
  function eclat(piece,a,r,z,l,w,h){
    const p=[polar(r-w,a-l/r,z),polar(r+w,a-.55*l/r,z),polar(r+w*.42,a+l/r,z),polar(r,a+.13*l/r,z+h)];
    mesh(piece,p,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
  }
  // Poussière de frein incrustée sur le fût intérieur (relief inférieur au mm).
  function depot(piece,a,z,l,w,h){
    const r=.15315,p=[polar(r,a-l/r,z-w),polar(r,a+l/r,z-w*.6),polar(r,a+.35*l/r,z+w),polar(r-h,a+.08*l/r,z)];
    mesh(piece,p,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.36,souplesse:0,rayon:.22,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,rnd=alea(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const fut=piece('fut',1.125,[.046,.048,.051]);
      lathe(fut,loin?[[.18,-.104],[.18,.104],[.168,.112],[.156,.098],[.153,-.098],[.168,-.112]]:
        [[.168,-.112],[.177,-.112],[.18,-.109],[.18,-.098],[.173,-.094],[.170,-.080],[.170,.080],[.173,.094],[.18,.098],[.18,.109],[.177,.112],[.168,.112],[.164,.109],[.164,.100],[.156,.094],[.153,.076],[.153,-.076],[.156,-.094],[.164,-.100],[.164,-.109]],loin?20:60);
      const branches=piece('branches',1.125,[.050,.052,.054]);
      // Cinq paires évasées, arêtes rayonnées, face au fond du déport.
      const section=loin?[[1,-1],[1,1],[-1,1],[-1,-1]]:[[1,-.70],[1,.70],[.85,1],[-.85,1],[-1,.70],[-1,-.70],[-.85,-1],[.85,-1]];
      for(let k=0;k<5;k++)for(const signe of [-1,1]){
        const axe=k*TAU/5+.12;
        const profil=loin?[[.038,.13,.008,-.023,.008],[.161,.135,.007,.043,.007]]:
          [[.037,.12,.009,-.024,.010],[.055,.13,.0082,-.021,.008],[.092,.12,.0065,-.006,.0055],[.133,.13,.0065,.026,.0055],[.161,.135,.0085,.043,.007]];
        loft(branches,profil.map(([r,d,w,z,e])=>{
          const a=axe+signe*d, c=polar(r,a,z), t=[-Math.sin(a),Math.cos(a),0];
          return section.map(([u,v])=>add(c,add(mul(t,u*w),[0,0,v*e])));
        }));
      }
      const moyeu=piece('moyeu',1.125,[.052,.055,.059]);
      lathe(moyeu,loin?[[.045,-.042],[.043,-.004],[.031,.003],[.027,.017],[.017,.017],[.017,-.042]]:
        [[.032,-.046],[.043,-.043],[.046,-.034],[.046,-.020],[.043,-.007],[.041,-.004],[.032,-.003],[.031,.004],[.027,.017],[.019,.017],[.017,-.046]],loin?16:36);
      const ecrou=piece('ecrou',1.125,[.31,.185,.045]);
      const phase=.1+.18*rnd();
      lathe(ecrou,loin?[[.024,.016,1],[.024,.035,1],[.012,.035],[.012,.016]]:
        [[.017,.016],[.023,.016,1],[.026,.019,1],[.026,.032,1],[.023,.036,1],[.015,.036],[.012,.033],[.012,.016]],loin?12:24,true,phase);
      const axe=piece('fond-axe',7,[.024,.025,.026]);
      tube(axe,[0,H,-.038],[0,H,.011],[[0,.0169],[1,.0169]],loin?8:16);
      const valve=piece('valve',1.125,[.18,.165,.14]);
      const av=1.92, a=polar(.160,av,.105), b=polar(.145,av,.122);
      tube(valve,a,b,loin?[[0,.0036],[1,.0026]]:[[0,.0048],[.16,.0048],[.25,.0027],[.78,.0027],[.85,.0033],[1,.0033]],loin?5:12);
      if(!loin){
        const cap=piece('bouchon-valve',7.375,[.036,.033,.029]);
        tube(cap,add(a,mul(sub(b,a),.90)),add(b,mul(sub(b,a),.10)),[[0,.0036],[.85,.0036],[1,.0030]],8);
        const joint=piece('joint-valve',7.25,[.028,.027,.025]);
        tube(joint,a,add(a,mul(sub(b,a),.19)),[[0,.0056],[.35,.0056],[1,.0049]],12);
        const eraf=piece('eclats-levre',1.125,[.19,.175,.157]);
        for(let i=0;i<15;i++)eclat(eraf,.20+i*.073+.03*rnd(),.173,.112,.0007+.0015*rnd(),.00035+.00045*rnd(),.00017);
        const poussiere=piece('poussiere',18.125,[.10,.082,.064]);
        for(let i=0;i<24;i++)eclat(poussiere,TAU*rnd(),.169+.004*rnd(),.112,.00025+.00065*rnd(),.00015+.0004*rnd(),.00014);
        for(let i=0;i<26;i++)depot(poussiere,(i%5)*TAU/5+.12+.45*(rnd()-.5),.030+.035*rnd(),.0005+.0013*rnd(),.0003+.0007*rnd(),.00055+.00045*rnd());
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
