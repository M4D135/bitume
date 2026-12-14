(function(B){'use strict';B.poste=B.poste||{};
  // Planche de huit spécimens à l'échelle 1:1, sans support parasite.
  // x avant, y haut, z droite. Les pièces ont chacune leur propre matière.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 164;
  }
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque anneau est orienté positivement suivant l'axe du volume.
  // Les capuchons ont leurs propres normales, les flancs sont lissés par angle.
  function rings(p,rs,closed=false,hard=false){
    const n=rs[0].length,k=rs.length,pts=rs.flat(),faces=[],norm=pts.map(()=>[0,0,0]);
    for(let j=0;j<(closed?k:k-1);j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=((j+1)%k)*n+(i+1)%n,d=((j+1)%k)*n+i;
      faces.push([a,b,c],[a,c,d]);
    }
    const ns=faces.map(f=>{
      const v=f.map(i=>pts[i]),normal=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
      f.forEach((i,j)=>{const a=sub(v[(j+1)%3],v[j]),b=sub(v[(j+2)%3],v[j]);norm[i]=add(norm[i],mul(normal,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));});
      return normal;
    });
    const smooth=norm.map(unit);
    faces.forEach((f,j)=>p.tri.push([...f.map(i=>pts[i]),...f.map(i=>hard||dot(smooth[i],ns[j])<=1e-8?ns[j]:smooth[i])]));
    if(!closed)for(const end of [0,k-1]){
      const r=rs[end];
      // Triangulation en éventail depuis un sommet : n-2 faces par capuchon.
      for(let i=1;i<n-1;i++){
        const v=end?[r[0],r[i],r[i+1]]:[r[0],r[i+1],r[i]],m=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
        p.tri.push([...v,m,m,m]);
      }
    }
  }
  function lathe(p,x,z,profile,n,phase=0){
    rings(p,profile.map(([y,r])=>Array.from({length:n},(_,i)=>{const a=phase+TAU*i/n;return[x+r*Math.cos(a),y,z-r*Math.sin(a)];})));
  }
  function plate(p,x,z,w,d,y,h,detail,cuvette=false){
    // Chanfrein périphérique réel au premier niveau, pas une texture.
    const bevel=Math.min(h*.26,w*.035,d*.035),a=w/2,b=d/2,c=Math.min(a,b)*.15;
    const poly=detail?[[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c],[-a+c,-b],[a-c,-b],[a,-b+c]].reverse():[[a,b],[a,-b],[-a,-b],[-a,b]];
    const levels=cuvette?[[y,.94],[y+h,1],[y+h,.81],[y+h*.24,.81]]:detail?[[y,.92],[y+bevel,1],[y+h-bevel,1],[y+h,.92]]:[[y,1],[y+h,1]];
    rings(p,levels.map(([Y,s])=>poly.map(([X,Z])=>[x+X*s,Y,z+Z*s])),false,!detail);
  }
  function tube(p,path,r,n,plane,closed=false,radii=null,aplati=1){
    const k=path.length;
    rings(p,path.map((v,i)=>{
      const a=path[closed?(i+k-1)%k:Math.max(0,i-1)],b=path[closed?(i+1)%k:Math.min(k-1,i+1)];
      const w=unit(sub(b,a)),u=unit(cross(plane,w)),q=cross(w,u),s=radii?radii[i]:r;
      return Array.from({length:n},(_,j)=>{const t=TAU*j/n;return add(v,add(mul(u,s*Math.cos(t)),mul(q,s*Math.sin(t)*aplati)));});
    }),closed);
  }
  function arc(x,y,z,rx,rz,a,b,n,vertical=false,closed=false){
    return Array.from({length:n},(_,i)=>{const t=a+(b-a)*i/(closed?n:n-1);return vertical?[x+rx*Math.cos(t),y+rz*Math.sin(t),z]:[x+rx*Math.cos(t),y,z+rz*Math.sin(t)];});
  }
  function pin(p,a,b,r,n){tube(p,[a,b],r,n,Math.abs(unit(sub(b,a))[1])>.9?[0,0,1]:[0,1,0]);}
  B.poste['attaches-capot']={placement:{recul:[0,0],pas:.52,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),out=[];
      const n=loin?5:24,m=loin?4:12,phase=r()*TAU;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-attaches-capot-'+nom,tri:[],mat,couleur,groupe:'attaches-capot'};out.push(p);return p;};
      const acier=[.48,.49,.50],satin=[.34,.36,.38],alu=[.55,.57,.60];
      // 1. Attache à goupille : embase bombée, tige épaulée, anneau et broche.
      let x=-.085,z=-.18,p=piece('attache-goupille',1.25,acier.slice());
      lathe(p,x,z,loin?[[0,.025],[.004,.025]]:[[0,.023],[.001,.026],[.003,.026],[.004,.023],[.005,.011]],n,phase);
      lathe(p,x,z,loin?[[.003,.007],[.034,.007]]:[[.003,.010],[.009,.010],[.011,.006],[.029,.006],[.034,.004]],n,phase);
      tube(p,arc(x+.018,.029,z,.016,.011,0,TAU,loin?6:20,false,true),.0018,m,[0,1,0],true);
      pin(p,[x-.009,.028,z],[x+.017,.028,z],.002,m);
      // 2. Attache à palette affleurante : cuvette biseautée, bras et pivot.
      x=-.085;z=-.06;p=piece('attache-palette',1.125,satin.slice());
      plate(p,x,z,.084,.052,0,.006,!loin,true);
      plate(p,x-.005,z,.057,.024,.0016,.009,!loin);
      pin(p,[x+.026,.009,z-.022],[x+.026,.009,z+.022],.004,m);
      if(!loin){for(const dz of [-.018,.018])lathe(p,x-.032,z+dz,[[.0058,.0038],[.007,.003],[.0076,.002]],12,phase);}
      // 3. Rivet à tête bombée (10 mm), fût et collet serti.
      x=-.085;z=.06;p=piece('rivet-bombe',1.25,alu.slice());
      lathe(p,x,z,loin?[[0,.0027],[.011,.0027],[.012,.005],[.015,.002]]:[[0,.0025],[.009,.0025],[.010,.005],[.011,.005],[.013,.0046],[.0145,.0031],[.015,.0011]],n,phase);
      // 4. Rivet aéronautique fraisé, cône à 100° et petite tête plane.
      x=-.085;z=.18;p=piece('rivet-fraise',1.125,[.45,.47,.49]);
      lathe(p,x,z,loin?[[0,.0025],[.009,.0025],[.012,.005]]:[[0,.0025],[.0085,.0025],[.0092,.0027],[.0115,.0054],[.012,.0054],[.0124,.0049]],n,phase+.1);
      // 5. Charnière à trois nœuds, ailes déployées, gonds séparés.
      x=.085;z=-.18;p=piece('charniere-trois-noeuds',1.125,satin.slice());
      for(const s of [-1,1])plate(p,x+s*.026,z,.045,.054,0,.004,!loin);
      for(const [a,b] of [[-.027,-.010],[-.008,.008],[.010,.027]])pin(p,[x,.007,z+a],[x,.007,z+b],.006,m);
      if(!loin){pin(p,[x,.007,z-.030],[x,.007,z+.030],.0028,12);for(const dx of [-.036,.036])for(const dz of [-.017,.017])lathe(p,x+dx,z+dz,[[.0038,.004],[.005,.0035],[.0055,.0018]],12,phase);}
      // 6. Charnière à sangle : deux feuilles asymétriques et axe transversal.
      x=.085;z=-.06;p=piece('charniere-sangle',1.125,[.40,.42,.44]);
      plate(p,x-.022,z,.039,.037,0,.004,!loin);plate(p,x+.035,z,.063,.024,0,.004,!loin);
      pin(p,[x,.006,z-.019],[x,.006,z+.019],.005,m);
      if(!loin){for(const dx of [-.033,.020,.051])lathe(p,x+dx,z,[[.0038,.0045],[.005,.004],[.0057,.002]],12,phase);}
      // 7. Coupe de joint EPDM : profil en D incurvé, creux ouvert aux deux bouts.
      x=.085;z=.06;p=piece('joint-epdm',7.25,[.025,.027,.028]);
      const len=.102,segments=loin?3:8,section=loin?[[0,-.007],[.010,-.005],[.012,.004],[0,.007]]:[[0,-.008],[.002,-.009],[.005,-.006],[.010,-.006],[.014,-.003],[.015,.001],[.013,.005],[.009,.007],[.004,.006],[0,.008]];
      const courbe=.005+.002*r();
      // Plan du profil Y/Z : sens positif suivant +X, surface inférieure à y=0.
      // Le retour intérieur inverse la marche longitudinale, pas le profil.
      const profil=(interieur)=>Array.from({length:segments},(_,i)=>{const t=i/(segments-1),q=courbe*Math.sin(Math.PI*t);return section.map(([Y,Z])=>[x+len*(t-.5),interieur?.007+(Y-.007)*.52:Y,z+q+Z*(interieur?.55:1)]);});
      rings(p,loin?profil(false):profil(false).concat(profil(true).reverse()),!loin);
      // 8. Crochet de sécurité forgé : semelle, corps aplati recourbé et bec effilé.
      x=.085;z=.18;p=piece('crochet-securite',1.125,[.29,.31,.33]);
      plate(p,x-.020,z,.048,.032,0,.004,!loin);
      const path=arc(x+.002,.024,z,.022,.018,Math.PI,0,loin?6:22,true,false);
      path.unshift([x-.020,.003,z]);path.push([x+.019,.015,z]);
      tube(p,path,.004,m,[0,0,1],false,path.map((_,i)=>i===path.length-1?.002:i===path.length-2?.0034:.0045),.72);
      if(!loin){for(const dz of [-.010,.010])lathe(p,x-.034,z+dz,[[.0038,.0034],[.005,.003],[.0055,.0015]],12,phase);}
      return out;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
