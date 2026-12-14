(function(B){'use strict';B.poste=B.poste||{};
  // Barrière forestière, x longitudinal, y haut, z côté forêt.
  // Deux lisses de quatre mètres, poteaux décalés de deux mètres.
  const TAU=2*Math.PI, nom='barriere-bois';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 102;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage fermé. Normales pondérées par angle, pli conservé sur les
  // coupes et sur les très fines écailles quand une moyenne se retourne.
  function mesh(p,pts,faces,orient=false){
    const c=mul(pts.reduce(add,[0,0,0]),1/pts.length), ns=pts.map(()=>[0,0,0]);
    const fs=faces.map(f=>{
      const a=f.slice();let n=unit(cross(sub(pts[a[1]],pts[a[0]]),sub(pts[a[2]],pts[a[0]])));
      if(orient&&dot(n,sub(pts[a[0]],c))<0){[a[1],a[2]]=[a[2],a[1]];n=mul(n,-1);}
      for(let j=0;j<3;j++){const k=a[j],u=sub(pts[a[(j+1)%3]],pts[k]),v=sub(pts[a[(j+2)%3]],pts[k]);ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
      return [a,n];
    });
    const smooth=ns.map(n=>Math.hypot(...n)>1e-10?unit(n):[0,1,0]);
    for(const [a,n] of fs)p.tri.push([...a.map(i=>pts[i]),...a.map(i=>dot(smooth[i],n)>1e-6?smooth[i]:n)]);
  }
  // u,v sont choisis de sorte que u × v = axe. Toutes les coutures
  // circulaires ont les mêmes sommets, y compris entre deux LOD.
  function tube(p,n,m,point,centre){
    const pts=[],f=[];for(let i=0;i<=m;i++)for(let j=0;j<n;j++)pts.push(point(i/m,j*TAU/n));
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;f.push([a,b,c],[a,c,d]);}
    // Normales séparées aux coupes, géométrie jointive.
    const bas=pts.length;for(let j=0;j<n;j++)pts.push(pts[j]);pts.push(centre(0));
    const haut=pts.length;for(let j=0;j<n;j++)pts.push(pts[m*n+j]);pts.push(centre(1));
    for(let j=0;j<n;j++){f.push([bas+n,bas+(j+1)%n,bas+j],[haut+n,haut+j,haut+(j+1)%n]);}
    mesh(p,pts,f);
    // Interpolation sur les vrais triangles, pas sur un cylindre idéal.
    return (t,a,offset=0)=>{
      t=Math.max(0,Math.min(1,t));const u=t*m,i=Math.min(m-1,Math.floor(u)),s=u-i;
      const w=((a/TAU%1+1)%1)*n,j=Math.floor(w),v=w-j;
      const A=pts[i*n+j],C=pts[(i+1)*n+(j+1)%n];
      const P=v>=s?add(A,add(mul(sub(pts[i*n+(j+1)%n],A),v),mul(sub(C,pts[i*n+(j+1)%n]),s))):add(A,add(mul(sub(pts[(i+1)*n+j],A),s),mul(sub(C,pts[(i+1)*n+j]),v)));
      return add(P,mul(unit(sub(P,centre(t))),offset));
    };
  }
  // Éclats allongés et nervures de mousse, épaisseur millimétrique.
  // Quatre anneaux losangés et deux coupes : 28 triangles, volume fermé.
  function ruban(p,s,t,a,l,w,h,phase){
    const pts=[],f=[];
    for(let i=0;i<4;i++){
      const q=i/3,b=t+l*(q-.5),k=[.12,1,.76,.10][i],ang=a+Math.sin(q*2.7+phase)*w*.36;
      pts.push(s(b,ang-w*k,.004),s(b,ang,h*k+.006),s(b,ang+w*k,.004),s(b,ang,-.006));
    }
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4;f.push([a,b,b+4],[a,b+4,a+4]);}
    f.push([0,2,1],[0,3,2],[12,13,14],[12,14,15]);
    // Les sections sont orientées par la paramétrisation de la lisse.
    // Inversion globale si le premier flanc regarde l'intérieur.
    const n=cross(sub(pts[1],pts[0]),sub(pts[5],pts[0]));
    if(dot(n,sub(pts[1],pts[3]))<0)for(const a of f)[a[1],a[2]]=[a[2],a[1]];
    mesh(p,pts,f);
  }
  function touffe(p,s,t,a,l,w,h,r){
    const pts=[s(t,a,h),s(t,a,-.012)],f=[];
    for(let i=0;i<6;i++){const u=i*TAU/6,k=.65+.35*r();pts.push(s(t+l*Math.cos(u)*k,a+w*Math.sin(u)*k,.0005));}
    for(let i=0;i<6;i++)f.push([0,2+(i+1)%6,2+i],[1,2+i,2+(i+1)%6]);
    mesh(p,pts,f);
  }
  function couronne(p,x,y,z,r,n){
    const pts=[],f=[];for(const [rad,h] of [[r-.003,y],[r+.003,y],[r+.003,y+.0017],[r-.003,y+.0017]])for(let j=0;j<n;j++){const a=j*TAU/n,rr=rad*(1+.07*Math.sin(3*a)+.035*Math.cos(5*a));pts.push([x+rr*Math.cos(a),h,z-rr*Math.sin(a)]);}
    for(let k=0;k<4;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n,c=((k+1)%4)*n+(j+1)%n,d=((k+1)%4)*n+j;f.push([a,b,c],[a,c,d]);}
    // Volume annulaire : la face extérieure est le second anneau.
    mesh(p,pts,f);
  }
  B.poste[nom]={placement:{recul:[.65,2.4],pas:4,souplesse:0,rayon:2.08,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,g=seed(o.graine),r=alea(g);
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const verts={printemps:[[.065,.104,.026],[.107,.145,.041]],ete:[[.044,.072,.020],[.077,.106,.030]],automne:[[.052,.075,.020],[.088,.107,.031]],hiver:[[.034,.052,.017],[.060,.073,.023]]}[saison];
    const pieces=[],p=(n,mat,c)=>{const a={nom:'poste-'+nom+'-'+n,mat,couleur:c,tri:[],groupe:nom};pieces.push(a);return a;};
    const gris=p('rondins-gris',26,[.178,.153,.118]),brun=p('rondins-bruns',26,[.143,.112,.083]),
      poteaux=p('poteaux',26,[.154,.128,.097]),pegs=p('chevilles',26,[.095,.064,.039]),
      moss=p('mousse-sombre',27,verts[0]),moss2=p('mousse-claire',27,verts[1]);
    const fiss=loin?null:p('fentes',26,[.079,.059,.041]),fib=loin?null:p('fibres',26,[.242,.208,.159]),
      aub=loin?null:p('aubier',26,[.244,.190,.126]),cernes=loin?null:p('cernes',26,[.139,.101,.063]),lichen=loin?null:p('lichen',27,[.138,.149,.095]);
    const surfaces=[];
    for(let i=0;i<2;i++){
      const y=[.46,.88][i],z=-.105,phase=r()*TAU,phase2=r()*TAU;
      const centre=t=>{const e=Math.sin(Math.PI*t);return [4*t-2,y+.023*e*Math.sin(5*t+phase),z+.017*e*Math.sin(8*t+phase2)];};
      const point=(t,a)=>{const e=Math.sin(Math.PI*t),rad=.092*(1+.13*e*Math.sin(3*a+phase+4*t)+.08*e*Math.sin(11*t+phase2)+.075*e*Math.cos(5*a+phase2)+.027*e*Math.sin(19*t+7*a));return add(centre(t),[0,rad*Math.cos(a),rad*Math.sin(a)]);};
      // Extrémités indépendantes de la graine, exactes à t=0 et t=1.
      const end=(t,a)=>t===0||t===1?[4*t-2,y+.092*Math.cos(a),z+.092*Math.sin(a)]:point(t,a);
      const c=t=>t===0||t===1?[4*t-2,y,z]:centre(t);
      surfaces.push(tube(i?gris:brun,10,loin?2:12,end,c));
    }
    for(const x of [-1.72,.28]){
      const h=1.13+.055*r(),ph=r()*TAU,ph2=r()*TAU,z=.063;
      const centre=t=>[x+.026*t*Math.sin(ph),h*t,z+.024*t*Math.cos(ph)];
      const point=(t,a)=>{const rad=(.119-.023*t)*(1+.11*Math.sin(3*a+ph)+.052*Math.sin(6*a+ph2+4*t)+.02*Math.sin(21*t+5*a));return add(centre(t),[rad*Math.cos(a),0,-rad*Math.sin(a)]);};
      surfaces.push(tube(poteaux,loin?8:10,loin?2:8,point,centre));
      if(!loin){const C=centre(1),cc=t=>[C[0],h-.001+t*.003,C[2]];
        tube(aub,10,1,(t,a)=>add(cc(t),[.083*Math.cos(a),0,-.083*Math.sin(a)]),cc);
        couronne(cernes,C[0],h+.002,C[2],.055,10);
      }
      for(const y of [.46,.88]){
        const cc=t=>[x,y,-.178-.034*t];
        tube(pegs,loin?3:6,1,(t,a)=>add(cc(t),[.022*Math.cos(a),-.022*Math.sin(a),0]),cc);
      }
    }
    surfaces.forEach((s,i)=>{
      const rail=i<2;
      if(!loin){
        for(let j=0;j<(rail?13:7);j++){
          const l=rail?.06+.09*r():.12+.20*r(),t=l*.5+.025+(1-l-.05)*r(),a=j%3===0?r()*TAU:rail?3.7+1.9*r():.55+2.05*r();
          ruban(j%3===0?fib:fiss,s,t,a,l,.055+.075*r(),.003+.003*r(),r()*TAU);
        }
        // Fentes plus larges autour des départs de branche, sillons en fuseau.
        for(let j=0;j<2;j++){
          const t=.19+.57*r(),a=rail?Math.PI*1.5+(r()-.5)*1.5:r()*TAU;
          ruban(fiss,s,t,a,rail?.038:.09,.105,.004,r()*TAU);
          ruban(fib,s,t+.022,a+.11,rail?.045:.08,.038,.002,r()*TAU);
        }
      }
      const count=loin?(rail?1:2):(rail?9:6);
      let t0=0,a0=0;
      for(let j=0;j<count;j++){
        if(j%3===0){t0=rail?.12+.76*r():.08+.13*r();a0=rail?-.35-.95*r():.7+1.7*r();}
        const t=t0+(j%3-1)*(rail?.025:.034),a=a0+(r()-.5)*.75;
        const l=rail?.027+.022*r():.024+.015*r();
        touffe(j%2?moss2:moss,s,t,a,l,.25+.21*r(),.008+.006*r(),r);
      }
      // Lichen sec plus clair, une colonie irrégulière par rondin.
      if(!loin)touffe(lichen,s,rail?.23+.54*r():.30+.60*r(),rail?4.1+.8*r():1.0+1.1*r(),rail?.038:.065,.19+.12*r(),.0035,r);
    });
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
