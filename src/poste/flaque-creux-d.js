(function(B){'use strict';B.poste=B.poste||{};
  const NOM='flaque-creux-d', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 574;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque peau est lissée séparément : pas de normale rabattue sur le dessous.
  function peau(p,points,faces,pli=0){
    const n=points.map(()=>[0,0,0]);
    for(const f of faces){const [a,b,c]=f.map(i=>points[i]);const v=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=f[j],u=sub(points[f[(j+1)%3]],points[i]),w=sub(points[f[(j+2)%3]],points[i]);const k=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));for(let d=0;d<3;d++)n[i][d]+=v[d]*k;}}
    const ns=n.map(v=>Math.hypot(...v)>0?unit(v):[0,1,0]);
    for(const f of faces){
      const a=f.map(i=>points[i]),v=unit(cross(sub(a[1],a[0]),sub(a[2],a[0])));
      p.tri.push([...a,...f.map(i=>(()=>{const w=ns[i],k=Math.max(pli,dot(w,v)<.12?.65:0);return k?unit(w.map((x,d)=>x*(1-k)+v[d]*k)):w;})())]);
    }
  }
  // Anneau fermé ; les bords intérieurs sont orientés vers le creux.
  function anneau(p,rangs){
    const n=rangs[0].length,pts=rangs.flat(),f=[];
    for(let k=0;k<rangs.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=a+n,d=b+n;f.push([a,b,c],[b,d,c]);}
    peau(p,pts,f);
    const sol=r=>r.map(([x,,z])=>[x,0,z]);
    const inr=rangs[0],outr=rangs[rangs.length-1],bi=sol(inr),bo=sol(outr);
    const bas=[],murI=[],murO=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;bas.push([i,i+n,j],[j,i+n,j+n]);murI.push([i,i+n,j],[j,i+n,j+n]);murO.push([i,j,i+n],[j,j+n,i+n]);}
    peau(p,[...bi,...bo],bas);peau(p,[...inr,...bi],murI);peau(p,[...outr,...bo],murO);
  }
  function eau(p,r){
    const n=r.length,bas=r.map(([x,,z])=>[x,0,z]),f=[],g=[],mur=[];
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([n,j,i]);g.push([n,i,j]);mur.push([i,j,i+n],[j,j+n,i+n]);}
    peau(p,[...r,[0,r[0][1],0]],f);peau(p,[...bas,[0,0,0]],g);peau(p,[...r,...bas],mur);
  }
  // Granulat cassé, six sommets irréguliers : les arêtes restent nettes.
  function grain(p,x,y,z,r,h,random){
    const a=random()*TAU,pts=[[x,y+h,z],[x,y-h*.65,z]];
    for(let j=0;j<4;j++){const t=a+j*TAU/4+.18*(random()-.5),l=r*(.70+.30*random());pts.push([x+l*Math.cos(t),y+h*.28*(random()-.5),z+l*Math.sin(t)]);}
    const f=[];for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,k,j],[1,j,k]);}
    peau(p,pts,f,.48);
  }
  B.poste[NOM]={placement:{recul:[0,1.2],pas:18,souplesse:0,rayon:1.20,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,s=seed(o.graine),r=rng(s),p=[];
    const piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};p.push(a);return a;};
    const bitume=piece('enrobe',7,[.075,.062,.055]),humide=piece('liseret-humide',17,[.054,.046,.039]),surface=piece('eau-plane',16,[.032,.030,.027]);
    const pierres=[piece('granulat-sombre',23,[.068,.060,.051]),piece('granulat-brun',23,[.112,.090,.071]),piece('granulat-clair',23,[.156,.136,.113])];
    const phase=r()*TAU,ph2=r()*TAU,ph3=r()*TAU,n=loin?12:48,H=.006;
    // Une silhouette non convexe à lobes dissymétriques, 1,60 m d'un bout à l'autre.
    function contour(a){
      const c=Math.cos(a),q=Math.sin(a),k=1+q*q*(.24*Math.sin(3*a+phase)+.12*Math.sin(5*a+ph2)+.035*Math.sin(13*a+ph3));
      return [.8*c*k,.39*q*k];
    }
    function point(a,k,y){const [x,z]=contour(a);return [x*k,y,z*k];}
    const rive=[],lip=[],bosse=[],bord=[];
    for(let i=0;i<n;i++){const a=i*TAU/n;const u=.5+.5*Math.sin(5*a+ph2),v=.5+.5*Math.sin(9*a+phase);
      rive.push(point(a,1,H));lip.push(point(a,1.035+.085*u,.012+.005*v));
      bosse.push(point(a,1.16+.095*v,.013+.005*u));bord.push(point(a,1.29+.12*u+.025*Math.sin(13*a+ph3),.0008));}
    anneau(bitume,loin?[lip,bord]:[lip,bosse,bord]);anneau(humide,[rive,lip]);eau(surface,rive);
    // Les cailloux débordent de la ligne d'eau, et sont plus rares loin de celle-ci.
    const nb=loin?7:112;
    for(let i=0;i<nb;i++){
      const t=r()*TAU,j=Math.floor(t*n/TAU),j2=(j+1)%n,f=t*n/TAU-j;
      const mode=r(),inner=mode<.52;
      const mix=(a,b,k)=>a.map((v,d)=>v+(b[d]-v)*k);
      const entre=a=>mix(a[j],a[j2],f);
      const l0=entre(rive),l1=entre(lip),l2=entre(bosse),l3=entre(bord);
      // Les grains suivent la pente au lieu de s'enfoncer sous sa surface.
      let q=inner?mix(l0,l1,-.25+1.25*r()):mode<.82?mix(l1,loin?l3:l2,r()):mix(loin?l1:l2,l3,r());
      const [x,y,z]=q,h=.002+.0035*r(),rad=.004+.003*r()+(i%11===0?.002:0);
      grain(pierres[i%3],x,Math.max(h*.7,y+.0008),z,rad,h,r);
    }
    return p;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
