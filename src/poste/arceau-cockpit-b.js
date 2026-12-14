(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='arceau-cockpit-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const cubic=(p,t)=>mix(mix(mix(p[0],p[1],t),mix(p[1],p[2],t),t),mix(mix(p[1],p[2],t),mix(p[2],p[3],t),t),t);
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Repère sans vrille : le tube principal reste presque dans le plan y-z.
  function frame(t){
    const ref=Math.abs(t[0])<.9?[1,0,0]:[0,0,1];
    const u=unit(sub(ref,mul(t,dot(ref,t))));return [u,cross(t,u)];
  }
  function tri(p,a,b,c,na,nb,nc){
    if(!na)na=nb=nc=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na,nb,nc]);
  }
  // Tube fermé, profil radial lissé. Caps découplés pour garder la coupe nette.
  function tube(p,centres,n,r,phase){
    const rings=[],norms=[],ts=[];
    for(let i=0;i<centres.length;i++){
      const t=unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(i-1,0)]));
      const [u,v]=frame(t), row=[],ns=[],q=i/(centres.length-1);ts.push(t);
      for(let j=0;j<n;j++){
        const a=TAU*j/n, c=Math.cos(a),s=Math.sin(a);
        const e=.006*Math.sin(q*5.4+phase), d=1+.0025*Math.sin(3*a+q*7+phase);
        row.push(add(centres[i],mul(add(mul(u,c*(1+e)),mul(v,s*(1-e))),r*d)));
        ns.push(unit(add(mul(u,c/(1+e)),mul(v,s/(1-e)))));
      }
      rings.push(row);norms.push(ns);
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i],b=rings[i+1],na=norms[i],nb=norms[i+1];
      tri(p,a[j],a[k],b[k],na[j],na[k],nb[k]);tri(p,a[j],b[k],b[j],na[j],nb[k],nb[j]);
    }
    const end=rings.length-1;
    for(let j=1;j<n-1;j++){
      const a=rings[0],b=rings[end],t=mul(ts[0],-1),w=ts[end];
      tri(p,a[0],a[j+1],a[j],t,t,t);tri(p,b[0],b[j],b[j+1],w,w,w);
    }
  }
  // Platines chanfreinées et têtes hexagonales : plis francs, sans fausse rondeur.
  function extrude(p,x,z,outline,sections){
    const n=outline.length, rs=sections.map(([y,s])=>outline.map(([a,b])=>[x+a*s,y,z-b*s]));
    for(let i=0;i<rs.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rs[i],b=rs[i+1];tri(p,a[j],a[k],b[k]);tri(p,a[j],b[k],b[j]);
    }
    const a=rs[0],b=rs[rs.length-1];
    for(let j=1;j<n-1;j++){tri(p,a[0],a[j+1],a[j]);tri(p,b[0],b[j],b[j+1]);}
  }
  const circle=(n,r,phase)=>Array.from({length:n},(_,i)=>[r*Math.cos(TAU*i/n+phase),r*Math.sin(TAU*i/n+phase)]);
  function plate(p,x,z,low,sx,sz){
    const c=.006, outline=low?[[-sx,-sz],[sx,-sz],[sx,sz],[-sx,sz]]:
      [[-sx+c,-sz],[sx-c,-sz],[sx,-sz+c],[sx,sz-c],[sx-c,sz],[-sx+c,sz],[-sx,sz-c],[-sx,-sz+c]];
    extrude(p,x,z,outline,low?[[0,1],[.008,1]]:[[0,.96],[.0014,1],[.0066,1],[.008,.94]]);
  }
  // Cordon TIG irrégulier, partiellement noyé dans le tube/sa platine.
  function weld(p,centre,t,r,phase){
    const [u,v]=frame(t),rs=[],ns=[],n=10,m=5;
    for(let i=0;i<n;i++){
      const a=TAU*i/n, d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
      const rr=.00225*(1+.18*Math.sin(a*5+phase)+.10*Math.sin(a*3-phase));
      const c=add(centre,add(mul(d,r),mul(t,.0009*Math.sin(a*3+phase))));
      const row=[],nn=[];
      for(let j=0;j<m;j++){
        const b=TAU*j/m, normal=add(mul(d,Math.cos(b)),mul(t,Math.sin(b)));
        row.push(add(c,mul(normal,rr)));nn.push(normal);
      }rs.push(row);ns.push(nn);
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const k=(i+1)%n,l=(j+1)%m;
      tri(p,rs[i][j],rs[k][j],rs[k][l],ns[i][j],ns[k][j],ns[k][l]);
      tri(p,rs[i][j],rs[k][l],rs[i][l],ns[i][j],ns[k][l],ns[i][l]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},low=o.niveau===1,r=rng(o.graine),j=a=>(r()-.5)*a;
      const pieces=[],piece=(suffix,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+suffix,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const chrome=piece('tube-chrome',1.25,[.58,.565,.54]);
      const jambes=piece('jambes-force',1.25,[.48,.475,.46]);
      const plaques=piece('platines',1.125,[.25,.235,.215]);
      const boulons=piece('boulons',1.125,[.43,.41,.38]);
      const rondelles=low?null:piece('rondelles',1.25,[.32,.31,.29]);
      const soudures=low?null:piece('soudures',1.125,[.29,.245,.21]);
      const g=[.014+j(.004),.013,-.156+j(.005)],d=[.021+j(.004),.013,.159+j(.005)];
      const sommet=[-.017+j(.004),.400,j(.003)];
      const gauche=[g,[g[0]-.007,.175,-.143+j(.005)],[-.012+j(.004),.400,-.105+j(.006)],sommet];
      const droite=[sommet,[-.021+j(.004),.400,.109+j(.006)],[d[0]-.009,.167,.147+j(.005)],d];
      const phase=r()*TAU,segments=low?6:14,centres=[];
      for(let i=0;i<=segments;i++)centres.push(cubic(gauche,1-Math.pow(1-i/segments,1.35)));
      for(let i=1;i<=segments;i++)centres.push(cubic(droite,Math.pow(i/segments,1.35)));
      tube(chrome,centres,low?6:16,.020,phase);
      const pieds=[g,d];
      for(let s=0;s<2;s++){
        const h=cubic(s?droite:gauche,s?.31:.72),a=[-.216+j(.009),.010,(s?1:-1)*(.139+j(.006))];
        const b=add(h,[-.006,-.003,j(.002)]),t=unit(sub(b,a));
        const milieu=add(mix(a,b,.48),[j(.0015),j(.001),j(.001)]);
        tube(jambes,low?[a,b]:[a,milieu,b],low?6:12,.0135,r()*TAU);
        pieds.push(a);
        if(!low){
          weld(soudures,add(a,mul(t,.002)),t,.0135,r()*TAU);
          weld(soudures,add(b,mul(t,-.006)),t,.0135,r()*TAU);
        }
      }
      for(let i=0;i<pieds.length;i++){
        const [x,y,z]=pieds[i],principal=i<2;
        plate(plaques,x,z,low,principal?.046:.040,principal?.032:.029);
        if(!low&&principal)weld(soudures,[x,.012,z],[0,1,0],.020,r()*TAU);
        for(const signe of [-1,1]){
          const bx=x+signe*(principal?.032:.028)+j(.001),bz=z+j(.007),phaseB=r()*TAU;
          if(!low)extrude(rondelles,bx,bz,circle(8,.010,phaseB),[[.008,1],[.0105,1]]);
          extrude(boulons,bx,bz,circle(low?4:6,.0072,phaseB),low?[[.008,1],[.017,1]]:[[.0105,1],[.0165,1],[.019,.80]]);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
