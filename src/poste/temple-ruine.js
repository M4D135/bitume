(function(B){'use strict';B.poste=B.poste||{};
  // Sanctuaire fictif, calcaire gréseux érodé. X devant, Y haut, Z droite.
  const N='temple-ruine',TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 140;}
  function rng(s){return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermées. Normales pondérées par angle, sans souder deux blocs.
  // Pour les grands aplats, garder une composante plane (arêtes émoussées).
  function mesh(p,V,F,convex=true,plan=0){
    const c=mul(V.reduce(add,[0,0,0]),1/V.length),sum=V.map(()=>[0,0,0]);
    const faces=F.map(f=>{let [a,b,d]=f;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));
      if(convex&&dot(n,sub(V[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}n=unit(n);
      const ids=[a,b,d];for(let j=0;j<3;j++){const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);sum[i]=add(sum[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return[ids,n];});
    const smooth=sum.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    for(const [ids,n] of faces)p.tri.push([...ids.map(i=>V[i]),...ids.map(i=>{const s=smooth[i];return dot(s,n)>.04?unit(mix(s,n,plan)):n;})]);
  }
  function rings(p,V,k,count,convex=true,plan=0){const F=[];
    for(let i=1;i<k-1;i++)F.push([0,i+1,i],[(count-1)*k,(count-1)*k+i,(count-1)*k+i+1]);
    for(let l=0;l<count-1;l++)for(let i=0;i<k;i++){const a=l*k+i,b=l*k+(i+1)%k;F.push([a,b,b+k],[a,b+k,a+k]);}mesh(p,V,F,convex,plan);}
  // Pierres à pans cassés, épaulement supérieur et joints creux véritables.
  function block(p,c,s,r,detail,az=0){const [hx,hy,hz]=mul(s,.5),V=[];
    const e=Math.min(hx,hz,hy)*(.22+.28*r()),co=Math.cos(az),si=Math.sin(az);
    const ring=detail?[[-hx+e,-hz],[hx-e,-hz],[hx,-hz+e],[hx,hz-e],[hx-e,hz],[-hx+e,hz],[-hx,hz-e],[-hx,-hz+e]]:[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
    const cut=Math.min(hy*.20,e*.6),skew=detail?e*.38*(r()-.5):0;
    const layers=detail===2?[[-hy,1],[hy-cut,1],[hy,.88]]:[[-hy,1],[hy,1]];
    for(const [y,k] of layers)for(const [x,z] of ring){const xx=x*k+skew*y/hy,zz=z*k;V.push([c[0]+co*xx-si*zz,c[1]+y,c[2]+si*xx+co*zz]);}
    rings(p,V,ring.length,layers.length,true,detail===2?.66:.90);
  }
  function frame(w){const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));return[u,cross(w,u)];}
  function tube(p,path,radii,k){const V=[];let previous;for(let i=0;i<path.length;i++){
    const w=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));let u=previous?sub(previous,mul(w,dot(previous,w))):frame(w)[0];u=Math.hypot(...u)<1e-8?frame(w)[0]:unit(u);const v=cross(w,u);previous=u;
    for(let j=0;j<k;j++){const a=TAU*j/k;V.push(add(path[i],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),radii[i])));}}
    rings(p,V,k,path.length,false,.12);
  }
  function pebble(p,c,scale,r,k){const V=[add(c,[0,-scale[1],0]),add(c,[.15*scale[0],scale[1],0])],F=[];
    for(let j=0;j<k;j++){const a=TAU*j/k,d=.79+.21*r();V.push(add(c,[scale[0]*d*Math.cos(a),scale[1]*.18*(r()-.5),scale[2]*d*Math.sin(a)]));}
    for(let j=0;j<k;j++){const a=2+j,b=2+(j+1)%k;F.push([0,a,b],[1,b,a]);}mesh(p,V,F);}
  function leaf(p,a,b,w,r){const d=unit(sub(b,a)),[u,v]=frame(d),az=r()*TAU;
    const side=add(mul(u,Math.cos(az)),mul(v,Math.sin(az))),n=cross(d,side),m=mix(a,b,.43);
    mesh(p,[a,b,add(m,mul(side,w)),add(m,mul(side,-w)),add(m,mul(n,w*.17)),add(m,mul(n,-w*.09))],
      [[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,5,2],[2,5,1],[1,5,3],[3,5,0]]);}
  B.poste[N]={placement:{recul:[8,24],pas:75,souplesse:.08,rayon:5.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},far=o.niveau===1,g=seed(o.graine);
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const rr=(f,i=0)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const palette={s0:[23,[.208,.190,.155]],s1:[23,[.228,.207,.169]],s2:[23,[.188,.173,.144]],s3:[23,[.251,.225,.184]],s4:[23,[.161,.148,.125]],
      corniche:[23,[.184,.161,.119]],racines:[26,[.083,.049,.027]],lianes:[26,[.047,.039,.020]],
      mousse:[27,saison==='hiver'?[.044,.061,.025]:[.063,.093,.028]],lichen:[27,[.132,.151,.078]],
      feuille:[27,{printemps:[.106,.201,.039],ete:[.049,.119,.021],automne:[.145,.112,.028],hiver:[.072,.061,.027]}[saison]],
      feuille2:[27,{printemps:[.061,.132,.026],ete:[.028,.078,.016],automne:[.082,.071,.020],hiver:[.042,.039,.017]}[saison]]};
    const pieces=[],by=Object.create(null),P=k=>{if(!by[k]){const [mat,col]=palette[k];by[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:col.slice(),groupe:N};pieces.push(by[k]);}return by[k];};
    const r=rr(1),stone=()=> 's'+Math.min(4,Math.floor(r()*5)),S=(x,y,z,dx,dy,dz,k,det,az=0)=>block(P(k||stone()),[x,y+dy/2,z],[dx,dy,dz],r,far?0:det===undefined?1:det,az);
    // Soubassement de sept mètres, trois retraits et escalier d'accès en façade.
    S(0,0,0,6.8,.22,7,'s2',0);S(-.12,.22,0,6.35,.20,6.55,'s0',2);S(-.19,.42,0,5.94,.26,6.06,'s1',2);
    S(3.12,.22,0,.49,.20,2.38,'corniche',2);S(2.93,.42,0,.55,.18,2.25,'s1',2);
    if(!far){for(let i=0;i<8;i++){const z=-2.45+i*.70+(r()-.5)*.025;if(Math.abs(z)>1.16)S(3.045,.24,z,.095,.16,.66,stone(),1);}
      for(const side of [-1,1])for(let i=0;i<7;i++)S(-2.70+i*.80,.43,side*3.025,.75,.20,.09,stone(),1);}
    // Fond de la cella et murs latéraux, assises décalées, brèche à droite.
    // x négatif = fond; chaque bloc haut est supporté par l'assise inférieure.
    const H=.53,y0=.68;
    for(let j=0;j<7;j++){
      const y=y0+j*H;
      if(j===0)S(-2.52,y,0,far?.74:.56,7*H,far?4.85:4.65,'s4',0);
      if(!far)for(let i=0;i<5;i++){const z=-1.93+i*.965+(j%2?.085:-.055)+(r()-.5)*.038;S(-2.52+(r()-.5)*.035,y+.012,z,.76,.508,.941,stone(),1);}
      for(const side of [-1,1]){const count=side<0?[4,4,4,4,3,3,2][j]:[4,4,3,2,2,1,1][j];
        S(-1.97+count*.45,y+.003,side*2.08,count*.90-.05,H-.006,far?.62:.46,far?(j%2?'s0':'s2'):'s4',0);
        if(!far)for(let i=0;i<count;i++){const x=-1.56+i*.9+(j%2?.065:-.04)+(r()-.5)*.035;const fracture=i===count-1&&j>0&&j<6&&(side>0||j>2);S(x,y+.012,side*(2.08+(r()-.5)*.025),.879-(fracture?.035*r():0),.508-(fracture?.085*r():0),.65,stone(),1,fracture?.045*(r()-.5):0);}}
    }
    // Portique : trois piliers intacts, quatrième brisé à mi-hauteur.
    for(const [idx,z] of [-2.13,-.94,.94,2.13].entries()){
      const broken=idx===3,x=1.98,top=broken?2.54:3.88;
      S(x,.68,z,.82,.22,.79,'corniche',2);S(x,.90,z,.66,.17,.65,'s1',2);
      if(far){S(x,1.07,z,.53,top-1.07-(broken?0:.30),.52,idx%2?'s1':'s0');}
      else {const count=broken?3:5,h=(top-1.07-(broken?0:.30))/count;
        for(let j=0;j<count;j++)S(x+(r()-.5)*.04,1.07+j*h+.01,z+(r()-.5)*.035,.535+(r()-.5)*.035,h-.021,.53+(r()-.5)*.03,stone(),1);}
      if(!broken){S(x,3.58,z,.67,.15,.65,'corniche',2);S(x,3.73,z,.79,.15,.75,'s3',2);}
      else if(!far)S(x+.07,2.43,z-.04,.39,.13,.36,'s4',2,.16);
    }
    // Architrave encore portée par les trois piliers, fronton à gradins fracturé.
    S(1.98,3.88,-.67,.88,.25,3.83,'corniche',2);S(1.98,4.13,-.72,.79,.45,3.62,'s1',2);
    S(1.98,4.58,-.87,.94,.18,3.48,'corniche',2);
    for(const [z,y,w] of [[-.82,4.76,2.55],[-.65,5.02,1.92],[-.87,5.28,1.27],[-1.03,5.54,.59]])S(1.93,y,z,.72,.26,w,'s2',2);
    if(!far){for(let i=0;i<7;i++)S(2.39,4.20,-2.16+i*.47,.075,.28,.31,i%2?'s3':'corniche',1);}
    // Toit effondré, survivance du massif arrière sur deux murs porteurs.
    S(-2.47,4.39,-.66,.91,.23,3.73,'corniche',2);
    S(-1.76,4.39,-1.92,2.30,.22,.82,'corniche',2);
    for(let j=0;j<5;j++){
      const y=4.62+j*.33,w=2.58-j*.35;
      S(-2.36+j*.075,y,-.92-j*.045,.95-j*.105,.31,w,j%2?'s2':'s0',1,(r()-.5)*.025);
      if(j<3)S(-1.67-j*.11,y,-1.79,1.46-j*.24,.31,.59-j*.07,'s1',1,(r()-.5)*.025);
    }
    S(-2.08,6.27,-1.15,.42,.29,.61,'s3',2,.045);
    // Blocs tombés, à l'intérieur et au bord de l'escalier. Pas de toit neuf.
    const deb=[[-.32,-.61],[.64,1.32],[2.65,2.43],[2.54,1.79],[.23,1.83],[-1.05,.48],[-2.15,1.48],[-.18,-1.64],[1.33,-2.62],[.75,-.18],[2.77,-2.35],[1.88,2.76]];
    deb.forEach(([x,z],i)=>{if(far&&i%3)return;const t=rr(2,i),h=.20+.26*t();S(x,.68,z,.32+.33*t(),h,.29+.30*t(),stone(),1,(t()-.5)*1.5);
      if(!far&&i%2===0)S(x+.18,.68+h*.74,z-.12,.27,.15,.24,'s4',1,.4);});
    // Racines épaisses serpentant sur le socle, extrémités fines à la terre.
    const roots=[[[-2.9,2.66,-2.42],[-2.91,1.83,-2.58],[-2.85,.79,-2.69],[-2.0,.73,-2.81],[-.94,.70,-2.87],[.15,.70,-2.91]],
      [[-2.89,1.6,-2.47],[-3.0,.68,-2.30],[-3.18,.44,-1.84],[-3.25,.25,-1.0],[-3.29,.23,-.27]],
      [[1.82,1.86,2.32],[1.84,1.34,2.43],[1.69,.89,2.52],[2.05,.74,2.67],[2.57,.71,2.79],[2.92,.48,2.95]],
      [[-1.18,2.41,2.36],[-1.05,1.88,2.43],[-1.28,1.36,2.47],[-1.10,.79,2.55],[-.47,.72,2.63],[.21,.71,2.65]]];
    roots.forEach((path,i)=>{if(far&&i===3)return;const t=rr(3,i),points=far?[path[0],path[2],path[path.length-1]]:path.map((v,j)=>add(v,[.025*(t()-.5),0,.025*(t()-.5)]));
      tube(P('racines'),points,points.map((_,j)=>.095*Math.pow(1-j/points.length,1.4)*(j===0?.60:1)+.006),far?3:6);});
    // Lianes plaquées aux piédroits, retombées du linteau et angles humides.
    const vines=[[2.46,-2.13,4.68,.78],[2.43,-.86,4.58,2.12],[2.43,.88,4.52,1.12],[-.5,-2.47,3.39,.76],[-2.98,-1.16,5.98,1.08],[-2.98,1.12,4.20,1.3],[.35,2.43,2.20,.75]];
    vines.forEach(([x,z,hi,lo],i)=>{if(far&&i%2)return;const t=rr(4,i),count=far?4:9,path=[];
      for(let j=0;j<count;j++){const q=j/(count-1),a=Math.sin(q*7+i)*.12+(t()-.5)*.07;path.push([x+(i===3||i===6?a:.015*Math.sin(q*9)),hi+(lo-hi)*q,z+(i===3||i===6?0:a)]);}
      tube(P('lianes'),path,path.map((_,j)=>.021*(1-j/count)+.006),far?3:5);
      const density=saison==='hiver'?.19:saison==='printemps'?.81:1,leaves=Math.max(2,Math.floor((far?5:18)*density));
      for(let j=0;j<leaves;j++){const q=(j+.35)/leaves*(count-1),k=Math.min(count-2,Math.floor(q)),a=mix(path[k],path[k+1],q-k),sgn=j%2?1:-1;
        const l=.13+.13*t(),front=i!==3&&i!==6,b=add(a,[front?.075*(i===4||i===5?-1:1)+wind*.014:sgn*l,-.025-.09*t(),front?sgn*l:(i===3?-.10:.10)]);leaf(P(j%3?'feuille':'feuille2'),a,b,.052+.030*t(),t);}});
    // Mousses en colonies irrégulières : dessus des assises, pied et fissures.
    const moss=[[-2.25,.71,-2.78],[2.40,.73,-2.38],[2.35,.73,2.53],[1.93,4.77,-1.94],[-2.39,4.64,-2.03],[-1.65,4.65,-1.96],[-2.76,.75,1.89],[.28,.73,-2.65],[1.28,.73,2.7],[-2.12,5.94,-1.30],[-.19,2.80,2.08],[-1.98,3.87,2.08],[1.98,2.54,2.13]];
    moss.forEach((c,i)=>{if(far&&(i%2||i>9))return;const t=rr(5,i);for(let j=0;j<(far?1:5);j++){const a=t()*TAU,rad=.24*Math.sqrt(t()),h=.035+.045*t();pebble(P((j+i)%4?'mousse':'lichen'),add(c,[rad*Math.cos(a),h*.40,rad*Math.sin(a)]),[.11+.10*t(),h,.09+.075*t()],t,far?4:6);}});
    if(!far){for(let i=0;i<16;i++){const t=rr(6,i),z=-2.27+4.4*t(),y=.86+3.36*t();pebble(P(i%3?'lichen':'mousse'),[-2.904,y,z],[.025,.07+.08*t(),.075+.085*t()],t,5);}
      // Colonies verticales regroupées près des joints et de la brèche, pas en points uniformes.
      const t=rr(7);for(const [x,y,z] of [[-1.90,1.15,2.405],[-1.21,2.26,2.405],[-.43,1.69,2.405],[.62,1.12,2.405],[1.98,1.36,2.40]]){
        for(let j=0;j<5;j++)pebble(P(j%3?'mousse':'lichen'),[x+.27*(t()-.5),y+.24*(t()-.5),z+.006*t()],[.07+.10*t(),.045+.08*t(),.018+.018*t()],t,5);}
      // Plaques écaillées, pierres du fronton piquetées aux arêtes de cassure.
      for(let j=0;j<9;j++){const t=rr(8,j);pebble(P(j%3?'s4':'s3'),[2.376,4.23+.24*t(),-2.25+3.03*t()],[.021,.025+.045*t(),.065+.075*t()],t,4);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
