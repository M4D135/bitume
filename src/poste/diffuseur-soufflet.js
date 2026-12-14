(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='diffuseur-soufflet', N=16, TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Polygone convexe dans le plan yz, sens +x. Le biseau partage les
  // normales des deux faces contiguës, mais pas les plis francs du LOD.
  function section(x,y0,y1,z0,z1,b){
    if(!b)return [[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];
    b=Math.min(b,(y1-y0)*.35,(z1-z0)*.35);
    return [[x,y0,z0+b],[x,y0+b,z0],[x,y1-b,z0],[x,y1,z0+b],
      [x,y1,z1-b],[x,y1-b,z1],[x,y0+b,z1],[x,y0,z1-b]];
  }
  // Anneaux avant -> arrière. Les bouchons et les flancs sont fermés;
  // les normales des flancs sont pondérées par angle, à seuil de pli.
  function loft(p,anneaux){
    const n=anneaux[0].length, v=anneaux.flat(), faces=[];
    const last=v.length-n;
    for(let i=1;i<n-1;i++)faces.push([0,i,i+1,1],[last,last+i+1,last+i,1]);
    for(let k=0;k<anneaux.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      faces.push([a,d,b,0],[b,d,c,0]);
    }
    const fn=faces.map(f=>unit(cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]]))));
    const adj=v.map(()=>[]);
    faces.forEach((f,i)=>{for(let j=0;j<3;j++){
      const a=v[f[j]],u=sub(v[f[(j+1)%3]],a),w=sub(v[f[(j+2)%3]],a);
      adj[f[j]].push([i,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))]);
    }});
    faces.forEach((f,i)=>{
      const ns=f.slice(0,3).map(k=>{
        const s=[0,0,0];
        for(const [j,w] of adj[k])if(faces[j][3]===f[3]&&dot(fn[i],fn[j])>.42){for(let q=0;q<3;q++)s[q]+=fn[j][q]*w;}
        return unit(s);
      });
      p.tri.push([v[f[0]],v[f[1]],v[f[2]],...ns]);
    });
  }
  // x positif = entrée sous le plancher ; x négatif = sortie arrière.
  const x=t=>.34-.70*t;
  const large=t=>.61+.09*t*t*(3-2*t);
  const plafond=t=>.046+.128*(.26*t+.74*t*t);
  const hauteur=t=>.046+.034*t;
  // Bords d'attaque et de fuite affinés, corps plus épais au milieu.
  const ep=t=>.010+.0014*Math.sin(Math.PI*t)-.0029411764705882353*t**6-.003*Math.max(0,1-t/.025);
  const centre=(t,i)=>-large(t)+ep(t)/2+i*(2*large(t)-ep(t))/N;
  const dessous=t=>plafond(t)-hauteur(t);
  const toit=t=>.007-.0052*t*t;
  function vis(p,cx,cy,cz){
    const rings=[ [.0046,.0048],[.0024,.0064],[-.0015,.0078] ].map(([h,r])=>{
      const a=[];for(let j=0;j<6;j++){const q=j*TAU/6;a.push([cx-r*Math.cos(q),cy+h,cz+r*Math.sin(q)]);}return a;
    });
    // La rotation (x,y,z)->(-y,x,z) conserve l'orientation.
    loft(p,rings);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:1.6,souplesse:0,rayon:.8,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[];
      const part=(n,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const teinte=.95+.10*r();
      const noir=part('rampe',7.375,[.022,.023,.025].map(v=>v*teinte));
      const cloison=part('cloisons',7.375,[.018,.019,.021].map(v=>v*teinte));
      const stries=loin?null:part('stries-moulees',7.375,[.029,.030,.032].map(v=>v*teinte));
      const inox=part('monture-inox',1.125,[.30,.32,.34]);
      const tete=loin?null:part('vis-inox',1.25,[.39,.41,.42]);
      const ts=loin?[0,.55,1]:[0,.025,.21,.43,.66,.92,1];
      loft(noir,ts.map(t=>section(x(t),plafond(t),plafond(t)+toit(t),-large(t),large(t),loin?0:.0013)));
      for(let i=0;i<=N;i++){
        loft(cloison,ts.map(t=>section(x(t),dessous(t),plafond(t)+.001,centre(t,i)-ep(t)/2,centre(t,i)+ep(t)/2,loin?0:.0012)));
        if(loin)continue;
        // Trois filets longitudinaux par canal, décalés entre les deux parois.
        // Les stries s'arrêtent avant le bord de fuite, sans rogner les 80 mm.
        for(const s of [-1,1]){
          if((i===0&&s<0)||(i===N&&s>0))continue;
          for(const f of s>0?[.28,.65]:[.48]){
            const decal=(r()-.5)*.012;
            loft(stries,[.21,.43,.66,.92].map(t=>{
              const y=dessous(t)+hauteur(t)*(f+decal),z=centre(t,i)+s*ep(t)/2;
              const w=t===.21||t===.92?.0009:.0023;
              const relief=t===.21||t===.92?.00035:.002;
              return [[x(t),y-w,z],[x(t),y,z-(s<0?relief:.001)],
                [x(t),y+w,z],[x(t),y,z+(s>0?relief:.001)]];
            }));
          }
        }
      }
      function surface(cx){const t=(.34-cx)/.70;return plafond(t)+toit(t);}
      function patte(x0,x1,h,z0,z1){
        loft(inox,[x0,x1].map(cx=>{const y=surface(cx)-.001;return section(cx,y,y+h,z0,z1,loin?0:.0011);}));
      }
      // Traverse avant inox et deux attaches latérales embouties.
      patte(.337,.300,.010,-.54,.54);
      for(const s of [-1,1]){
        const z=s*.52;
        patte(-.065,-.13,.012,z-.032,z+.032);
      }
      if(!loin){
        for(const z of [-.47,-.16,.16,.47])vis(tete,.318,surface(.318)+.009,z);
        for(const z of [-.52,.52])vis(tete,-.098,surface(-.098)+.011,z);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
