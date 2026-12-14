(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='couture-sellier', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Anneaux de même cardinalité ; faces latérales orientées et normales lissées.
  // Les bouchons ont leur propre normale pour conserver le pli de la tranche.
  function volume(piece, rings, centres, normales){
    const n=rings[0].length, m=rings.length, faces=[], p=rings.flat();
    const ns=normales?normales.flat():p.map(()=>[0,0,0]);
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
      faces.push([a,b,c],[a,c,d]);
    }
    if(!normales){
      for(const f of faces){const q=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));for(const k of f)ns[k]=add(ns[k],q);}
      for(let i=0;i<ns.length;i++)ns[i]=unit(ns[i]);
    }
    for(const f of faces){const q=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));piece.tri.push([...f.map(k=>p[k]),...f.map(k=>dot(q,ns[k])>1e-5?ns[k]:q)]);}
    for(const end of [0,m-1]){
      const r=rings[end], c=centres[end], sens=end?1:-1;
      for(let j=0;j<n;j++){
        const a=r[j],b=r[(j+1)%n],t=sens>0?[c,a,b]:[c,b,a],q=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        piece.tri.push([...t,q,q,q]);
      }
    }
  }
  function tube(piece, centres, rayon, n){
    const rings=[], normales=[];
    for(let i=0;i<centres.length;i++){
      const w=unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(0,i-1)]));
      const u=unit(cross(w,[0,1,0])),v=cross(w,u),r=[],ns=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
        ns.push(q);r.push(add(centres[i],mul(q,rayon)));
      }
      rings.push(r);normales.push(ns);
    }
    volume(piece,rings,centres,normales);
  }
  // X : longueur de couture, Z : largeur de l'échantillon. Sol à Y=0.
  const placement=Object.freeze({recul:Object.freeze([0,0]),pas:.06,souplesse:0,rayon:.033,raccord:.06});
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[];
    function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
    const mousse=piece('mousse',7.375,[.042,.035,.026]);
    const cuir=piece('cuir',28,[.014,.013,.012]);
    const fil=piece('fil-creme',29.125,[.62,.49,.33]);
    const use=piece('fil-frotte',29.125,[.39,.31,.22]);
    const fil2=loin?fil:piece('second-brin',29.125,[.53,.415,.28]);
    const use2=loin?use:piece('second-brin-frotte',29.125,[.34,.265,.19]);
    // Mousse comprimée, cuir enveloppant ; la gorge reste visible entre les points.
    const mr=[ [.0027,-.0118],[.0027,.0118],[0,.0118],[0,-.0118] ];
    volume(mousse,[-.03,.03].map(x=>mr.map(([y,z])=>[x,y,z])),[[-.03,.00135,0],[.03,.00135,0]]);
    const pts=Array.from({length:10},(_,i)=>({x:(i-4.5)*.006,phase:r()*TAU,usure:r()<.30,h:.00009*(r()-.5)}));
    // Les extrémités des points restent régulièrement espacées ; seules la patine
    // et la micro-tension du brin changent avec la graine.
    const xs=loin?[-.03,0,.03]:[-.03,...pts.flatMap(p=>[p.x-.00215,p.x-.0011,p.x,p.x+.00215]),.03];
    const zs=loin?[-.012,-.0014,0,.0014,.012]:[-.012,-.009,-.0065,-.004,-.0014,0,.0014,.004,.0065,.009,.012];
    function haut(x,z){
      const a=Math.abs(z),bord=.00065*Math.pow(a/.012,4),gorge=.00102*Math.exp(-Math.pow(z/.00105,2));
      let y=.00535-bord-gorge;
      if(!loin){
        y+=.000125*Math.min(1,(.03-Math.abs(x))/.002)*Math.sin(x*2750+z*3210+pts[0].phase)*Math.sin(z*1980-x*850);
        for(const p of pts){const ex=p.x+(z<0?-.00215:.00215);y-=.00035*Math.exp(-Math.pow((x-ex)/.0007,2)-Math.pow((a-.0014)/.00065,2));}
      }
      return y;
    }
    const rings=xs.map(x=>[...zs.map(z=>[x,haut(x,z),z]),[x,.0026,.0118],[x,.0026,-.0118]]);
    volume(cuir,rings,xs.map(x=>[x,.0034,0]));
    // Empreintes sombres enfoncées dans les cuvettes de piqûre, sans texture.
    if(!loin){
      const piqures=piece('piqures',28,[.004,.0035,.003]);
      for(const p of pts)for(const signe of [-1,1]){
        const x=p.x+signe*.00215,z=signe*.0014,y=haut(x,z);
        const a=[x,y+.00009,z],b=[x,y-.00018,z],anneau=[];
        for(let j=0;j<5;j++){const t=TAU*j/5;anneau.push([x+.00062*Math.cos(t),y+.00002,z+.00049*Math.sin(t)]);}
        for(let j=0;j<5;j++)for(const t of [[a,anneau[(j+1)%5],anneau[j]],[b,anneau[j],anneau[(j+1)%5]]]){
          const q=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));piqures.tri.push([...t,q,q,q]);
        }
      }
    }
    for(const p of pts){
      function axe(t){
        const x=p.x+(t-.5)*.0043,z=(t-.5)*.0028;
        return [x,.00438+(.00149+p.h)*Math.pow(Math.sin(Math.PI*t),.78),z];
      }
      if(loin){tube(p.usure?use:fil,[0,1/3,2/3,1].map(axe),.0005,4);continue;}
      for(let brin=0;brin<2;brin++){
        const centres=[];
        for(let j=0;j<=12;j++){
          const t=j/12,w=unit(sub(axe(Math.min(1,t+.001)),axe(Math.max(0,t-.001))));
          const u=unit(cross(w,[0,1,0])),v=cross(w,u),a=p.phase+brin*Math.PI+TAU*1.65*t;
          centres.push(add(axe(t),add(mul(u,.00021*Math.cos(a)),mul(v,.00021*Math.sin(a)))));
        }
        tube(p.usure?(brin?use2:use):(brin?fil2:fil),centres,.00029,6);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
