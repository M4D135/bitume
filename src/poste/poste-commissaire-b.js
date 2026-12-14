(function(B){'use strict';B.poste=B.poste||{};
  const NOM='poste-commissaire-b';
  // Bois patiné : valeurs linéaires, variations modestes de planche à planche.
  const palette={
    gris:[26,[.205,.190,.164]], clair:[26,[.233,.217,.191]],
    cendre:[26,[.181,.171,.153]], brun:[26,[.157,.143,.123]],
    ossature:[26,[.119,.108,.090]], bout:[26,[.237,.211,.169]],
    toit:[26,[.091,.096,.091]], toitClair:[26,[.105,.107,.099]],
    fer:[1.125,[.19,.175,.15]], fente:[26,[.079,.070,.057]],
    eclat:[26,[.285,.268,.238]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 424;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Volumes convexes, orientation extérieure et normales aux plis pondérées par angle.
  function mesh(p,pts,faces,smooth){
    const c=mul(pts.reduce(add,[0,0,0]),1/pts.length), adj=pts.map(()=>[]);
    const fs=faces.map(f=>{let [a,b,d]=f;let n=unit(cross(sub(pts[b],pts[a]),sub(pts[d],pts[a])));
      if(dot(n,sub(pts[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}const ids=[a,b,d];
      ids.forEach((v,i)=>{const u=sub(pts[ids[(i+1)%3]],pts[v]),w=sub(pts[ids[(i+2)%3]],pts[v]);adj[v].push([n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))]);});return [ids,n];});
    for(const [ids,n] of fs){const ns=ids.map(i=>smooth?unit(adj[i].reduce((a,[v,k])=>dot(n,v)>.65?add(a,mul(v,k)):a,[0,0,0])):n.slice());p.tri.push([...ids.map(i=>pts[i]),...ns]);}
  }
  function prism(p,a,b,u,w,h,bevel){
    const axis=unit(sub(b,a));u=unit(sub(u,mul(axis,dot(u,axis))));const v=cross(axis,u);
    const X=w/2,Y=h/2,t=Math.min(bevel,X*.32,Y*.32);
    const ring=t>0?[[-X+t,-Y],[X-t,-Y],[X,-Y+t],[X,Y-t],[X-t,Y],[-X+t,Y],[-X,Y-t],[-X,-Y+t]]:[[-X,-Y],[X,-Y],[X,Y],[-X,Y]];
    const n=ring.length,pts=[a,b].flatMap(o=>ring.map(([x,y])=>add(o,add(mul(u,x),mul(v,y))))),f=[];
    for(let i=0;i<n;i++){let j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);mesh(p,pts,f,t>0);
  }
  function slab(p,x0,x1,z0,z1,h0,h1,t){
    const v=[[x0,h0,z0],[x1,h1,z0],[x1,h1,z1],[x0,h0,z1]];
    const q=v.concat(v.map(a=>[a[0],a[1]-t,a[2]])),f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([i,j,j+4],[i,j+4,i+4]);}mesh(p,q,f,false);
  }
  // Petite cicatrice fuselée, enfoncée de part et d'autre du plan de la lame.
  function trace(p,c,n,l,w,derive){
    const u=[0,1,0],v=cross(n,u),a=add(c,mul(u,-l/2)),b=add(c,add(mul(u,l/2),mul(v,derive)));
    const m=add(c,mul(v,derive/2)),q=[a,add(m,mul(v,w*.55)),b,add(m,mul(v,-w*.45))];
    const pts=q.map(x=>add(x,mul(n,-.00035))).concat(q.map(x=>add(x,mul(n,.0008))));
    const f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6]];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([i,j,j+4],[i,j+4,i+4]);}mesh(p,pts,f,false);
  }
  B.poste[NOM]={placement:{recul:[2,5],pas:24,souplesse:0,rayon:1.415,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const pieces=[],map=Object.create(null),p=k=>{if(!map[k]){const [mat,couleur]=palette[k];map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(map[k]);}return map[k];};
    const teintes=['gris','clair','cendre','gris','brun','gris','cendre'];
    const bois=()=>teintes[Math.floor(r()*teintes.length)], ecart=a=>(r()-.5)*a;
    const beam=(k,a,b,w,h,u=[0,0,1],fin=false)=>prism(p(k),a,b,u,w,h,loin?(fin?.002:0):Math.min(.004,w*.11,h*.11));
    const box=(k,x0,x1,y0,y1,z0,z1,fin=false)=>beam(k,[x0,(y0+y1)/2,(z0+z1)/2],[x1,(y0+y1)/2,(z0+z1)/2],z1-z0,y1-y0,[0,0,1],fin);
    // Quatre pieds légèrement déversés, semelles et traverses porteuses.
    for(const [x,z] of [[-.80,-.77],[-.80,.77],[.19,-.77],[.19,.77]]){
      box('ossature',x-.065,x+.065,0,.055,z-.065,z+.065);
      beam('ossature',[x,.052,z],[x+ecart(.018),.54,z+ecart(.018)],.101,.102);
    }
    for(const z of [-.77,.77])beam('ossature',[-.88,.495,z],[.28,.495,z+ecart(.010)],.105,.12);
    for(const x of [-.78,.17])beam('ossature',[x,.49,-.85],[x,.49,.85],.09,.11,[1,0,0]);
    if(!loin){beam('brun',[-.78,.12,-.77],[.17,.48,-.77],.043,.074);beam('brun',[-.80,.48,.76],[.18,.13,.77],.043,.074);beam('brun',[-.80,.16,-.76],[-.80,.46,.76],.045,.067,[1,0,0]);}
    // Platelage continu, avec joints et bouts non alignés, aucun plancher flottant.
    if(loin)box('gris',-.88,.28,.53,.58,-.85,.85,true);
    else{let z=-.85;for(let i=0;i<13;i++){const next=i===12?.85:z+(.85-z)/(13-i)+ecart(.027);box(bois(),-.88+ecart(.018),.28+ecart(.012),.535,.58,z+.001,next-.001);z=next;}}
    // Le toit monte côté piste (+x). Cabine ouverte en façade, avec trois allèges.
    const roof=x=>2.24+(x+1)*.36/1.49;
    const posts=[[-.80,-.76],[-.80,.76],[.09,-.76],[.13,.76]];
    posts.forEach(([x,z],i)=>beam(i===2?'gris':'ossature',[x,.58,z],[x+ecart(.016),roof(x)-.10,z+ecart(.018)],.085,.087));
    for(const z of [-.76,.76])beam('ossature',[-.88,roof(-.88)-.095,z],[.28,roof(.28)-.095,z+ecart(.008)],.10,.105);
    beam('ossature',[-.80,roof(-.80)-.098,-.81],[-.80,roof(-.80)-.098,.81],.084,.10,[1,0,0]);
    beam('ossature',[.11,roof(.11)-.11,-.81],[.14,roof(.14)-.11,.81],.084,.10,[1,0,0]);
    // Bardage vertical à hauteurs et largeurs irrégulières; claire-voie supérieure.
    function cloisons(arriere,signe){
      const a=arriere?-.77:-.75,b=arriere?.77:.10,base=.58,haut=arriere?1.98:1.28;
      if(loin){if(arriere)box('cendre',-.845,-.795,base,haut,a,b);else box('gris',a,b,base,haut,signe*.76-.026,signe*.76+.026);return;}
      let t=a,n=arriere?12:7;
      for(let i=0;i<n;i++){const next=i===n-1?b:t+(b-t)/(n-i)+ecart(.033),y=haut+ecart(.017),k=bois();
        const x0=-.845+ecart(.004),z0=signe*.76-.027,z1=signe*.76+.027+ecart(.003);
        if(arriere)box(k,x0,-.795,base+ecart(.004),y,t+.0014,next-.0014);
        else box(k,t+.0014,next-.0014,base+ecart(.004),y,z0,z1);
        const normal=arriere?[-1,0,0]:[0,0,signe],surf=arriere?x0:(signe<0?z0:z1);
        // Fentes, nœuds allongés et fil blanchi : distribution et tailles non répétées.
        for(let j=0;j<2+(r()<.20?1:0);j++){
          const l=.045+r()*.24,cy=base+.025+l/2+r()*(haut-base-.05-l),u=t+(next-t)*(.23+.52*r());
          const c=arriere?[surf,cy,u]:[u,cy,surf];
          trace(p(j===1?'eclat':'fente'),c,normal,l,j===0&&r()<.23?.012:.0015+r()*.003,ecart(.006));
        }
      t=next;}
    }
    cloisons(true,0);cloisons(false,-1);cloisons(false,1);
    beam('bout',[-.82,1.975,-.79],[-.82,1.989,.79],.067,.046,[1,0,0]);
    for(const z of [-.76,.76])beam('bout',[-.81,1.30,z],[.15,1.30+ecart(.012),z],.101,.051);
    if(!loin){for(const z of [-.76,.76]){beam('brun',[-.79,1.30,z],[-.54,roof(-.54)-.13,z],.05,.05);beam('brun',[.10,1.31,z],[-.14,roof(-.14)-.13,z],.05,.05);}}
    // Garde-corps à l'avant; passage libre de z=.13 à .83 vers l'escalier.
    const rail=(a,b,w=.065)=>beam('gris',a,b,w,.066,[0,1,0]);
    for(const [x,z] of [[.23,-.81],[.23,.09],[.23,.81]])beam('ossature',[x,.58,z],[x+ecart(.009),1.42+ecart(.014),z],.069,.069);
    rail([.23,1.43,-.83],[.23,1.42,.12]);
    rail([.23,1.02,-.82],[.23,1.01,.10],.046);
    rail([.10,1.43,-.76],[.23,1.43,-.81]);rail([.13,1.43,.76],[.23,1.42,.81]);
    if(!loin)for(const z of [-.59,-.34,-.12])beam('cendre',[.23,.59,z],[.23,1.40,z+ecart(.014)],.033,.043);
    // Quatre marches, de 14,5 cm de montée; garde-main décalé à droite.
    for(let i=0;i<4;i++){const x=.28+i*.18,y=.58-i*.145,end=i===3?1:x+.19;
      if(loin)box('gris',x,end,y-.043,y,.13,.83);
      else{const m=.46+ecart(.025);box(bois(),x,end,y-.042,y,.13,m-.001);box(bois(),x+ecart(.009),end,y-.042,y,m+.001,.83);}}
    for(const z of [.18,.78]){beam('ossature',[.32,.48,z],[.95,.055,z],.06,.105);box('ossature',.91,.985,0,.052,z-.034,z+.034);}
    beam('ossature',[.92,.145,.80],[.92,1.01,.80+ecart(.007)],.062,.062);
    rail([.23,1.42,.81],[.96,.99,.80],.07);
    if(!loin){beam('cendre',[.62,.29,.80],[.62,1.20,.80],.04,.04);rail([.29,1.02,.81],[.94,.59,.80],.045);}
    // Couverture de voliges sombres, débords irréguliers et deux rives épaisses.
    if(loin)slab(p('toit'),-1,.49,-1,1,2.24,2.6,.062);
    else{let z=-1;for(let i=0;i<14;i++){const next=i===13?1:z+(1-z)/(14-i)+ecart(.024);const x0=i===2?-1:-.985+r()*.013,x1=i===9?.49:.47+r()*.016;
      slab(p(r()<.32?'toitClair':'toit'),x0,x1,z,next-.001*(i!==13),roof(x0),roof(x1),.053+ecart(.006));z=next;}}
    for(const x of [-.966,.465])beam('toitClair',[x,roof(x)-.083,-.965],[x+ecart(.008),roof(x)-.080,.964],.044,.067,[1,0,0]);
    for(const z of [-.961,.961])beam('toitClair',[-.98,roof(-.98)-.079,z],[.48,roof(.48)-.079,z],.061,.078);
    if(!loin){for(const x of [-.65,-.27,.13])beam('brun',[x,roof(x)-.09,-.91],[x,roof(x)-.09,.91],.061,.08,[1,0,0]);
      // Têtes de fixation discrètes, sur les joues et les piliers.
      for(const z of [-.791,.791])for(const x of [-.60,-.34,-.08])for(const y of [.68,1.17]){
        const s=Math.sign(z);beam('fer',[x+ecart(.012),y,z],[x+ecart(.012),y,z+s*.003],.012,.011,[1,0,0]);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
