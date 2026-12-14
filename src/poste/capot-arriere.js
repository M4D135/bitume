(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'capot-arriere', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const HAUT=[0,1,0], BAS=[0,-1,0];
  function graine(g) {
    if (typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if (typeof g==='string') { let h=2166136261; for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0; }
    return 46;
  }
  // Triangles orientes ; normales analytiques sur les surfaces lisses,
  // plis francs sur les coupes, les plats de vis et les bords de grille.
  function tri(p,a,b,c,dir,na,nb,nc) {
    let n=cross(sub(b,a),sub(c,a));
    if(dot(n,dir)<0) { [b,c]=[c,b]; [nb,nc]=[nc,nb]; n=mul(n,-1); }
    n=unit(n); p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,dir,ns) {
    tri(p,a,b,c,dir,ns?.[0],ns?.[1],ns?.[2]);
    tri(p,a,c,d,dir,ns?.[0],ns?.[2],ns?.[3]);
  }
  // Capot de 1,4 m dans x et 1 m dans z. Arriere = x negatif.
  function bosse(x,z) { return .042*Math.exp(-(((x+.05)/.49)**4)-((z/.225)**4)); }
  function h(x,z) { return .19+.038*(1-(x/.7)**2)+.075*(1-(z/.5)**2)+.018*x/.7+bosse(x,z); }
  function normale(x,z) { const b=bosse(x,z); return unit([.076*x/.49-.018/.7+4*b*((x+.05)/.49)**3/.49,1,.15*z/.25+4*b*(z/.225)**3/.225]); }
  function coin(x,z) {
    const u=Math.max(0,(Math.abs(x)-.64)/.06), v=Math.max(0,(Math.abs(z)-.44)/.06);
    return [x-Math.sign(x)*.06*u*(1-Math.sqrt(1-.5*v*v)),z-Math.sign(z)*.06*v*(1-Math.sqrt(1-.5*u*u))];
  }
  function point(x,z,d=0) { return [x,h(x,z)+d,z]; }
  const X0=-.44,X1=-.32,ZC=.255,ZH=.013;
  const vents=[-ZC,ZC];
  function coque(p,loin) {
    const xs=loin?[-.7,X0,X1,.14,.7]:[-.7,-.67,-.59,X0,X1,-.18,.05,.27,.5,.62,.67,.7];
    const zs=loin?[-.5,-ZC-ZH,-ZC+ZH,0,ZC-ZH,ZC+ZH,.5]:[-.5,-.47,-.40,-ZC-ZH,-ZC+ZH,-.12,0,.12,ZC-ZH,ZC+ZH,.40,.47,.5];
    const haut=xs.map(x=>zs.map(z=>{const [a,b]=coin(x,z);return point(a,b);}));
    const bas=haut.map(col=>col.map(a=>add(a,[0,-.007,0])));
    const ouvert=(i,j)=>i<0||j<0||i>=xs.length-1||j>=zs.length-1||
      (xs[i]===X0 && xs[i+1]===X1 && vents.some(z=>zs[j]===z-ZH && zs[j+1]===z+ZH));
    for(let i=0;i<xs.length-1;i++) for(let j=0;j<zs.length-1;j++) {
      if(ouvert(i,j))continue;
      const ids=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
      const a=ids.map(([k,l])=>haut[k][l]), b=ids.map(([k,l])=>bas[k][l]);
      const n=a.map(v=>normale(v[0],v[2]));
      quad(p,...a,HAUT,n);quad(p,...b,BAS,n.map(v=>mul(v,-1)));
      const voisins=[[i,j-1],[i+1,j],[i,j+1],[i-1,j]];
      for(let k=0;k<4;k++) if(ouvert(...voisins[k])) {
        const l=(k+1)%4, e=sub(a[l],a[k]);
        quad(p,a[k],a[l],b[l],b[k],[e[2],0,-e[0]]);
      }
    }
  }
  // Cadre moulé en pente vers le tamis, ouverture traversante.
  function cadre(p,cx,cz) {
    const ring=(rx,rz,d)=>[[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]].map(([x,z])=>point(cx+x,cz+z,d));
    const a=ring(.062,.015,.0018), e0=ring(.0605,.0135,.0026), b=ring(.0475,.0054,-.0056), c=ring(.062,.015,-.002), d=ring(.0475,.0054,-.009);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4, e=sub(a[j],a[i]), out=[e[2],0,-e[0]];
      quad(p,a[i],a[j],e0[j],e0[i],HAUT);quad(p,e0[i],e0[j],b[j],b[i],HAUT);quad(p,c[i],c[j],d[j],d[i],BAS);
      quad(p,a[i],a[j],c[j],c[i],out);quad(p,b[i],b[j],d[j],d[i],mul(out,-1));
    }
  }
  // Vrai nid d'abeille perforé : ouverture de 5 mm entre deux plats.
  // Les cellules adjacentes partagent exactement les sommets de leur contour.
  function grille(p,cx,cz) {
    const R=.0036, r=.005/Math.sqrt(3), ux=Math.sqrt(3)*R/2, uz=R/2;
    const offsets=[[1,1],[0,2],[-1,1],[-1,-1],[0,-2],[1,-1]];
    const outer=new Map(), edges=new Map();
    const coord=(u,v)=>[cx+(u-15.5)*ux,cz+(v-1.5)*uz];
    const paire=(x,z)=>[point(x,z,-.0065),point(x,z,-.0082)];
    function sommet(u,v) {
      const k=u+','+v;
      if(!outer.has(k))outer.set(k,{k,p:paire(...coord(u,v))});
      return outer.get(k);
    }
    for(let row=0;row<2;row++)for(let col=0;col<16;col++) {
      const u=2*col+row,v=3*row, [x,z]=coord(u,v);
      const a=offsets.map(([i,j])=>sommet(u+i,v+j));
      const b=offsets.map(([i,j])=>paire(x+i*ux*r/R,z+j*uz*r/R));
      for(let i=0;i<6;i++) {
        const j=(i+1)%6, A=a[i], D=a[j], I=b[i], J=b[j];
        quad(p,A.p[0],D.p[0],J[0],I[0],HAUT);
        quad(p,A.p[1],D.p[1],J[1],I[1],BAS);
        quad(p,I[0],J[0],J[1],I[1],[x-(I[0][0]+J[0][0])/2,0,z-(I[0][2]+J[0][2])/2]);
        const key=A.k<D.k?A.k+'|'+D.k:D.k+'|'+A.k;
        if(edges.has(key))edges.delete(key);else edges.set(key,[A,D,x,z]);
      }
    }
    for(const [A,D,x,z] of edges.values())quad(p,A.p[0],D.p[0],D.p[1],A.p[1],[(A.p[0][0]+D.p[0][0])/2-x,0,(A.p[0][2]+D.p[0][2])/2-z]);
  }
  // Prisme rectangulaire fermé ; surface de montage suivant éventuellement le galbe.
  function boite(p,x0,x1,z0,z1,y0,y1) {
    const pts=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    const at=(y,x,z)=>[x,typeof y==='function'?y(x,z):y,z];
    const a=pts.map(([x,z])=>at(y1,x,z)),b=pts.map(([x,z])=>at(y0,x,z));
    quad(p,...a,HAUT);quad(p,...b,BAS);
    for(let i=0;i<4;i++) {const j=(i+1)%4,e=sub(a[j],a[i]);quad(p,a[i],a[j],b[j],b[i],[e[2],0,-e[0]]);}
  }
  // Tube plein, flanc lissé et deux fonds plats, sans triangle dégénéré.
  function tube(p,a,b,r,n,angle=0) {
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])<.9?HAUT:[1,0,0])),v=cross(w,u);
    const ns=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(angle+i*TAU/n)),mul(v,Math.sin(angle+i*TAU/n))));
    const x=ns.map(t=>add(a,mul(t,r))),y=ns.map(t=>add(b,mul(t,r)));
    for(let i=0;i<n;i++) {
      const j=(i+1)%n, d=add(ns[i],ns[j]);
      quad(p,x[i],x[j],y[j],y[i],d,[ns[i],ns[j],ns[j],ns[i]]);
    }
    for(let i=1;i<n-1;i++){tri(p,x[0],x[i],x[i+1],mul(w,-1));tri(p,y[0],y[i],y[i+1],w);}
  }
  B.poste[NOM]={
    placement:{recul:[1,2],pas:1.8,souplesse:0,rayon:.87,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=graine(o.graine), phase=(g%360)*Math.PI/180, teinte=1+((Math.imul(g,2654435761)>>>0)/4294967296-.5)*.09;
      const pieces=[];
      const p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      coque(p('coque',7.125,[.054*teinte,.057*teinte,.061*teinte]),loin);
      const cadres=p('cadres',7.375,[.018,.020,.023]), tamis=p('grillage',1.125,[.082,.088,.095]);
      for(const z of vents) {
        cadre(cadres,-.38,z);
        if(loin) {
          // A distance, deux fils representatifs par évent : pas de moiré de 5 mm.
          for(const d of [-.018,.018])boite(tamis,-.38+d-.0009,-.38+d+.0009,z-.0056,z+.0056,(x,z)=>h(x,z)-.0082,(x,z)=>h(x,z)-.0065);
        }else grille(tamis,-.38,z);
      }
      const char=p('charnieres',1.125,[.24,.25,.27]),axes=p('axes',1.25,[.48,.49,.5]);
      const corps=p('verins-corps',7,[.027,.029,.031]),tiges=p('verins-tiges',1.25,[.53,.55,.57]);
      const fix=p('fixations',7.375,[.027,.03,.032]);
      const renforts=loin?null:p('renforts',7.125,[.032,.035,.038]);
      const vis=loin?null:p('vis',1.25,[.36,.37,.38]);
      for(const s of [-1,1]) {
        const z=s*.32,x=-.642, y=h(x,z)-.025;
        boite(char,x-.033,x+.045,z-.037,z+.037,y-.009,y);
        boite(char,x-.011,x+.058,z-.028,z+.028,(x,z)=>h(x,z)-.019,(x,z)=>h(x,z)-.007);
        tube(axes,[x,y,z-.045],[x,y,z+.045],.0075,loin?4:8);
        const q=s*.405,a=[-.54,.020,q],b=[-.075,h(-.075,q)-.023,q],m=mix(a,b,.64);
        boite(fix,a[0]-.028,a[0]+.028,q-.021,q+.021,0,.018);
        tube(corps,a,m,.013,loin?4:9);
        tube(tiges,m,b,.0055,loin?4:8);
        boite(fix,b[0]-.026,b[0]+.026,q-.018,q+.018,b[1]-.008,b[1]+.016);
        if(!loin) {
          tube(corps,mix(a,b,.617),mix(a,b,.653),.0145,6);
          for(const e of [a,b])tube(axes,add(e,[0,0,-.011]),add(e,[0,0,.011]),.008,6);
          for(const xx of [x-.016,x+.026])tube(vis,[xx,y-.013,z],[xx,y-.009,z],.005,6,phase);
          boite(renforts,-.29,.49,s*.36-.009,s*.36+.009,(x,z)=>h(x,z)-.029,(x,z)=>h(x,z)-.007);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
