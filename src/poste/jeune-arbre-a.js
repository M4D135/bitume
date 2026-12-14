(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='jeune-arbre-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={printemps:[[.10,.19,.031],[.19,.30,.048],[.31,.41,.075],[.052,.10,.018]],
    ete:[[.062,.116,.016],[.11,.19,.025],[.18,.27,.045],[.035,.059,.011]],
    automne:[[.150,.096,.016],[.36,.205,.026],[.62,.36,.06],[.065,.077,.013],[.245,.108,.022]],
    hiver:[[.105,.056,.022],[.17,.085,.029],[.24,.13,.042],[.083,.046,.018]]};
  // Indexation locale : arêtes fermées, normales moyennées par angle. Sur un
  // pli aigu, la normale est ramenée dans l'hémisphère de sa face.
  function mesh(piece,p,f){
    const ns=p.map(()=>[0,0,0]), normals=[];
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));normals.push(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(unit);
    f.forEach((t,k)=>{const n=normals[k];piece.tri.push([...t.map(i=>p[i]),...t.map(i=>{
      const a=smooth[i],d=dot(a,n);return d>.0001?a:unit(add(a,mul(n,.001-d)));})]);});
  }
  // Tubes coniques à anneaux continus, base et extrémité bouchées. Repère
  // transporté par projection ; rayon strié mais sans facettes indépendantes.
  function tube(piece,path,radii,sides,phase,texture=0,baseSol=false){
    const p=[],f=[];let u;
    path.forEach((c,j)=>{const w=unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(0,j-1)]));
      if(!u)u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w));
      else u=unit(sub(u,mul(w,dot(u,w))));
      const v=cross(w,u);
      for(let k=0;k<sides;k++){const a=TAU*k/sides+phase,r=radii[j]*(1+texture*(.65*Math.sin(3*a+j*.61)+.35*Math.cos(5*a-j*.48)));
        const q=add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));if(baseSol&&j===0)q[1]=0;p.push(q);}
    });
    for(let j=0;j<path.length-1;j++)for(let k=0;k<sides;k++){const a=j*sides+k,b=j*sides+(k+1)%sides,c=b+sides,d=a+sides;f.push([a,b,d],[b,c,d]);}
    const last=(path.length-1)*sides;const low=p.length;p.push(path[0].slice(),path[path.length-1].slice());
    for(let k=0;k<sides;k++){const b=(k+1)%sides;f.push([low,b,k],[low+1,last+k,last+b]);}
    mesh(piece,p,f);
  }
  function spike(piece,a,b,r,phase){
    const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
    const p=[0,1,2].map(k=>add(a,add(mul(u,r*Math.cos(phase+k*TAU/3)),mul(v,r*Math.sin(phase+k*TAU/3)))));p.push(b);
    mesh(piece,p,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
  }
  // Limbe ovale à pointe, nervure bombée et extrémité retombante. Deux
  // surfaces distinctes ferment son très mince volume, pas de billboard.
  function leaf(piece,a,dir,az,len,wid,roll,lod,r){
    const d=unit(dir), side=unit(cross(d,Math.abs(d[1])>.93?[1,0,0]:[0,1,0])), up=cross(side,d);
    const u=add(mul(side,Math.cos(roll)),mul(up,Math.sin(roll))), n=cross(d,u);
    const shape=lod===0?[[0,0],[.22,.72],[.48,1],[.76,.66],[1,0],[.78,-.60],[.47,-.94],[.20,-.61]]:
      [[0,0],[.39,1],[1,0],[.54,-1]];
    const p=shape.map(([t,s])=>add(a,add(mul(d,t*len),add(mul(u,s*wid*(1+.11*(r()-.5))),mul(n,len*(-.12*t*t+.06*Math.abs(s)*Math.sin(az)))))));
    if(lod===2){p[1]=add(mix(p[0],p[2],.39),add(mul(u,wid),mul(n,.10*len)));p[3]=add(mix(p[0],p[2],.54),add(mul(u,-wid*.93),mul(n,.04*len)));
      const f=[[0,2,1],[0,3,2],[0,1,3],[1,2,3]],inside=mul(p.reduce(add,[0,0,0]),.25);
      for(const t of f)if(dot(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])),sub(p[t[0]],inside))<0)[t[1],t[2]]=[t[2],t[1]];
      mesh(piece,p,f);return;}
    const center=add(a,add(mul(d,.47*len),mul(n,-.025*len)));
    const h=lod===2?.06:.045,top=p.length;p.push(add(center,mul(n,h*len)),add(center,mul(n,-h*len)));
    const f=[];for(let i=0;i<shape.length;i++){const j=(i+1)%shape.length;f.push([top,j,i],[top+1,i,j]);}
    // La boucle (base -> côté positif -> pointe) est horaire selon d×u.
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[1.9,6.5],pas:2.7,souplesse:.62,rayon:1.9,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne',winter=saison==='hiver';
      const tir=(i)=>rng(g^Math.imul(i+1,0x9e3779b1)), pieces=[], by=Object.create(null);
      function part(nom,mat,couleur){if(!by[nom]){by[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[nom]);}return by[nom];}
      const tronc=part('tronc',26,[.050,.036,.026]),ram=part('rameaux',26,[.064,.044,.026]);
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const sway=p=>[p[0]+vent*.075*(p[1]/4)**2,p[1],p[2]+vent*.13*(p[1]/4)**2];
      const woody=(p,pts,rs,n,ph,texture=0,ground=false)=>tube(p,pts.map(sway),rs,n,ph,texture,ground);
      const r0=tir(0),phase=r0()*TAU;
      const stems=[{h:3.98,lean:.22,r:.052,az:phase},{h:3.38,lean:.59,r:.039,az:phase+2.35},{h:2.86,lean:.72,r:.030,az:phase+4.40}];
      for(let s=0;s<3;s++){
        const st=stems[s],r=tir(s+1),az=st.az+.25*(r()-.5),h=st.h;
        const root=polar(az,.085+s*.030,0),bend=.09+.09*r(),drift=(r()-.5)*.24;
        const stem=t=>add(root,add(polar(az,st.lean*t**1.6,h*t),polar(az+Math.PI/2,bend*Math.sin(t*5)+drift*t,0)));
        const ts=lod===0?[0,.14,.29,.45,.61,.77,.9,1]:lod===1?[0,.30,.58,.82,1]:[0,.53,1];
        const path=ts.map(stem);
        const attach=t=>{let i=0;while(i<ts.length-2&&t>ts[i+1])i++;return mix(path[i],path[i+1],(t-ts[i])/(ts[i+1]-ts[i]));};
        woody(tronc,path,ts.map(t=>st.r*(.065+.935*(1-t)**.81)*(t===0?1.18:1)),lod===0?8:lod===1?6:4,az,.13,true);
        // Axes secondaires alternes, plus longs dans le tiers médian et
        // franchement asymétriques : lisière et non houppier sphérique.
        const count=s===0?8:s===1?7:6;
        for(let j=0;j<count;j++){
          const rb=tir(20+s*20+j),t=.29+.70*(j+.53*rb())/count,a=az+j*2.39996323+.48*(rb()-.5);
          const b=attach(t),reach=(.46+.47*Math.sin(Math.PI*(j+.7)/count))*(.77+.34*rb())*(s===0?1:.86);
          const rise=Math.min(.56+.36*rb(),h+.005-b[1]);
          const elbow=add(b,polar(a-.16,reach*.48,rise*.46));
          const tip=add(b,polar(a+.10,reach,rise));
          const rad=st.r*(1-t)*(.46+.12*rb());
          if(lod===2&&j%2)continue;
          woody(ram,lod===2?[b,tip]:[b,elbow,tip],lod===2?[rad,.0015]:[rad,rad*.57,.0015],lod===0?5:lod===1?4:3,a,.06);
          const twigs=lod===0?4:2;
          for(let k=0;k<twigs;k++){
            const rt=tir(100+s*100+j*5+k),at=.32+.63*k/Math.max(1,twigs-1)+.08*(rt()-.5),side=k%2?1:-1;
            const base=lod===2?mix(b,tip,at):at<.5?mix(b,elbow,at*2):mix(elbow,tip,(at-.5)*2);
            const aa=a+side*(.44+.95*rt()),l=(.17+.28*rt())*(1-.20*k/twigs),dy=.04+.35*rt();
            const end=add(base,polar(aa,l,dy)),mid=mix(base,end,.54);
            end[1]=Math.min(end[1],3.89);mid[1]=Math.min(mid[1],3.86);
            if(lod===0)woody(ram,[base,mid,end],[Math.max(.0017,rad*.30),.0014,.00065],4,aa);
            else if(lod===1)woody(ram,[base,end],[Math.max(.0017,rad*.30),.00065],3,aa);
            else spike(ram,sway(base),sway(end),.0025,aa);
            // Petits bouquets le long des rameaux et en bout, avec vides
            // intercalés entre branches. Les feuilles partent vers l'extérieur.
            const nb=lod===0?8:lod===1?5:2;
            for(let m=0;m<nb;m++){
              const rl=tir(1000+s*1000+j*40+k*9+m);
              if(winter&&rl()>.075)continue;
              const fraction=lod===2?.38+.49*m:.16+.83*Math.min(.99,((Math.floor(m/2)*2+.75+1.55*(rl()-.5))/nb));
              const anchor=sway(lod===0?(fraction<.54?mix(base,mid,fraction/.54):mix(mid,end,(fraction-.54)/.46)):mix(base,end,fraction));
              const angle=aa+(m%2?1:-1)*(.20+1.20*rl()),length=(.085+.075*rl())*(lod===0?1:lod===1?1.42:2.6);
              const dir=polar(angle,1,Math.min(-.70+1.35*rl(),(4.04-anchor[1])/length-.12)),roll=(rl()-.5)*2.65;
              const c=palettes[saison],choice=rl(),idx=choice<.29?0:choice<.62?1:choice<.87?2:choice<.96?3:c.length-1;
              const w=length*(.29+.15*rl());
              leaf(part('feuille-'+idx,27,c[idx]),anchor,dir,angle,length,w,roll,lod,rl);
            }
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
