(function(B){'use strict';B.poste=B.poste||{};
  // Bas de caisse longitudinal : avant +x, haut +y, extérieur +z.
  // La lèvre démontable garde exactement 40 mm aux deux entrées.
  const NOM='degaagement-sol', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  // Sections convexes dans le plan yz, sens vu depuis -x. Les plis des
  // bouchons restent nets ; les flancs ont des normales pondérées par angle.
  function loft(p,rings){
    const m=rings[0].length,n=rings.length,pts=rings.flat(),norm=pts.map(()=>[0,0,0]),fs=[];
    for(let i=0;i<n-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;
      fs.push([a,d,c],[a,c,b]);
    }
    for(const f of fs){
      const [a,b,c]=f.map(i=>pts[i]),normal=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const k=f[j],u=sub(pts[f[(j+1)%3]],pts[k]),v=sub(pts[f[(j+2)%3]],pts[k]);
        norm[k]=add(norm[k],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=norm.map(unit);
    for(const [a,b,c] of fs)face(p,pts[a],pts[b],pts[c],ns[a],ns[b],ns[c]);
    for(let j=1;j<m-1;j++){
      face(p,pts[0],pts[j],pts[j+1]);
      const k=(n-1)*m;face(p,pts[k],pts[k+j+1],pts[k+j]);
    }
  }
  function section(x,y0,y1,zi,zo,zt,by,bz,loin){
    const a=loin?[[y0,zi],[y0,zo],[y1,zt],[y1,zi]]:
      [[y0+by,zi],[y0,zi+bz],[y0,zo-bz],[y0+by,zo],
       [y1-by,zt],[y1,zt-bz],[y1,zi+bz],[y1-by,zi]];
    return a.map(([y,z])=>[x,y,z]);
  }
  function bloc(p,x0,x1,y0,y1,z0,z1,b,loin){
    loft(p,[x0,x1].map(x=>section(x,y0,y1,z0,z1,z1,b,b,loin)));
  }
  // Axe orienté, faces latérales lissées et disques plans indépendants.
  function cyl(p,a,b,r,n){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const ns=[],aa=[],bb=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n,k=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
      ns.push(k);aa.push(add(a,mul(k,r)));bb.push(add(b,mul(k,r)));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;face(p,aa[i],aa[j],bb[j],ns[i],ns[j],ns[j]);face(p,aa[i],bb[j],bb[i],ns[i],ns[j],ns[i]);
    }
    for(let i=1;i<n-1;i++){face(p,aa[0],aa[i+1],aa[i]);face(p,bb[0],bb[i],bb[i+1]);}
  }
  const forme=x=>1-Math.pow(Math.abs(x),2.6);
  const sol=x=>.04+.008*forme(x);
  const haut=x=>.108+.099*forme(x);
  const bord=x=>.071+.058*forme(x);
  const stations=(l,fin)=>l?[-fin,-fin*.5,fin*.5,fin]:[-fin,-fin*.978,-fin*.94,-fin*.86,-fin*.72,-fin*.50,-fin*.25,0,fin*.25,fin*.50,fin*.72,fin*.86,fin*.94,fin*.978,fin];
  B.poste[NOM]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:1.04,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const nuance=(g%101)/100;
      const caisse=piece('caisse',17,[.065+.012*nuance,.076+.012*nuance,.088+.012*nuance]);
      const carbone=piece('levre-carbone',7.125,[.031,.034,.039]);
      const joint=piece('joint',7.25,[.012,.013,.014]);
      loft(caisse,stations(loin,.977).map(x=>section(x,sol(x)+.020,haut(x),-.080-.012*forme(x),bord(x),bord(x)-.026-.012*forme(x),.008,.008,loin)));
      loft(carbone,stations(loin,1).map(x=>section(x,sol(x),sol(x)+.011+.006*forme(x),-.086-.018*forme(x),bord(x)+.021+.012*forme(x),bord(x)+.017+.010*forme(x),.0025,.0045,loin)));
      loft(joint,(loin?[-.973,0,.973]:[-.973,-.82,-.50,0,.50,.82,.973]).map(x=>section(x,sol(x)+.010+.006*forme(x),sol(x)+.021,-.078-.010*forme(x),bord(x)-.001,bord(x)-.002,.001,.003,loin)));
      const socles=piece('loquets-embases',1.125,[.105,.120,.137]);
      const leviers=piece('loquets-leviers',1.125,[.23,.255,.28]);
      const agrafes=piece('loquets-crochets',1.25,[.37,.40,.43]);
      const pivots=loin?null:piece('loquets-axes',1.25,[.38,.40,.42]);
      const vis=loin?null:piece('loquets-vis',1.125,[.20,.22,.24]);
      const appuis=loin?null:piece('loquets-gaches',1.125,[.16,.18,.20]);
      const retenues=loin?null:piece('loquets-retenues',7,[.045,.049,.052]);
      for(const x of [-.76,-.27,.27,.76]){
        const y=sol(x)+.055,z=bord(x)-.003;
        bloc(socles,x-.029,x+.029,y-.014,y+.020,z-.017,z+.009,.002,loin);
        if(loin){
          bloc(leviers,x-.023,x+.024,y-.009,y+.009,z+.008,z+.019,.001,true);
          bloc(agrafes,x+.011,x+.023,sol(x)+.014,y-.006,z+.016,z+.022,.001,true);
          continue;
        }
        loft(leviers,[-.025,-.020,.014,.023,.027].map((dx,i)=>{
          const dy=[.001,.003,.002,-.002,-.005][i],d=[.005,.008,.008,.006,.003][i];
          return section(x+dx,y+dy-d,y+dy+d,z+.010,z+.023,z+.021,.0015,.0015,false);
        }));
        cyl(pivots,[x-.016,y+.002,z+.006],[x-.016,y+.002,z+.025],.005,12);
        cyl(retenues,[x-.016,y+.002,z+.0248],[x-.016,y+.002,z+.0255],.0024,6);
        cyl(agrafes,[x+.019,y-.004,z+.019],[x+.026,sol(x)+.021,z+.024],.0032,8);
        cyl(agrafes,[x+.026,sol(x)+.021,z+.024],[x+.017,sol(x)+.015,z+.024],.003,8);
        bloc(appuis,x+.008,x+.030,sol(x)+.012,sol(x)+.019,z+.015,z+.030,.0015,false);
        for(const dx of [-.023,.023])cyl(vis,[x+dx,y+.013,z+.008],[x+dx,y+.013,z+.011],.0034,6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
