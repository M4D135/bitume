(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-tombee-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 468;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])<.94?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  const palette={ecorce:[26,[.050,.036,.026]],sillons:[26,[.037,.026,.018]],cretes:[26,[.060,.044,.031]],rameaux:[26,[.058,.040,.027]],aubier:[26,[.33,.211,.107]],fibres:[26,[.43,.284,.150]],coeur:[26,[.282,.171,.085]],eclats:[26,[.098,.064,.037]]};
  const saisons={printemps:[[.164,.100,.038],[.255,.158,.061],[.100,.067,.028]],ete:[[.188,.111,.035],[.294,.169,.054],[.113,.069,.026]],automne:[[.192,.096,.025],[.335,.181,.045],[.104,.048,.019]],hiver:[[.105,.056,.025],[.178,.099,.039],[.070,.033,.016]]};
  B.poste[NOM]={placement:{recul:[.55,3.8],pas:18,souplesse:.08,rayon:1.35,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const tir=(i)=>rng(s^Math.imul(i+1,0x9e3779b1)), pieces=[], cache=Object.create(null);
    function piece(k){if(!cache[k]){const [mat,col]=palette[k]||[27,saisons[saison][+k.slice(-1)]];cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:col.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];}
    // Maillages orientés par construction. Normales pondérées par angle, repli
    // local au pli aigu d'une fibre : aucune normale ne regarde sous sa face.
    function mesh(p,f){const ns=p.map(()=>[0,0,0]), normales=[];
      for(const [a,b,c] of f){const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));normales.push(n);
        const ids=[a,b,c];for(let j=0;j<3;j++){const k=ids[j],u=sub(p[ids[(j+1)%3]],p[k]),v=sub(p[ids[(j+2)%3]],p[k]);ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
      const l=ns.map(unit);f.forEach(([a,b,c,k],i)=>{const n=normales[i], fix=j=>dot(l[j],n)> .08?l[j]:n;piece(k).tri.push([p[a],p[b],p[c],fix(a),fix(b),fix(c)]);});}
    // Tubes à cernes déformés et fissures longitudinales : les creux sont
    // des sommets plus bas, non une simple alternance de couleur.
    function tube(path,rad,n,k,r,casse=false){const p=[],f=[], m=path.length, ph=r()*TAU;
      const relief=Array.from({length:n},(_,i)=>(i%3===0?-.19:.06)+.11*(r()-.5));
      const fractures=Array.from({length:n},()=>r()-.5);
      for(let j=0;j<m;j++){const w=unit(sub(path[Math.min(j+1,m-1)],path[Math.max(0,j-1)])),[u,v]=frame(w);
        for(let i=0;i<n;i++){const a=i*TAU/n+ph+.085*Math.sin(j*.73+ph)+.024*Math.sin(i*2.7+j*1.1), rr=rad[j]*(1+relief[i]+.055*Math.sin(j*1.83+i*2.7)+.028*Math.sin(j*.71+i*4.3));
          const q=add(path[j],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));
          p.push(casse&&j===0?add(q,mul(w,.040*fractures[i]+.008*Math.sin(i*2.4)+.075*Math.max(0,Math.sin(a+.75))**6)):q);}}
      for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
        const nu=Math.sin(i*8.15+j*2.17+ph);const t=casse?(relief[i]<-.08&&nu>-.4?'sillons':nu>.61?'cretes':k):k;f.push([a,b,c,t],[a,c,d,t]);}
      if(casse){const w=unit(sub(path[1],path[0])), h=p.length;
        for(let i=0;i<n;i++)p.push(add(mix(path[0],p[i],.42+.20*r()),mul(w,.006+.012*r())));
        const centre=p.length;p.push(add(path[0],[.012,.013,-.009]));
        for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,h+i,h+j,i%3===0?'fibres':'aubier'],[i,h+j,j,'aubier'],[h+i,centre,h+j,i%3===0?'coeur':'aubier']);}
      }else{const h=p.length;p.push(path[0]);for(let i=0;i<n;i++)f.push([h,(i+1)%n,i,k]);}
      const h=p.length;p.push(path[m-1]);for(let i=0;i<n;i++)f.push([h,(m-1)*n+i,(m-1)*n+(i+1)%n,k]);
      mesh(p,f);return p.slice(0,n);
    }
    function fuseau(a,b,largeur,ep,k,r){const w=unit(sub(b,a)),[u,v]=frame(w), p=[a,b],f=[];
      const mid=mix(a,b,.30+.10*r());for(let i=0;i<4;i++){const ang=i*TAU/4+.2*r();p.push(add(mid,add(mul(u,largeur*Math.cos(ang)),mul(v,ep*Math.sin(ang)))));}
      for(let i=0;i<4;i++){const j=2+i,l=2+(i+1)%4;f.push([0,l,j,k],[1,j,l,k]);}mesh(p,f);}
    const r=tir(0), jitter=(v)=>v*(r()-.5);
    const axe=[[-1.105,.165,-.055],[-.90,.152,-.036],[-.67,.140,.009],[-.43,.123,.050],[-.18,.117,.069],[.08,.124,.037],[.32,.110,-.015],[.57,.087,-.071],[.81,.071,-.116],[1.02,.067,-.152],[1.17,.050,-.204]].map((p,i)=>[p[0],p[1]+jitter(.022),p[2]+jitter(.037)]);
    const rayons=[.133,.128,.116,.103,.091,.080,.067,.054,.041,.025,.008].map(v=>v*(.94+.12*r()));
    const idx=[0,2,5,8,10], tr=tir(3), chemin=[], diam=[];
    for(let i=0;i<axe.length;i++){chemin.push(axe[i]);diam.push(rayons[i]);if(i<2&&!loin){const t=.35+.26*tr();chemin.push(add(mix(axe[i],axe[i+1],t),[0,.004*(tr()-.5),.008*(tr()-.5)]));diam.push(rayons[i]*(1-t)+rayons[i+1]*t);}}
    const bord=tube(loin?idx.map(i=>axe[i]):chemin,loin?idx.map(i=>rayons[i]):diam,loin?7:22,'ecorce',tir(1),true);
    // Eclats irréguliers ancrés à la lèvre, fibres effilées de longueurs variées.
    const re=tir(2);for(let i=0;i<(loin?2:7);i++){const j=Math.floor(i*bord.length/(loin?2:7)),a=mix(axe[0],bord[j],.78), b=add(bord[j],[-(.012+.060*re()),.009*(re()-.5),.014*(re()-.5)]);fuseau(a,b,.006+.007*re(),.003+.004*re(),i%3?'fibres':'aubier',re);}
    const rameaux=[{i:3,p:[[-.28,.235,.22],[-.04,.278,.37],[.22,.305,.48],[.40,.32,.54]],r:[.061,.043,.028,.013,.004]},
      {i:5,p:[[.21,.21,-.19],[.38,.26,-.37],[.61,.245,-.47],[.76,.20,-.52]],r:[.048,.032,.019,.009,.003]},
      {i:7,p:[[.71,.155,.035],[.88,.18,.18],[1.01,.18,.26],[1.09,.145,.29]],r:[.031,.020,.013,.007,.0028]}];
    const folioles=[];
    for(let i=0;i<rameaux.length;i++){const t=rameaux[i], rr=tir(10+i), path=[axe[t.i],...t.p.map(p=>add(p,[.035*(rr()-.5),.035*(rr()-.5),.045*(rr()-.5)]))];
      const ids=loin?[0,2,4]:[0,1,2,3,4];tube(ids.map(j=>path[j]),ids.map(j=>t.r[j]),loin?5:9,'rameaux',rr);
      // Fourche secondaire, asymétrique et raccordée à la branche porteuse.
      const orig=path[2], side=i===1?-1:1, mid=add(orig,[.075,.064,.095*side]), fin=add(orig,[.18,.065+.035*rr(),.16*side]);
      if(!loin||i<2)tube(loin?[orig,fin]:[orig,mid,fin],loin?[.012,.002]:[.012,.007,.0018],loin?4:6,'rameaux',rr);
      for(let j=0;j<6;j++){const seg=j<3?2:3,a=loin?mix(path[2],path[4],.17+.13*j):mix(path[seg],path[seg+1],.14+.29*(j%3));folioles.push([a,i,j]);}
      if(!loin||i<2)for(let j=0;j<3;j++)folioles.push([mix(orig,fin,.29+.28*j),i,8+j]);
    }
    if(!loin)folioles.push([mix(axe[8],axe[10],.58),3,0]);
    // Feuille marcescente, nervure bombée, bords roulés et épaisseur fermée.
    function feuille(a,w,L,W,k,rr){const [u,v]=frame(w), p=[a,add(a,add(mul(w,L),mul(v,-.14*L)))], f=[];
      const stations=loin?[.49]:[.25,.51,.76], roulis=(rr()-.5)*.8;
      stations.forEach((t,j)=>{const c=add(a,add(mul(w,L*t),mul(v,L*(.12*Math.sin(Math.PI*t)-.14*t*t))));const largeur=W*Math.sin(Math.PI*t)**.72*(.86+.25*rr()), ep=loin?.003:.0022;
        p.push(add(c,add(mul(u,largeur),mul(v,largeur*(.18+roulis)))),add(c,mul(v,largeur*.22+ep)),add(c,add(mul(u,-largeur*(.82+.22*rr())),mul(v,largeur*(.19-roulis)))),add(c,mul(v,-ep)));});
      for(let j=0;j<stations.length;j++)for(let i=0;i<4;i++){const x=2+j*4+i,y=2+j*4+(i+1)%4;if(!j)f.push([0,y,x,k]);if(j===stations.length-1)f.push([1,x,y,k]);else f.push([x,y,y+4,k],[x,y+4,x+4,k]);}mesh(p,f);
    }
    folioles.forEach(([a,i,j],index)=>{const rr=tir(100+index);if(loin?(j%4!==1||saison==='hiver'&&j>5):(saison==='hiver'&&j%3===0))return;
      const signe=j%2===0?1:-1, az=(i===1?-1:1)*(.45+rr())+signe*1.4;
      const w=unit([-.22+.88*rr(),i===3?.08+.24*rr():-.46+.84*rr()+vent*.15,Math.sin(az)*(.55+.35*rr())]);
      feuille(a,w,.080+.074*rr(),.019+.019*rr(),'feuille'+(j+i)%3,rr);});
    // Petites écailles de l'écorce relevées, avec leurs deux versants visibles.
    if(!loin){const rr=tir(8);
      const a=add(axe[0],[.012,.086,.035]), b=add(axe[1],[.145,.088,.025]);fuseau(a,b,.018,.010,'aubier',rr);
      const c=add(axe[0],[.008,.083,.061]), d=add(axe[1],[.095,.084,.057]);fuseau(c,d,.011,.006,'fibres',rr);for(let i=0;i<7;i++){const j=1+i%7,t=.18+.55*rr(), c=mix(axe[j],axe[j+1],t), rad=mix([rayons[j]],[rayons[j+1]],t)[0], az=(rr()-.5)*2.5;
      const a=add(c,[0,rad*Math.cos(az)*.95,rad*Math.sin(az)]),b=add(a,[.045+.038*rr(),.009+.009*rr(),.004*(rr()-.5)]);fuseau(a,b,.009+.005*rr(),.004,'eclats',rr);}}
    // Recaler les deux LOD à 2,40 m, sur le sol, sans déformer les normales.
    const pos=new Set(),norm=new Set();for(const p of pieces)for(const t of p.tri){for(let i=0;i<3;i++){pos.add(t[i]);norm.add(t[i+3]);}}
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity;for(const p of pos){xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);}
    const cx=(xmin+xmax)/2,sx=2.4/(xmax-xmin);for(const p of pos){p[0]=(p[0]-cx)*sx;p[1]-=ymin;}for(const n of norm){const q=unit([n[0]/sx,n[1],n[2]]);n[0]=q[0];n[1]=q[1];n[2]=q[2];}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
