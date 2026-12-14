(function(B){'use strict';B.poste=B.poste||{};
  const NOM='gant-gauche-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Sections elliptiques, base et pointe fermées. Repère transporté par
  // projection d'un axe fixe : aucun retournement dans la prise courbe.
  function tube(p,sections,n,ref){
    const pts=[],faces=[],norm=[];
    for(let i=0;i<sections.length;i++){
      const [c,a,b]=sections[i],t=unit(sub(sections[Math.min(i+1,sections.length-1)][0],sections[Math.max(i-1,0)][0]));
      const u=unit(sub(ref,mul(t,dot(ref,t)))),v=cross(t,u);
      for(let j=0;j<n;j++){const h=j*TAU/n;pts.push(add(c,add(mul(u,a*Math.cos(h)),mul(v,b*Math.sin(h)))));}
      if(i)for(let j=0;j<n;j++){const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n,c=i*n+(j+1)%n,d=i*n+j;faces.push([a,b,c],[a,c,d]);}
    }
    const l=pts.length, end=l-n;pts.push(sections[0][0],sections.at(-1)[0]);
    for(let j=0;j<n;j++){faces.push([l,(j+1)%n,j],[l+1,end+j,end+(j+1)%n]);}
    for(const _ of pts)norm.push([0,0,0]);
    for(const f of faces){const a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);norm[i]=add(norm[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const ns=norm.map(unit);
    for(const f of faces)p.tri.push([...f.map(i=>pts[i]),...f.map(i=>ns[i])]);
  }
  function surface(sec,i,h,ref,off=0){const [c,a,b]=sec[i],t=unit(sub(sec[Math.min(i+1,sec.length-1)][0],sec[Math.max(i-1,0)][0]));const u=unit(sub(ref,mul(t,dot(ref,t)))),v=cross(t,u);return add(c,add(mul(u,(a+off)*Math.cos(h)),mul(v,(b+off)*Math.sin(h))));}
  B.poste[NOM]={placement:{recul:[0,0],pas:.20,souplesse:0,rayon:.11,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},lo=o.niveau===1;let s=seed(o.graine);
    const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
    const pieces=[],pal={cuir:[28,[.55,.43,.32]],doigts:[28,[.52,.40,.29]],pouce:[28,[.54,.42,.31]],poignet:[28,[.48,.36,.25]],rouge:[28,[.35,.025,.019]],jonc:[28,[.37,.26,.17]],fil:[29.125,[.64,.52,.38]],patine:[28,[.45,.34,.25]],pli:[28,[.49,.37,.27]]};
    function piece(k){let p=pieces.find(p=>p.nom==='poste-'+NOM+'-'+k);if(!p){const [mat,couleur]=pal[k];p={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);}return p;}
    const T=(k,p,n,r)=>tube(piece(k),p,n,r);
    const sections=(rows)=>rows.map(([x,y,z,a,b])=>[[x,y,z],a,b]);
    // La jante virtuelle (non livrée) suit Y, axe X=Z=0, rayon 13 mm.
    // Dos de la main à Z négatif, pouce sur la face arrière (X négatif).
    const palm=[[-.025,.028,-.045,.016,.018],[-.023,.035,-.044,.018,.020],[-.021,.042,-.041,.0165,.0195],[-.018,.050,-.039,.021,.0215],[-.015,.061,-.036,.022,.021],[-.012,.079,-.033,.025,.019],[-.012,.100,-.033,.025,.019],[-.010,.118,-.032,.023,.017],[-.008,.129,-.030,.018,.014],[-.008,.134,-.027,.010,.009],[-.008,.136,-.026,.003,.003]];
    T('cuir',sections(lo?palm.filter((_,i)=>[0,2,4,6,8,10].includes(i)):palm),lo?8:18,[1,0,0]);
    const cuff=[[-.030,.002,-.053,.014,.017],[-.029,.007,-.052,.017,.021],[-.028,.012,-.051,.017,.021],[-.027,.018,-.049,.016,.020],[-.025,.029,-.045,.015,.018],[-.024,.034,-.043,.014,.017]];
    T('poignet',sections(lo?cuff.filter((_,i)=>[0,2,3,5].includes(i)):cuff),lo?8:18,[1,0,0]);
    T('rouge',sections(cuff.slice(1,4).map(([x,y,z,a,b])=>[x,y,z,a+.0014,b+.0014])),lo?8:18,[1,0,0]);
    const fingers=[{y:.066,w:.0080,r:.0232,fin:3.18},{y:.085,w:.0090,r:.0235,fin:3.48},{y:.104,w:.0092,r:.0240,fin:3.64},{y:.123,w:.0085,r:.0240,fin:3.54}];
    fingers.forEach((f,i)=>{
      const phase=rand()*TAU, len=lo?6:23, n=lo?7:14, p=[];
      function point(t){const a=-.64+(f.fin+.64)*t, r=f.r+.00035*Math.sin(phase+t*5)+.0015*(1-t)*(1-t);
        const y=f.y-.0035*t+.0014*Math.sin(a), cap=t<.07?.58+.42*t/.07:t>.88?1-.83*(t-.88)/.12:1;
        const fold=lo?0:.0008*Math.cos(17*a+phase)*Math.exp(-Math.pow((t-.52)/.25,2));
        const w=f.w*cap*(1-.12*t), thick=Math.min(r-.01315,.0086*cap+fold);
        return {c:[r*Math.sin(a),y,-r*Math.cos(a)],w,thick,a};}
      for(let j=0;j<=len;j++){const v=point(j/len);p.push([v.c,v.w,v.thick]);}
      T('doigts',p,n,[0,1,0]);
      if(!lo){
        // Deux lignes de couture latérales, sous la crête dorsale.
        for(const side of [-1,1]){
          const seam=[];
          for(let j=0;j<=15;j++){const t=.07+.83*j/15,v=point(t),rr=v.thick*.73;seam.push([[v.c[0]+rr*Math.sin(v.a),v.c[1]+side*v.w*.72,v.c[2]-rr*Math.cos(v.a)],.00052,.00048]);}
          T('jonc',seam,5,[0,1,0]);
          for(let j=0;j<6;j++){const a=seam[2*j+1][0],b=mix(a,seam[2*j+2][0],.48);T('fil',[[a,.00048,.00036],[b,.00048,.00036]],4,[0,1,0]);}
        }
        // Renfort de frottement aux phalanges, une petite zone de cuir terni.
        const sc=[];for(let j=0;j<5;j++){const t=.35+.17*j/4,v=point(t),r=v.thick*.97;sc.push([[v.c[0]+r*Math.sin(v.a),v.c[1],v.c[2]-r*Math.cos(v.a)],.0026*Math.sin(Math.PI*(j+.5)/5),.00046]);}T('patine',sc,6,[0,1,0]);
      }
    });
    const thumb=[[-.015,.091,-.041,.006,.008],[-.024,.103,-.035,.012,.013],[-.029,.113,-.025,.013,.012],[-.031,.121,-.014,.012,.011],[-.032,.126,-.003,.011,.010],[-.030,.126,.006,.010,.009],[-.026,.123,.014,.009,.008],[-.021,.118,.020,.008,.007],[-.018,.112,.020,.005,.005],[-.017,.109,.019,.002,.002]];
    T('pouce',sections(lo?thumb.filter((_,i)=>[0,2,4,6,8,9].includes(i)):thumb),lo?8:16,[1,0,0]);
    if(!lo){
      const ref=[1,0,0],th=sections(thumb),pa=sections(palm);
      const seam=th.slice(1,9).map((_,i)=>[surface(th,i+1,2.7+.20*Math.sin(i*.6),ref,.0002),.00062,.00052]);T('jonc',seam,6,[0,1,0]);
      // Double couture de dos, oblique du poignet au raccord du pouce.
      for(const side of [-1,1]){
        const dos=pa.slice(1,9).map((_,i)=>[surface(pa,i+1,2.82+.42*i/7+side*.075,ref,.00035),.00056,.00047]);
        T('jonc',dos,6,[0,0,1]);
        for(let j=0;j<7;j++){const a=dos[j][0],b=mix(a,dos[j+1][0],.30);T('fil',[[a,.00051,.00038],[b,.00051,.00038]],4,[0,0,1]);}
      }
      // Deux petites zones de frottement irrégulières autour de la couture.
      for(let k=0;k<2;k++){const a=[];for(let i=3;i<7;i++){const h=2.40+k*1.12+.05*(rand()-.5);a.push([surface(pa,i,h,ref,-.00015),.00055,.0014*Math.sin(Math.PI*(i-2.5)/4)]);}T('patine',a,6,[0,0,1]);}
      // Les plis sont des bourrelets souples, pas des lignes de fil.
      for(let k=0;k<3;k++){const a=[];for(let j=0;j<11;j++){const t=2.1+2.03*j/10;let p=surface(pa,k+1,t,ref,.00035);p[1]+=.0012*Math.sin(t*3+k*.8);const r=.00045+.00045*Math.sin(Math.PI*(j+.5)/11);a.push([p,r,r*.75]);}T('pli',a,5,[0,1,0]);}

    }
    // Translation commune : point le plus bas exactement au sol.
    let ymin=Infinity;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)ymin=Math.min(ymin,t[i][1]);
    const vus=new Set();for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)if(!vus.has(t[i])){vus.add(t[i]);t[i][1]-=ymin;}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
