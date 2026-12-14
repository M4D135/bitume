(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='chene-sombre-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 543;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  // Primitives fermées, normales partagées aux sommets et pli local si nécessaire.
  function mesh(p,vs,fs){const ns=vs.map(()=>[0,0,0]);const faces=[];
    for(const f of fs){const n=cross(sub(vs[f[1]],vs[f[0]]),sub(vs[f[2]],vs[f[0]]));
      if(Math.hypot(...n)<1e-12)continue;const u=unit(n);faces.push([f,u]);
      for(let j=0;j<3;j++){const a=sub(vs[f[(j+1)%3]],vs[f[j]]),b=sub(vs[f[(j+2)%3]],vs[f[j]]);
        ns[f[j]]=add(ns[f[j]],mul(u,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    for(const [f,n] of faces)p.tri.push([...f.map(i=>vs[i]),...f.map(i=>dot(smooth[i],n)>1e-7?smooth[i]:n)]);}
  // Sections transportées le long de la charpente; stries de l'écorce corrélées verticalement.
  function tube(p,pts,rs,n,r,rug=0,base=false){const vs=[],fs=[];let u;
    const relief=Array.from({length:n},(_,i)=>1+rug*((i%3===0?-.75:.25)+.38*(r()-.5)));
    for(let k=0;k<pts.length;k++){
      const w=base&&k===0?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)]));
      u=u?unit(sub(u,mul(w,dot(u,w)))):unit(cross(Math.abs(w[1])>.85?[0,0,1]:[0,1,0],w));
      const v=cross(w,u);
      for(let i=0;i<n;i++){const a=i*TAU/n+(.06*rug*Math.sin(k*1.6+i));
        const d=rs[k]*relief[i]*(1+rug*.15*Math.sin(i*2.7+k*1.1));
        vs.push(add(pts[k],add(mul(u,d*Math.cos(a)),mul(v,d*Math.sin(a)))));}}
    const last=(pts.length-1)*n;
    for(let k=0;k<pts.length-1;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;fs.push([a,b,b+n],[a,b+n,a+n]);}
    const a=vs.push(pts[0])-1,b=vs.push(pts.at(-1))-1;
    for(let i=0;i<n;i++){const j=(i+1)%n;fs.push([a,j,i],[b,last+i,last+j]);}mesh(p,vs,fs);}
  // Bouquets en lentilles lobées non planes, avec relief d'épaisseur et axe radial.
  // Une lentille représente un paquet de feuilles, pas une feuille géante ni un billboard.
  function bouquet(p,c,dir,l,w,h,n,r){const axis=unit(dir), side=unit(cross(axis,Math.abs(axis[1])>.85?[1,0,0]:[0,1,0]));
    const up=cross(axis,side),vs=[],fs=[];
    for(let i=0;i<n;i++){const a=TAU*i/n,k=(i%2?.87:1)*(.92+.15*r());
      vs.push(add(c,add(mul(axis,l*Math.cos(a)*k),add(mul(side,w*Math.sin(a)*k),mul(up,h*.50*(r()-.5))))));}
    vs.push(add(c,add(mul(up,h),mul(axis,l*.12))),add(c,add(mul(up,-h*.72),mul(axis,-l*.08))));
    for(let i=0;i<n;i++){const j=(i+1)%n;fs.push([n,i,j],[n+1,j,i]);}mesh(p,vs,fs);}
  // Paquet périphérique : quatre faces, losange gauche et droite décalés
  // en épaisseur. Le relief reste visible même à contre-jour.
  function ecaille(p,c,dir,l,w,h,r){const a=unit(dir),b=unit(cross(a,Math.abs(a[1])>.85?[1,0,0]:[0,1,0])),n=cross(a,b);
    const vs=[add(c,mul(a,-l*.78)),add(c,mul(a,l)),add(c,add(mul(b,w),mul(n,h))),add(c,add(mul(b,-w*(.8+.2*r())),mul(n,-h*.64)))];
    const fs=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    if(dot(sub(vs[3],vs[0]),cross(sub(vs[1],vs[0]),sub(vs[2],vs[0])))>0)for(const f of fs)[f[1],f[2]]=[f[2],f[1]];
    mesh(p,vs,fs);}
  const palettes={printemps:[[.049,.079,.017],[.081,.122,.025],[.112,.153,.032],[.034,.046,.010]],
    ete:[[.022,.031,.007],[.041,.056,.011],[.063,.078,.018],[.032,.041,.009]],
    automne:[[.022,.031,.007],[.064,.049,.015],[.116,.069,.024],[.150,.096,.016]],
    hiver:[[.055,.035,.014],[.078,.047,.018],[.097,.056,.020],[.043,.031,.014]]};
  B.poste[NOM]={placement:{recul:[2.8,9],pas:11.5,souplesse:.20,rayon:10.4,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine);
      const lod=o.niveau===2?2:o.niveau===1?1:0, saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], by=Object.create(null);
      const R=(a,b=0)=>rng(s^Math.imul(a+1,0x9e3779b1)^Math.imul(b+1,0x85ebca6b));
      function piece(k,mat,couleur){if(!by[k]){by[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(by[k]);}return by[k];}
      const tronc=piece('tronc',26,[.031,.022,.015]), bois=piece('charpente',26,[.039,.028,.019]);
      const r=R(0),phase=r()*TAU,lean=[.40*(r()-.5),0,.55*(r()-.5)];
      const centre=y=>[lean[0]*y/5+.20*Math.sin(y*.57+phase)*Math.min(1,y/3)+.85*Math.pow(y/16,2)*Math.cos(phase),y,lean[2]*y/5+.22*Math.sin(y*.46+phase)*Math.min(1,y/3)+.65*Math.pow(y/16,2)*Math.sin(phase)];
      const ys=lod===0?[0,.25,.68,1.3,2.1,3.2,4.4,5.7,7.1,8.5,10,11.8,13.4,14.7,16]:lod===1?[0,.5,1.3,3.2,5.7,8.5,11.8,14.7,16]:[0,1.3,5.7,11.8,16];
      const rayon=y=>y===0?.52:y<1.3?.35+.17*Math.pow(1-y/1.3,3):.35*Math.pow(Math.max(.004,1-(y-1.3)/14.7),.68+.30*clamp((y-8)/5,0,1));
      tube(tronc,ys.map(centre),ys.map(rayon),lod===0?24:lod===1?9:5,R(1),lod===0?.26:.10,true);
      if(lod<2){for(let i=0;i<(lod===0?7:4);i++){const q=R(2,i),d=radial(phase+i*TAU/(lod===0?7:4)+q()*.35),a=add(centre(.26),mul(d,.22)),b=mul(d,.72+q()*.30),c=mul(d,1.02+q()*.40);b[1]=.15;c[1]=.04;
        tube(tronc,[a,b,c],[.19,.115,.025],lod===0?8:4,q,.22);}}
      if(lod===0){const plaque=piece('tronc-plaques',26,[.051,.037,.026]), mousse=piece('tronc-mousse',27,[.027,.034,.010]);
        for(let i=0;i<26;i++){const q=R(3,i),a=q()*TAU,y=.28+q()*5.1,d=radial(a),p=add(centre(y),mul(d,rayon(y)*.99)),v=add(centre(y+.20+q()*.54),mul(radial(a+.06*(q()-.5)),rayon(y)*.98));
          tube(plaque,[p,v],[.016+q()*.025,.011],4,q,.15);}
        for(let i=0;i<14;i++){const q=R(4,i),a=phase+.8*(q()-.5),y=.15+q()*.85,d=radial(a),p=add(centre(y),mul(d,rayon(y)*1.02));
          bouquet(mousse,p,[.04,1,.04],.075+q()*.10,.045,.025,6,q);}}
      const feuilles=(k)=>piece('feuilles-'+k,27,palettes[saison][k]);
      const rameau=()=>piece('rameaux',26,[.048,.033,.020]);
      const fruit=()=>piece(saison==='printemps'?'bourgeons':'glands',27,saison==='printemps'?[.113,.079,.029]:[.121,.064,.023]);
      const bras=10;
      for(let i=0;i<bras;i++){const q=R(5,i),a=phase+i*2.39996323+.35*(q()-.5),d=radial(a),side=radial(a+Math.PI/2);
        const haut=i>=7, y=[3.7,4.4,5.1,6.4,7.5,8.0,9.2,10.2,11.2,12.6][i]+.22*(q()-.5);
        const portee=haut?4.7-(i-7)*.95:5.1+q()*1.35;
        const a0=centre(y),a1=add(a0,add(mul(d,portee*.30),add(mul(side,.40*(q()-.5)),[0,haut?1.3:.38,0])));
        const a2=add(a0,add(mul(d,portee*.72),add(mul(side,.45*(q()-.5)),[0,haut?2.7:1.25+q()*.70,0])));
        const fin=add(a0,add(mul(d,portee),add(mul(side,.90*(q()-.5)),[0,haut?Math.min(3.2,15.2-y):2.15+q()*1.0,0])));
        const rad=(haut?.125:.23)*(1-.035*i);
        tube(bois,lod===0?[a0,a1,a2,fin]:lod===1?[a0,a2,fin]:[a0,fin],lod===0?[rad,rad*.76,rad*.39,.026]:lod===1?[rad,rad*.43,.026]:[rad,.034],lod===0?9:lod===1?5:3,R(6,i),.15);
        const branches=4;
        for(let j=0;j<branches;j++){const t=R(7,i*branches+j),sign=j%2===0?-1:1,base=mix(a1,a2,.18+.23*j);
          const lateral=(1.15+t()*1.20)*(haut?.75:1),ext=(.55+t()*1.15)*(haut?.70:1);
          const tip=j===3?add(fin,add(mul(d,.28),[0,.62,0])):add(base,add(mul(d,j===0?ext*.20:ext+portee*.15),add(mul(side,sign*lateral),[0,.65+t()*2.75+(j===0?.8:0),0])));
          tip[1]=Math.min(15.35,tip[1]);
          const mid=add(mix(base,tip,.51),[0,-.17,0]);
          if(lod<2)tube(bois,lod===0?[base,mid,tip]:[base,tip],lod===0?[rad*.43,rad*.25,.011]:[rad*.40,.013],lod===0?6:4,R(8,i*branches+j),.13);
          const n=lod===0?9:lod===1?3:1;
          for(let k=0;k<n;k++){const v=R(9,(i*branches+j)*16+k),ang=a+2.39996323*k+.75*(v()-.5),e=radial(ang);
            const f=lod===0?Math.sqrt((k+.45)/n):lod===1?Math.sqrt((k+.55)/n):.1;
            const pos=add(tip,add(mul(e,f*(haut?1.25:1.60)),[vent*.12*f,(v()-.45)*f*2.15,vent*.19*f]));
            pos[1]=Math.min(pos[1],lod===0?15.33:lod===1?15.03:14.84);
            const outward=add(mul(e,.76),[0,.25+.65*v(),0]);
            if(lod===0&&k%5===0){const end=add(pos,mul(outward,-.15));tube(rameau(),[tip,end],[.009,.0035],3,R(10,(i*4+j)*16+k));}
            if(saison==='hiver'&&(k%7!==0||j%3===0))continue;
            const shade=v(),color=shade<.42?0:shade<.72?1:shade<.92?2:3;
            const size=(.78+.38*v())*(haut?.82:1)*(saison==='hiver'?.30:1);
            const scale=lod===0?1:lod===1?1.65:2.05;
            if(lod===0&&saison!=='hiver'){
              // Six petites écailles de feuillage jointives, à angles variables;
              // leur orientation converge vers l'extérieur du bouquet.
              for(let m=0;m<6;m++){
                const angle=ang+m*2.39996323+.35*(v()-.5),e2=radial(angle);
                const c=add(pos,add(mul(e2,(.10+.35*v())*size),[0,(v()-.5)*.62*size,0]));
                const ax=add(mul(e2,.53),add(mul(outward,.48),[0,-.22+.78*v(),0]));
                const l=(.29+.17*v())*size,w=(.22+.12*v())*size;
                ecaille(feuilles(m===5&&v()<.28?(color+1)%4:color),c,ax,l,w,.065*size,v);
              }
            }else bouquet(feuilles(color),pos,outward,.66*size*scale,.47*size*scale,.36*size*scale,lod===0?8:lod===1?6:4,v);
            if(lod===0&&k===1&&(saison==='printemps'||saison==='automne')){
              const c=add(tip,[.03,-.05,0]);bouquet(fruit(),c,[.08,-1,.04],.026,.015,.014,6,v);}
          }
        }
      }
      // Rameaux de tête : le sommet reste irrégulier plutôt qu'une flèche nue.
      if(saison!=='hiver')for(let i=0;i<(lod===2?1:7);i++){
        const q=R(11,i),a=phase+i*2.39996323,d=radial(a),p=add(centre(15.15+.24*q()),mul(d,.25+.54*q()));
        bouquet(feuilles(i%3),p,add(d,[0,.25,0]),.41,.32,.19,lod===0?6:4,q);
      }
      return pieces.filter(p=>p.tri.length);
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
