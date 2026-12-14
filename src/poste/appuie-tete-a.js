(function(B){'use strict';B.poste=B.poste||{};
  const NOM='appuie-tete-a', PI=Math.PI, TAU=2*PI;
  const sub=(a,b)=>a.map((x,i)=>x-b[i]), add=(a,b)=>a.map((x,i)=>x+b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // Normales par angle, sans lissage entre volumes indépendants.
  function mesh(piece,p,f){
    const ns=p.map(()=>[0,0,0]);
    for(const t of f){
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++){
        const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const n=ns.map(unit);
    for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],n[a],n[b],n[c]]);
  }
  // Contour trapézoïdal adouci : largeur plus forte aux épaules.
  // u = droite, v = haut ; inclinaison arrière de 12 degrés environ.
  function forme(u,v){
    const U=u*Math.sqrt(1-.20*v**4),V=v*Math.sqrt(1-(.16+.045*v)*u**4);
    return [.034-.027*V,.183+.128*V,U*(.138-.022*V)];
  }
  function devant(u,v){
    const p=forme(u,v);
    const gonfle=.021*(1-u*u)*(1-v*v)+.0045*Math.abs(Math.cos(1.5*PI*u)*Math.sin(PI*v));
    p[0]+=gonfle;return p;
  }
  function contour(n){
    const r=[];for(let i=0;i<n;i++)r.push([-1,-1+2*i/n]);
    for(let i=0;i<n;i++)r.push([-1+2*i/n,1]);
    for(let i=0;i<n;i++)r.push([1,1-2*i/n]);
    for(let i=0;i<n;i++)r.push([1-2*i/n,-1]);return r;
  }
  function pont(f,a,b){
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;f.push([a[j],a[i],b[i]],[a[j],b[i],b[j]]);}
  }
  function anneau(p,uv,dx,s){return uv.map(([u,v])=>{
    const q=forme(u,v),i=p.length;p.push([q[0]+dx,.183+(q[1]-.183)*s,q[2]*s]);return i;
  });}
  function cap(p,f,r,centre,avant){const k=p.length;p.push(centre);for(let i=0;i<r.length;i++){
    const j=(i+1)%r.length;f.push(avant?[k,r[i],r[j]]:[k,r[j],r[i]]);
  }}
  function coussin(piece,n){
    const p=[],f=[],w=n+1;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)p.push(devant(-1+2*i/n,-1+2*j/n));
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=j*w+i,b=a+w;f.push([a,b,b+1],[a,b+1,a+1]);
    }
    const uv=contour(n),bord=[];
    for(let i=0;i<n;i++)bord.push(i*w);
    for(let i=0;i<n;i++)bord.push(n*w+i);
    for(let i=0;i<n;i++)bord.push((n-i)*w+n);
    for(let i=0;i<n;i++)bord.push(n-i);
    const r=anneau(p,uv,-.009,1.022),s=anneau(p,uv,-.032,.977);
    pont(f,bord,r);pont(f,r,s);cap(p,f,s,[-.010,.183,0],false);mesh(piece,p,f);
  }
  function coque(piece,n){
    const p=[],f=[],uv=contour(n);
    const a=anneau(p,uv,-.024,1.045),b=anneau(p,uv,-.052,1.025),c=anneau(p,uv,-.067,.89);
    cap(p,f,a,[.010,.183,0],true);pont(f,a,b);pont(f,b,c);cap(p,f,c,[-.042,.183,0],false);mesh(piece,p,f);
  }
  // Passepoil fermé autour du raccord cuir/coque.
  function passepoil(piece){
    const p=[],f=[],uv=contour(12);
    const a=anneau(p,uv,-.008,1.022),b=anneau(p,uv,-.011,1.033),
      c=anneau(p,uv,-.014,1.022),d=anneau(p,uv,-.011,1.011);
    pont(f,a,b);pont(f,b,c);pont(f,c,d);pont(f,d,a);mesh(piece,p,f);
  }
  // Cylindres et points de fil en volume fermé. Les extrémités sont
  // biseautées ; pour le fil la section est volontairement minuscule.
  function cyl(piece,a,b,ra,rb,n){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const p=[],f=[],r=[],s=[];
    for(let k=0;k<2;k++)for(let i=0;i<n;i++){
      const t=TAU*i/n,rad=k?rb:ra;
      (k?s:r).push(p.length);p.push(add(k?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),rad)));
    }
    // La section tourne autour de +w ; la première calotte regarde -w.
    for(let i=1;i<n-1;i++)f.push([r[0],r[i+1],r[i]],[s[0],s[i],s[i+1]]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([r[i],r[j],s[j]],[r[i],s[j],s[i]]);}
    mesh(piece,p,f);
  }
  function fil(piece,u,v,du,dv){
    const a=devant(u-du,v-dv),b=devant(u+du,v+dv);
    a[0]+=.0012;b[0]+=.0012;cyl(piece,a,b,.00058,.00058,3);
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.35,souplesse:0,rayon:.17,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const g=graine(o.graine), patine=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.003;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,mat,couleur,groupe:NOM,tri:[]};pieces.push(p);return p;};
      const cuir=piece('cuir-matelasse',28,[.024+patine,.023+patine,.022+patine]);
      coussin(cuir,loin?6:18);
      coque(piece('coque-rigide',7.375,[.018,.019,.020]),loin?3:12);
      const fix=piece('deux-fixations',7,[.044,.045,.046]);
      for(const z of [-.092,.092])cyl(fix,[-.016,0,z],[-.016,.079,z],.009,.010,loin?5:12);
      if(!loin){
        const bague=piece('bagues',7.375,[.022,.023,.024]);
        for(const z of [-.092,.092])cyl(bague,[-.016,.042,z],[-.016,.068,z],.014,.013,10);
        const vis=piece('vis',1.125,[.10,.095,.089]);
        for(const z of [-.092,.092])cyl(vis,[-.028,.055,z],[-.034,.055,z],.0055,.0048,8);
        passepoil(piece('passepoil',28,[.029,.027,.025]));
        const couture=piece('coutures',29.125,[.045,.042,.038]);
        for(const u of [-1/3,1/3])for(let i=0;i<15;i++)fil(couture,u,-.87+i*.116,0,.022);
        for(let i=0;i<15;i++)if(i!==4&&i!==10)fil(couture,-.87+i*.116,0,.022,0);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
