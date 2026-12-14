(function(B){'use strict';B.poste=B.poste||{};
  // Slick arrière chaud, axe de roue z ; la carcasse reste ouverte au centre.
  // Profil (rayon, z), unités SI. La coiffe lisse a encore 2 mm de gomme.
  const TAU=2*Math.PI, R=.325;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 181;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, sur chaque volume séparément. Pas de
  // moyenne entre la carcasse et la pellicule, ni entre deux brûlures.
  function mesh(piece,p,f,surface){
    const n=p.map(()=>[0,0,0]);
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){
        const u=sub(p[t[(j+1)%3]],p[t[j]]),v=sub(p[t[(j+2)%3]],p[t[j]]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)n[t[j]][k]+=d[k]*w;
      }
    }
    const l=n.map(unit);
    for(const t of f)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>surface&&t.every(k=>k%4===1||k%4===2)?surface(p[i]):l[i])]);
  }
  function facesTube(n,m,ferme){
    const f=[];
    for(let i=0;i<(ferme?n:n-1);i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,b,c],[a,c,d]);
    }
    if(!ferme){const e=(n-1)*m;f.push([0,1,2],[0,2,3],[e,e+2,e+1],[e,e+3,e+2]);}
    return f;
  }
  B.poste['pneu-use']={
    placement:{recul:[.4,1.8],pas:2.4,souplesse:0,rayon:.36,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,N=loin?16:44;
      const r=rng(seed(o.graine)),phase=TAU*r(),phase2=TAU*r(),pieces=[];
      function piece(nom,couleur){const p={nom:'poste-pneu-use-'+nom,tri:[],mat:7.25,couleur,groupe:'pneu-use'};pieces.push(p);return p;}
      // Faible faux-rond axial thermique, limité au ventre du flanc.
      function pos(i,ray,z,ventre=0){
        const a=i*TAU/N;
        let y=R+ray*Math.sin(a);
        if(y>=0&&y<.018)y*=1-.65*(1-y/.018)**2;
        const dilation=ventre*(.0028*Math.sin(3*a+phase)+.0012*Math.cos(5*a+phase2));
        return [ray*Math.cos(a),y,z+Math.sign(z)*dilation];
      }
      const profil=loin?[[.194,-.101],[.252,-.144,1],[.3222,-.103],[.325,0],[.3222,.103],[.252,.144,1],[.194,.101]]:
        [[.193,-.101],[.197,-.112],[.211,-.116],[.252,-.144,1],[.295,-.137,.45],[.321,-.103],[.323,0],[.321,.103],[.295,.137,.45],[.252,.144,1],[.211,.116],[.197,.112],[.193,.101],[.190,0]];
      function anneau(p,pr){
        const pts=[];for(let i=0;i<N;i++)for(const [rad,z,v] of pr)pts.push(pos(i,rad,z,v));
        mesh(p,pts,facesTube(N,pr.length,true));
      }
      anneau(piece('carcasse',[.022,.020,.019]),profil);
      if(!loin)anneau(piece('bande-lissee-2mm',[.025,.023,.021]),[
        [.3208,-.103],[.3222,-.103],[.325,0],[.3222,.103],[.3208,.103],[.3228,0]
      ]);
      // Gomme brunie : longues macules minces, fermées et posées sur la
      // couronne par stations angulaires. Elles ne suivent pas une sculpture.
      const bruns=[piece('gomme-brunie',[.039,.026,.018]),piece('gomme-cuite',[.032,.024,.018])];
      const starts=loin?[1,6]:[1,8,15,23,37,5,29];
      starts.forEach((start,k)=>{
        const cote=k%2?-1:1,centre=cote*(.036+.030*r()),largeur=(k>=5?.31:1)*(.009+.010*r());
        const len=loin||k>=5?1:3+(r()>.5?1:0),p=[];
        for(let j=0;j<=len;j++){
          const w=largeur*(loin?.6+.25*r():j===0||j===len?.18+.19*r():.55+.72*r()),c=centre+.017*(r()-.5);
          const zl=Math.max(cote>0?.006:-.102,c-w),zr=Math.min(cote>0?.102:-.006,c+w);
          const surface=z=>.325-.0028*Math.abs(z)/.103;
          p.push(pos(start+j,surface(zl)-.00025,zl),pos(start+j,surface(zl)+.00016,zl),
            pos(start+j,surface(zr)+.00016,zr),pos(start+j,surface(zr)-.00025,zr));
        }
        // La coloration est plaquée : sa face visible garde la normale
        // de la couronne et ne se comporte pas comme un relief en saillie.
        mesh(bruns[k%2],p,facesTube(len+1,4,false),q=>{
          const h=Math.hypot(q[0],q[1]-R);
          return unit([q[0]/h,(q[1]-R)/h,.0028/.103*Math.sign(q[2])]);
        });
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
