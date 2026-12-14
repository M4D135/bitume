(function(B){'use strict';B.poste=B.poste||{};
  const NOM='branche-tombee-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 561;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={ecorce:[26,[.050,.036,.026]],sillons:[26,[.033,.024,.018]],ecailles:[26,[.074,.057,.044]],bois:[26,[.39,.245,.115]],fibres:[26,[.22,.131,.062]],poussiere:[26,[.096,.080,.060]],feuille0:[27,[.150,.096,.016]],feuille1:[27,[.105,.050,.020]],feuille2:[27,[.205,.108,.037]]};
  const saisons={printemps:[[.075,.068,.025],[.115,.083,.030],[.150,.096,.036]],ete:[[.091,.077,.023],[.135,.083,.025],[.183,.111,.038]],automne:[palette.feuille0[1],palette.feuille1[1],palette.feuille2[1]],hiver:[[.086,.055,.025],[.063,.039,.023],[.116,.075,.038]]};
  B.poste[NOM]={placement:{recul:[.65,7],pas:12,souplesse:.025,rayon:1.35,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne';
    const r=rng(seed(o.graine)), pieces=[], cache={};
    function piece(k){if(!cache[k]){const [mat,c]=palette[k], couleur=k.startsWith('feuille')?saisons[saison][+k.slice(-1)]:c;cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];}
    // Normales par sommet et par surface : les cassures restent vives.
    function mesh(p,f){const sums=new Map(), normals=[];for(const [a,b,c,k,g='lat'] of f){const n=cross(sub(p[b],p[a]),sub(p[c],p[a]));normals.push(unit(n));for(const i of [a,b,c]){const id=g+':'+i;sums.set(id,add(sums.get(id)||[0,0,0],n));}}
      f.forEach(([a,b,c,k,g='lat'],j)=>{const n=normals[j], ns=[a,b,c].map(i=>{const v=unit(sums.get(g+':'+i));return dot(v,n)>.015?v:n;});piece(k).tri.push([p[a],p[b],p[c],...ns]);});}
    function tube(path,rad,n,fracture=false,accent=false){const p=[], f=[], phase=r()*TAU;
      for(let j=0;j<path.length;j++){const w=unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(j-1,0)]));const u=unit(cross([0,0,1],w)), v=cross(w,u);
        for(let i=0;i<n;i++){const a=i*TAU/n+phase, rr=rad[j]*(1+.10*Math.sin(5*a+phase)+.065*Math.cos(3*a+j*.38)+.06*(r()-.5)+.055*Math.cos(8*a+.2*j));
          let q=add(path[j],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));if(fracture&&j===0)q=add(q,mul(w,.055*r()+.043*Math.sin(a*3)+.014*Math.cos(a*7)));p.push(q);}}
      for(let j=0;j<path.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
        const k=accent?((i+Math.floor(j/3))%5===1?'sillons':(i+Math.floor(j/2))%7===4?'ecailles':'ecorce'):'ecorce';f.push([a,b,c,k],[a,c,d,k]);}
      if(fracture){const inner=p.length;for(let i=0;i<n;i++){const q=mix(path[0],p[i],.44);q[0]+=.019+.025*r();p.push(q);}const centre=p.length;p.push(add(path[0],[.045,.009,-.008]));
        for(let i=0;i<n;i++){const b=(i+1)%n,k=i%5===2?'fibres':'bois';f.push([i,inner+i,inner+b,k,'cassure'],[i,inner+b,b,k,'cassure'],[inner+i,centre,inner+b,i%4===0?'fibres':'bois','cassure']);}}
      else{const a=p.length;p.push(path[0]);for(let i=0;i<n;i++)f.push([a,(i+1)%n,i,'ecorce','base']);}
      const a=p.length, last=(path.length-1)*n;p.push(path.at(-1));for(let i=0;i<n;i++)f.push([a,last+i,last+(i+1)%n,'fibres','bout']);mesh(p,f);
      return p.slice(0,path.length*n);
    }
    function shard(a,b,width,depth,k){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w)),v=cross(w,u);
      const p=[add(a,mul(u,width)),add(a,mul(v,depth)),add(a,mul(u,-width)),add(a,mul(v,-depth)),b];mesh(p,[[0,2,1,k,'base'],[0,3,2,k,'base'],[0,1,4,k],[1,2,4,k],[2,3,4,k],[3,0,4,k]]);}
    function leaf(a,d,L,W,k){const w=unit(d),u=unit(cross(Math.abs(w[1])<.93?[0,1,0]:[0,0,1],w)),v=cross(w,u),p=[a];const outline=loin?[[.50,1],[1,0],[.50,-1]]:[[.23,.65],[.40,.93],[.57,.70],[.72,.79],[1,0],[.74,-.70],[.52,-.96],[.30,-.60]];
      for(const [t,h] of outline)p.push(add(a,add(mul(w,L*t),add(mul(u,W*h),mul(v,L*(.10*t*t+.06*h*h+.04*h))))));
      const top=p.length,m=add(a,add(mul(w,L*.49),mul(v,L*.12)));p.push(m,add(m,mul(v,-L*.055)));const f=[];
      // Contour horaire vu depuis v : les deux peaux partagent le bord.
      for(let i=0;i<top;i++){const j=(i+1)%top;f.push([top,j,i,k,'dessus'],[top+1,i,j,k,'dessous']);}mesh(p,f);}
    const dz=(r()-.5)*.045;
    const path=[[-1.16,.145,0],[-.91,.132,.025+dz],[-.54,.110,.015],[-.15,.087,-.075],[.23,.080,-.045],[.58,.075,.045],[.91,.049,.09],[1.18,.032,.16]];
    const rad=[.133,.120,.103,.085,.066,.049,.032,.012];
    const inds=loin?[0,2,4,7]:[0,.5,1,1.5,2,2.5,3,4,5,6,7];
    const along=(arr,i)=>i%1?mix(arr[Math.floor(i)],arr[Math.ceil(i)],.5):arr[i];
    const radii=i=>i%1?(rad[Math.floor(i)]+rad[Math.ceil(i)])*.5:rad[i];
    const ring=tube(inds.map(i=>along(path,i)),inds.map(radii),loin?7:16,true,true);
    for(let i=0;i<(loin?2:11);i++){const q=ring[(i*3)%(loin?7:16)], a=mix(path[0],q,.83), b=add(a,[-.012-.065*r(),.012*(r()-.5),.018*(r()-.5)]);shard(a,b,.008+.010*r(),.003+.004*r(),i%4?'bois':'fibres');}
    const forks=[{a:path[2],m:[-.20,.15,.23],b:[.38,.09,.55],r:.055},{a:path[4],m:[.48,.13,-.25],b:[.84,.045,-.48],r:.035},{a:path[5],m:[.78,.14,.21],b:[1.08,.22,.35],r:.022}];
    const count=forks.length;
    for(let i=0;i<count;i++){const {a,m,b,r:rr}=forks[i];const bend=add(mix(a,m,.45),[.012,.013,-.009]);tube(loin?[a,m,b]:[a,bend,m,b],loin?[rr,rr*.55,.005]:[rr,rr*.78,rr*.48,.005],loin?4:8,false,true);
      const nt=loin?1:3;for(let j=0;j<nt;j++){const at=mix(m,b,.25+j*.26), s=j%2?1:-1, fin=add(at,[.09+.05*r(),.065+.055*r(),s*(.075+.05*r())]);tube([at,fin],[.009,.0025],loin?3:5);
        const nl=loin?(saison==='hiver'?2:3):(saison==='hiver'?2:4);for(let l=0;l<nl;l++){const base=mix(at,fin,.35+l*.57/Math.max(1,nl-1)), az=r()*TAU, direction=[.3+.7*Math.cos(az),.15+.55*(r()-.5),Math.sin(az)];leaf(base,direction,.060+.034*r(),.017+.012*r(),'feuille'+((i+j+l)%3));}}}
    if(!loin){for(let j=0;j<7;j++){const a=along(path,inds[j]),b=along(path,inds[j+1]);for(let i=0;i<5;i++){const k=Math.floor(r()*16),t=.10+.40*r(),u=t+.17+.22*r();const edgeA=ring[j*16+k],edgeB=ring[(j+1)*16+k];const q=mix(mix(a,b,t),mix(edgeA,edgeB,t),.985),end=mix(mix(a,b,u),mix(edgeA,edgeB,u),1.008);shard(q,end,.004+.006*r(),.002+.002*r(),i%4===0?'poussiere':'ecailles');}}}
    // Une mise à l'échelle longitudinale minime conserve les 2,40 m, et le point bas touche le sol.
    const points=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)points.add(t[i]);
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity;for(const p of points){xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);}
    const sx=2.4/(xmax-xmin);for(const p of points){p[0]=(p[0]-(xmin+xmax)/2)*sx;p[1]-=ymin;}
    for(const p of pieces)for(const t of p.tri)for(let i=3;i<6;i++)t[i]=unit([t[i][0]/sx,t[i][1],t[i][2]]);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
