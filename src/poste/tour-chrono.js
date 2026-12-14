(function(B){'use strict';B.poste=B.poste||{};
  // Tour de circuit historique, bois grisé et charpente rivetée. Unités : m.
  const NOM='tour-chrono', TAU=2*Math.PI;
  const pal={beton:[23,[.20,.19,.16]],acier:[17,[.052,.065,.065]],
    zinc:[1.125,[.25,.27,.25]],rouille:[18.125,[.21,.085,.036]],
    bois:[26,[.205,.166,.119]],boisgris:[26,[.192,.174,.144]],
    boisclair:[26,[.245,.205,.152]],vitre:[17,[.037,.057,.061]],
    reflet:[17,[.077,.101,.102]],toit:[17,[.075,.083,.073]],
    cadran:[18.125,[.73,.65,.47]],aiguilles:[7,[.022,.025,.023]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 112;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Prisme convexe : flancs lissés pour les cylindres, plis francs pour le métal et le bois.
  function prism(p,a,b,u,v,poly,smooth=false){
    const n=poly.length,points=[];
    for(const c of [a,b])for(const [x,y] of poly)points.push(add(c,add(mul(u,x),mul(v,y))));
    const centre=mul(points.reduce(add,[0,0,0]),1/points.length);
    function face(i,j,k,side){let f=[i,j,k],normal=unit(cross(sub(points[j],points[i]),sub(points[k],points[i])));
      if(dot(normal,sub(points[i],centre))<0){f=[i,k,j];normal=mul(normal,-1);}
      const ns=f.map(q=>smooth&&side?unit(sub(points[q],q<n?a:b)):normal);
      p.tri.push([...f.map(q=>points[q]),...ns]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;face(i,j,j+n,true);face(i,j+n,i+n,true);}
    for(let i=1;i<n-1;i++){face(0,i,i+1,false);face(n,n+i,n+i+1,false);}
  }
  function section(x,y,c){return c? [[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]]:[[-x,-y],[x,-y],[x,y],[-x,y]];}
  function beam(p,a,b,s,t=s,c=0){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.95?[0,0,1]:[0,1,0])),v=cross(w,u);
    prism(p,a,b,u,v,section(s/2,t/2,Math.min(c,s/4,t/4)));}
  function box(p,x,y,z,dx,dy,dz,c=0){prism(p,[x,y-dy/2,z],[x,y+dy/2,z],[1,0,0],[0,0,-1],section(dx/2,dz/2,Math.min(c,dx/4,dz/4)));}
  function tube(p,a,b,r,n){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.95?[0,0,1]:[0,1,0])),v=cross(w,u);
    prism(p,a,b,u,v,Array.from({length:n},(_,i)=>[r*Math.cos(i*TAU/n),r*Math.sin(i*TAU/n)]),true);}
  // Volée pleine simplifiée : profil cranté et sous-face inclinée, sans marches flottantes.
  function escalier(p,start,end,y,z){
    const n=6,L=3.3,H=2.8,poly=[[0,.015],[L,H-.22],[L,H]];
    for(let j=n;j>=1;j--){poly.push([L*(j-1)/n,H*j/n]);if(j>1)poly.push([L*(j-1)/n,H*(j-1)/n]);}
    const N=poly.length,pts=[],sens=end>start?1:-1;
    for(const zz of [z-.53,z+.53])for(const [x,h] of poly)pts.push([start+sens*x,y+h,zz]);
    function emit(i,j,k){if(sens<0)[j,k]=[k,j];const a=pts[i],b=pts[j],c=pts[k],v=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,v,v,v]);}
    for(let i=0;i<N;i++){const j=(i+1)%N;emit(i,j,j+N);emit(i,j+N,i+N);}
    const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const ids=poly.map((_,i)=>i);
    while(ids.length>2){let trouve=false;for(let i=0;i<ids.length;i++){
      const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];
      if(orient(poly[a],poly[b],poly[c])<=1e-10)continue;
      if(ids.some(j=>j!==a&&j!==b&&j!==c&&orient(poly[a],poly[b],poly[j])>=-1e-10&&orient(poly[b],poly[c],poly[j])>=-1e-10&&orient(poly[c],poly[a],poly[j])>=-1e-10))continue;
      emit(a,c,b);emit(a+N,b+N,c+N);ids.splice(i,1);trouve=true;break;
    }if(!trouve)throw Error('Profil escalier invalide');}
  }
  B.poste[NOM]={placement:{recul:[4.5,12],pas:130,souplesse:0,rayon:3.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],m=Object.create(null);
    const p=k=>m[k]||(pieces.push(m[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:pal[k][0],couleur:pal[k][1].slice(),groupe:NOM}),m[k]);
    const b=(k,...args)=>box(p(k),...args), f=(k,a,z,s,t=s)=>beam(p(k),a,z,s,t,loin||s<.08?0:.012), cy=(k,a,z,rad,n)=>tube(p(k),a,z,rad,n);
    const teinte=()=>['bois','boisgris','boisclair'][Math.floor(r()*3)];
    // Quatre massifs indépendants, montants et contreventements extérieurs.
    for(const x of [-2.25,2.25])for(const z of [-1.65,1.65]){
      b('beton',x,.18,z,.68,.36,.68,loin?0:.045);f('acier',[x,.32,z],[x,8.52,z],.23);
      if(!loin){b('zinc',x,.37,z,.43,.045,.43,.018);for(const dx of [-.14,.14])for(const dz of [-.14,.14])cy('rouille',[x+dx,.38,z+dz],[x+dx,.425,z+dz],.034,6);}
    }
    for(let k=0;k<3;k++){
      const y=.42+k*2.8,top=2.8*(k+1);
      for(const z of [-1.65,1.65]){f('acier',[-2.25,y,z],[2.25,top-.12,z],.12);if(!loin)f('acier',[2.25,y,z],[-2.25,top-.12,z],.095);}
      for(const x of [-2.25,2.25])if(!loin)f('acier',[x,y,-1.65],[x,top-.12,1.65],.11);
      const end=k%2?-1:1, z=k%2?.62:-.62, start=-end*1.65, finish=end*1.65;
      b('bois',end*1.98,top-.095,0,.76,.19,3.05);
      // Volées alternées, marches de bois ouvertes et limons métalliques.
      const steps=14;
      if(loin)escalier(p('bois'),start,finish,k*2.8,z);
      else for(let j=0;j<steps;j++){
        const t=(j+.5)/steps,x=start+(finish-start)*t,h=k*2.8+(j+1)*2.8/steps;
        b(loin?'bois':teinte(),x,h-.055,z,3.3/steps+.026,.11,1.06,0);
      }
      if(!loin)for(const zz of [-1.52,1.52])f('acier',[end*1.63,top-.24,zz],[end*2.34,top-.24,zz],.16,.19);
      for(const side of [-1,1]){
        const zz=z+side*.52;
        if(!loin)f('acier',[start,k*2.8+.12,zz],[finish,top-.14,zz],.12,.17);
        f('acier',[start,k*2.8+1.03,zz],[finish,top+1.03,zz],.052);
        for(let j=0;j<(loin?1:5);j++){const t=loin?.5:j/4,x=start+(finish-start)*t,h=k*2.8+2.8*t;f('acier',[x,h+.03,zz],[x,h+1.03,zz],.037);}
      }
      if(!loin){for(const zz of [-1.48,1.48]){f('acier',[end*1.62,top+1.02,zz],[end*2.34,top+1.02,zz],.055);f('acier',[end*2.32,top,zz],[end*2.32,top+1.02,zz],.046);}
        f('acier',[end*2.32,top+1.02,-1.48],[end*2.32,top+1.02,1.48],.052);}
    }
    // Cabine : plancher, bardage vertical disjoint, vitrages en retrait.
    // Trémie ouverte au-dessus de la dernière volée, accès réel au poste.
    b('boisgris',-1.64,8.47,0,1.48,.18,3.52);
    b('boisgris',2.015,8.47,0,.73,.18,3.52);
    b('boisgris',.375,8.47,.895,2.55,.18,1.73);
    b('boisgris',.375,8.47,-1.495,2.55,.18,.53);
    for(const x of [-2.34,2.34])for(const z of [-1.73,1.73])f('acier',[x,8.45,z],[x,11.38,z],.16);
    for(const s of [-1,1]){
      const z=s*1.75,x=s*2.36;
      for(const [h,dy] of [[9.02,1.02],[11.13,.46]]){
        if(loin){b('boisgris',0,h,z,4.64,dy,.11);b('boisgris',x,h,0,.11,dy,3.35);}
        else{
          for(let j=0;j<23;j++)b(teinte(),-2.22+j*.202,h,z,.198,dy,.095);
          for(let j=0;j<17;j++)b(teinte(),x,h,-1.60+j*.20,.095,dy,.195);
        }
      }
      b('vitre',0,10.18,z-s*.05,4.56,1.27,.065);b('vitre',x-s*.05,10.18,0,.065,1.27,3.36);
      if(!loin){for(const xx of [-1.53,-.76,.76,1.53])b('boisclair',xx,10.18,z,.074,1.33,.115,.008);
        for(const zz of [-.85,0,.85])b('boisclair',x,10.18,zz,.115,1.33,.074,.008);
        for(const h of [9.51,10.85]){b('boisclair',0,h,z,4.71,.085,.14,.012);b('boisclair',x,h,0,.14,.085,3.48,.012);}
        // Reflets froids non texturés et coulures sur les planches.
        for(const xx of [-1.92,-1.14,1.14,1.92])b('reflet',xx,10.49,z-s*.012,.39,.45,.012);
        for(let j=0;j<16;j++){const xx=-2.13+4.26*r();b(j%3?'bois':'boisclair',xx,8.8+.26*r(),z+s*.05,.009+.015*r(),.15+.25*r(),.009);}
        for(const xx of [-2.15,2.15])cy('rouille',[xx,9.54,z+s*.068],[xx,9.54,z+s*.077],.022,6);
      }
    }
    // Toiture à deux pans et couvre-joints longitudinaux, faîte à 12 m.
    if(loin)prism(p('toit'),[-2.66,11.35,0],[2.66,11.35,0],[0,0,1],[0,1,0],[[-2.04,0],[2.04,0],[0,.65]]);
    else{for(const s of [-1,1])prism(p('toit'),[-2.66,11.35,0],[2.66,11.35,0],[0,0,1],[0,1,0],[[s*2.04,0],[s*2.04,.07],[s*.008,.645],[s*.008,.575]]);
      b('toit',0,11.977,0,5.32,.046,.065);}
    if(!loin){
      // Pignons de bois sous le débord, et planches de rive inclinées.
      for(const s of [-1,1]){prism(p('boisgris'),[s*2.365,11.355,0],[s*2.415,11.355,0],[0,0,1],[0,1,0],[[-1.71,0],[1.71,0],[0,.54]]);
        for(const z of [-1,1])f('boisclair',[s*2.64,11.35,z*2.04],[s*2.64,11.945,0],.065,.10);}
      for(let j=0;j<10;j++){const x=-2.48+j*.55;for(const s of [-1,1])f('zinc',[x,11.37,s*2.02],[x,11.98,s*.035],.024);}
      for(const s of [-1,1])b('boisclair',0,11.34,s*2.01,5.28,.13,.09,.01);}
    // Grande horloge côté piste, boîtier rond, index en bâtons et deux aiguilles.
    const n=loin?10:40,y=10.19,z=-1.85;
    cy('acier',[0,y,z+.10],[0,y,z-.13],.85,n);
    cy('cadran',[0,y,z-.125],[0,y,z-.155],.746,n);
    const zf=z-.172;
    for(let j=0;j<(loin?4:12);j++){const a=j*TAU/(loin?4:12),u=Math.sin(a),v=Math.cos(a);f('aiguilles',[u*.59,y+v*.59,zf],[u*.70,y+v*.70,zf],.035);}
    const phase=(rng(seed(o.graine)^0x5b215e31)()-.5)*.24;
    for(const [angle,rad,w] of [[-.83,.48,.055],[1.30,.64,.039]]){const a=angle+phase;f('aiguilles',[-Math.sin(a)*.09,y-Math.cos(a)*.09,zf],[Math.sin(a)*rad,y+Math.cos(a)*rad,zf],w,.038);}
    if(!loin){cy('zinc',[0,y,zf-.04],[0,y,zf+.025],.075,12);
      // Plaques d'assemblage et traces d'oxydation localisées, sans texte.
      for(const x of [-2.25,2.25])for(const z of [-1.65,1.65])for(const h of [2.8,5.6,8.4]){
        b('zinc',x,h,z,.29,.26,.29,.018);for(const d of [-.085,.085])cy('rouille',[x+d,h,z-.17],[x+d,h,z-.145],.026,6);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
