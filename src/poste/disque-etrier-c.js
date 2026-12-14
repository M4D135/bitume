(function(B){'use strict';B.poste=B.poste||{};
  // Frein de monoplace, axe de roue Z, centre à 140 mm du sol.
  const NOM='disque-etrier-c', TAU=2*Math.PI, Y=.14;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=(r,a,z)=>[r*Math.cos(a),Y+r*Math.sin(a),z];
  const P=(x,y,z)=>[x,Y+y,z];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Soudure numérique des sommets; lissage pondéré par l'angle, sans lisser les plis francs.
  function mesh(piece,build,brake=false){
    const p=[],f=[],map=new Map();
    function id(v){const q=v.map(x=>Math.round(x*1e10)/1e10||0),k=q.join(',');
      if(!map.has(k)){map.set(k,p.length);p.push(q);}return map.get(k);}
    function tri(a,b,c,flip=false){const t=[id(a),id(b),id(c)];if(flip)[t[1],t[2]]=[t[2],t[1]];f.push(t);}
    function quad(a,b,c,d,flip=false){tri(a,b,c,flip);tri(a,c,d,flip);}
    build(tri,quad);
    const adj=p.map(()=>[]), normals=f.map((t,i)=>{
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);});return n;
    });
    f.forEach((t,i)=>{const n=normals[i],ns=t.map(v=>{
      let s=[0,0,0];for(const [j,w] of adj[v])if(dot(n,normals[j])>.57&&(!brake||(Math.abs(n[2])>.9998)===(Math.abs(normals[j][2])>.9998)))s=add(s,mul(normals[j],w));
      return unit(s);
    });piece.tri.push([...t.map(v=>p[v]),...ns]);});
  }
  // Révolution d'un profil fermé, ordonné face avant, diamètre extérieur, face arrière.
  function lathe(piece,profile,n){mesh(piece,(_,q)=>{
    const rings=profile.map(([r,z])=>Array.from({length:n},(_,i)=>polar(r,TAU*i/n,z)));
    rings.forEach((a,k)=>{const b=rings[(k+1)%rings.length];for(let i=0;i<n;i++){const j=(i+1)%n;q(a[i],b[i],b[j],a[j]);}});
  });}
  // Chaque secteur contient une vraie ouverture; les bandes intermédiaires sont creusées.
  function plate(piece,zc,low,front,phase){
    const n=low?8:12, step=TAU/n, gap=low?0:.012, r0=low?.075:.076,r1=low?.14:.1388,rm=.107;
    const hi=zc+.004,lo=zc-.004;
    const theta=(a,r)=>a+(low?0:.16*(r-r1)/(.14-.075));
    const at=(r,a,z)=>polar(r,theta(a,r),z);
    mesh(piece,(_,q)=>{
      const angles=[];
      for(let k=0;k<n;k++){
        const a=k*step+gap,b=(k+.5)*step,c=(k+1)*step-gap;
        const outline=low?[[r0,a],[r1,a],[r1,b],[r1,c],[r0,c],[r0,b]]:
          [[r0,a],[rm,a],[r1,a],[r1,b],[r1,c],[rm,c],[r0,c],[r0,b]];
        const center=at(.105+.007*Math.sin(k*2.399963+phase),b,0),radius=low?.0046:.0041;
        const rim=z=>outline.map(([r,t])=>at(r,t,z));
        const hole=(z,r)=>rim(0).map(v=>{const d=unit(sub(v,center));return [center[0]+r*d[0],center[1]+r*d[1],z];});
        const top=hole(hi-(front&&!low?.0007:0),radius),bottom=hole(lo+(!front&&!low?.0007:0),radius);
        for(const z of [hi,lo]){
          const bevel=!low&&(front?z===hi:z===lo),edge=rim(z),h=hole(z,radius+(bevel?.0007:0)),inner=z===hi?top:bottom;
          for(let i=0;i<edge.length;i++){const j=(i+1)%edge.length;
            q(edge[i],edge[j],h[j],h[i],z===lo);
            if(bevel)q(h[i],h[j],inner[j],inner[i],z===lo);
          }
        }
        for(let i=0;i<top.length;i++){const j=(i+1)%top.length;q(top[i],top[j],bottom[j],bottom[i]);}
        angles.push(a,b);if(!low){angles.push(c,(k+1)*step);
          // V arrondi au fond par les normales; la rainure s'efface avant le bord.
          const aa=[c,(k+1)*step,(k+1)*step+gap],rr=[r0,rm,r1];
          for(const z of [hi,lo]){const v=rr.map((r,j)=>aa.map((t,i)=>at(r,t,z+(i===1&&j===1?(z===hi?-.00135:.00135):0))));
            for(let j=0;j<2;j++)for(let i=0;i<2;i++)q(v[j][i],v[j+1][i],v[j+1][i+1],v[j][i+1],z===lo);
          }
        }
      }
      for(let i=0;i<angles.length;i++){
        const a=angles[i],b=angles[(i+1)%angles.length];
        const outer=low?[[r1,hi],[r1,lo]]:[[r1,hi],[.14,hi-.0012],[.14,lo+.0012],[r1,lo]];
        for(let k=0;k<outer.length-1;k++){
          const [r,z]=outer[k],[s,w]=outer[k+1];
          // Même angle physique au bord du chanfrein, sinon le raccord vrille.
          const v=(rr,zz,t)=>polar(rr,theta(t,r1),zz);
          q(v(r,z,a),v(s,w,a),v(s,w,b),v(r,z,b));
        }
        q(at(r0,a,hi),at(r0,b,hi),at(r0,b,lo),at(r0,a,lo));
      }
    },true);
  }
  // Prisme convexe à lèvres chanfreinées. Le contour est dans le plan de roue.
  function prism(piece,xy,z0,z1,bevel=0,shrink=.9){mesh(piece,(t,q)=>{
    const c=mul(xy.reduce((s,v)=>add(s,v),[0,0]),1/xy.length);
    const levels=bevel?[[z0,shrink],[z0+bevel,1],[z1-bevel,1],[z1,shrink]]:[[z0,1],[z1,1]];
    const rings=levels.map(([z,s])=>xy.map(v=>{const a=add(c,mul(sub(v,c),s));return [a[0],a[1],z];}));
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<xy.length;i++){const j=(i+1)%xy.length;q(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]);}
    const a=rings[0],b=rings[rings.length-1];for(let i=1;i<xy.length-1;i++){t(a[0],a[i+1],a[i]);t(b[0],b[i],b[i+1]);}
  });}
  const rect=(x0,x1,y0,y1)=>[[x0,Y+y0],[x1,Y+y0],[x1,Y+y1],[x0,Y+y1]];
  const circle=(x,y,r,n)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(TAU*i/n),Y+y+r*Math.sin(TAU*i/n)]);
  function tube(piece,path,r,n){mesh(piece,(t,q)=>{
    const rings=path.map((c,i)=>{const d=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      const u=unit(cross([0,0,1],d)),v=cross(d,u);return Array.from({length:n},(_,j)=>add(c,add(mul(u,r*Math.cos(TAU*j/n)),mul(v,r*Math.sin(TAU*j/n)))));});
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n;q(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]);}
    const a=rings[0],b=rings[rings.length-1];for(let i=1;i<n-1;i++){t(a[0],a[i+1],a[i]);t(b[0],b[i],b[i+1]);}
  });}
  B.poste[NOM]={placement:{recul:[0,0],pas:.45,souplesse:0,rayon:.25,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},low=o.niveau===1,g=seed(o.graine),phase=(g%10007)/10007*TAU;
    const pieces=[],p=(nom,mat,couleur)=>{const v={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(v);return v;};
    const acier=p('pistes',1.125,[.34,.31,.275]);
    plate(acier,.010,low,true,phase);
    if(low)lathe(acier,[[.075,-.006],[.14,-.006],[.14,-.014],[.075,-.014]],16);
    else plate(acier,-.010,false,false,phase);
    const aubes=p('aubes',1.125,[.14,.13,.115]);
    for(let i=0,n=low?4:12;i<n;i++){
      const a=i*TAU/n+.13;
      const xy=[[.077,a],[.137,a+.12],[.137,a+.15],[.077,a+.045]].map(([r,t])=>polar(r,t,0).slice(0,2));
      prism(aubes,xy,-.006,.006);
    }
    const moyeu=p('bol',17,[.075,.071,.066]);
    lathe(moyeu,low?[[.027,.031],[.077,.007],[.077,-.004],[.027,-.016]]:
      [[.027,.032],[.046,.032],[.050,.028],[.0745,.006],[.078,.006],[.078,-.004],[.046,-.016],[.027,-.016]],low?8:24);
    const or=p('etrier',17,[.46,.27,.078]);
    const contour=low?rect(.097,.168,-.054,.054):[[.106,-.057],[.138,-.060],[.158,-.047],[.169,-.027],[.169,.027],[.158,.047],[.138,.060],[.106,.057],[.094,.034],[.094,-.034]].map(([x,y])=>[x,Y+y]);
    for(const s of [-1,1])prism(or,contour,s<0?-.033:.017,s<0?-.017:.033,low?0:.0043,.83);
    prism(or,low?rect(.145,.168,-.049,.049):[[.145,-.046],[.158,-.047],[.169,-.027],[.169,.027],[.158,.047],[.145,.046]].map(([x,y])=>[x,Y+y]),-.030,.030,low?0:.003,.87);
    const pad=p('garnitures',7,[.038,.033,.027]);
    for(const s of [-1,1])prism(pad,rect(.100,.138,-.043,.043),s<0?-.017:.0145,s<0?-.0145:.017,low?0:.0006,.91);
    if(!low){
      const pistons=p('bossages-quatre-pistons',17,[.43,.25,.072]);
      for(const s of [-1,1])for(const y of [-.024,.024])prism(pistons,circle(.121,y,.0165,10),s<0?-.040:.032,s<0?-.032:.040,.0022,.81);
      const vis=p('boulonnerie',1.25,[.32,.30,.27]);
      for(const s of [-1,1])for(const y of [-.043,.043])prism(vis,circle(.151,y,.0038,6),s<0?-.036:.032,s<0?-.032:.036);
      for(let i=0;i<4;i++){const a=i*TAU/4;prism(vis,circle(.038*Math.cos(a),.038*Math.sin(a),.0035,6),.032,.035);}
    }
    const hose=p('durite',7.25,[.046,.048,.050]);
    const path=t=>P(.151+.083*t,.047+.073*t-.024*t*t,-.029+.021*t*t);
    const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
    tube(hose,sample(low?4:12,path),.0031,low?3:6);
    if(!low){const braid=p('tresse-inox',1.125,[.27,.25,.23]);
      for(const s of [-1,1])tube(braid,sample(30,t=>{
        const a=s*TAU*6*t+(s>0?0:Math.PI/2),d=unit([.083,.073-.048*t,0]),u=[-d[1],d[0],0];
        return add(path(t),add(mul(u,.00325*Math.cos(a)),[0,0,.00325*Math.sin(a)]));
      }),.00075,3);
      const raccord=p('raccords',1.25,[.26,.24,.21]);
      tube(raccord,[path(0),path(.075)],.0052,6);tube(raccord,[path(.93),path(1)],.0046,6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
