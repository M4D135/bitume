(function(B){'use strict';B.poste=B.poste||{};
  // Ensemble embarqué, à l'échelle 1:1, axes x avant, y haut, z droite.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  const palette={
    cuve:[16,[.48,.014,.010]], brides:[1.125,[.44,.45,.46]], patins:[7.25,[.022,.023,.024]],
    robinet:[1.125,[.46,.29,.095]], manometre:[7.375,[.018,.021,.023]], cadran:[18.125,[.72,.70,.60]],
    'coupe-batterie':[17,[.61,.024,.014]], platine:[7,[.047,.052,.056]],
    'fusibles-ambre':[7.375,[.73,.34,.025]], 'fusibles-bleus':[7.375,[.023,.17,.48]],
    'fusibles-rouges':[7.375,[.52,.033,.025]], contacts:[1.25,[.56,.57,.55]],
    gaines:[7.25,[.018,.021,.024]], colliers:[7.375,[.105,.11,.115]]
  };
  function face(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  function box(p,c,s){const q=[];for(let i=0;i<8;i++)q.push(c.map((v,j)=>v+((i>>j)&1?1:-1)*s[j]/2));
    for(const [a,b,d,e] of [[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]]){
      const n=unit(cross(sub(q[b],q[a]),sub(q[d],q[a])));quad(p,q[a],q[b],q[d],q[e],n,n,n,n);}}
  // Chanfrein périphérique moulé : arêtes du plan et pente de la lèvre distinctes.
  function chanfrein(p,c,s,b){const rings=[];for(const [y,k] of [[-s[1]/2,0],[s[1]/2-b,0],[s[1]/2,b]]){
    const x=s[0]/2-k,z=s[2]/2-k,t=b*.7;
    rings.push([[x-t,z],[x,z-t],[x,-z+t],[x-t,-z],[-x+t,-z],[-x,-z+t],[-x,z-t],[-x+t,z]].map(q=>add(c,[q[0],y,q[1]])));}
    for(let k=0;k<2;k++)for(let j=0;j<8;j++){const i=(j+1)%8,a=rings[k][j],b=rings[k][i],d=rings[k+1][i],e=rings[k+1][j],n=unit(cross(sub(b,a),sub(d,a)));quad(p,a,b,d,e,n,n,n,n);}
    for(const k of [0,2]){const cen=add(c,[0,k?s[1]/2:-s[1]/2,0]),n=[0,k?1:-1,0];for(let j=0;j<8;j++){const i=(j+1)%8;face(p,cen,rings[k][k?j:i],rings[k][k?i:j],n,n,n);}}
  }
  function frame(w){const u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  // Profil de révolution : rayon positif, axe croissant. Les bouchons ont un
  // pli net; l'ogive et les chanfreins partagent des normales analytiques.
  function lathe(p,o,w,pr,n,loop=false,phase=0){w=unit(w);const [u,v]=frame(w),rings=[],norms=[];
    for(let k=0;k<pr.length;k++){
      const [x,r]=pr[k],a=pr[k?k-1:loop?pr.length-1:0],b=pr[k+1<pr.length?k+1:loop?0:k];
      const d=[];for(const [l,h] of [[a,pr[k]],[pr[k],b]]){const dx=h[0]-l[0],dr=h[1]-l[1],m=Math.hypot(dx,dr);if(m)d.push([dx/m,-dr/m]);}
      let nr=d.reduce((s,t)=>s+t[0],0),nw=d.reduce((s,t)=>s+t[1],0);const m=Math.hypot(nr,nw);nr/=m;nw/=m;
      const ring=[],ns=[];for(let j=0;j<n;j++){const t=phase+j*TAU/n,rad=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ring.push(add(add(o,mul(w,x)),mul(rad,r)));ns.push(unit(add(mul(rad,nr),mul(w,nw))));}rings.push(ring);norms.push(ns);
    }
    for(let k=0;k<pr.length-(loop?0:1);k++){const h=(k+1)%pr.length;for(let j=0;j<n;j++){const i=(j+1)%n;quad(p,rings[k][j],rings[k][i],rings[h][i],rings[h][j],norms[k][j],norms[k][i],norms[h][i],norms[h][j]);}}
    if(!loop)for(const k of [0,pr.length-1]){const cen=add(o,mul(w,pr[k][0])),no=mul(w,k?1:-1);for(let j=0;j<n;j++){const i=(j+1)%n;face(p,cen,rings[k][k?j:i],rings[k][k?i:j],no,no,no);}}
  }
  function cyl(p,a,b,r,n){lathe(p,a,unit(sub(b,a)),[[0,r],[Math.hypot(...sub(b,a)),r]],n);}
  // Faisceau balayé sur une courbe : repère sans torsion brutale, extrémités
  // fermées, rayon modulé pour la gaine annelée au premier niveau.
  function tube(p,pts,radii,n){const rings=[],norms=[],ws=[];
    for(let k=0;k<pts.length;k++){const w=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));ws.push(w);const [u,v]=frame(w),ring=[],ns=[];
      for(let j=0;j<n;j++){const t=j*TAU/n,rad=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));ring.push(add(pts[k],mul(rad,radii[k])));ns.push(rad);}rings.push(ring);norms.push(ns);}
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<n;j++){const i=(j+1)%n;quad(p,rings[k][j],rings[k][i],rings[k+1][i],rings[k+1][j],norms[k][j],norms[k][i],norms[k+1][i],norms[k+1][j]);}
    for(const k of [0,pts.length-1]){const no=mul(ws[k],k?1:-1);for(let j=0;j<n;j++){const i=(j+1)%n;face(p,pts[k],rings[k][k?j:i],rings[k][k?i:j],no,no,no);}}
  }
  function courbe(p,ctrl,r,n,steps,annelage){const pts=[],rr=[];for(let i=0;i<=steps;i++){const t=i/steps,u=1-t;pts.push(add(add(mul(ctrl[0],u*u*u),mul(ctrl[1],3*u*u*t)),add(mul(ctrl[2],3*u*t*t),mul(ctrl[3],t*t*t))));rr.push(r*(annelage&&i%2===0?1.30:1));}tube(p,pts,rr,n);}
  const X=[1,0,0],Y=[0,1,0];
  B.poste['extincteur']={placement:{recul:[0,0],pas:.76,souplesse:0,rayon:.40,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],parNom=Object.create(null);
    const piece=nom=>{if(!parNom[nom]){const [mat,couleur]=palette[nom];parNom[nom]={nom:'poste-extincteur-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'extincteur'};pieces.push(parNom[nom]);}return parNom[nom];};
    const n=loin?8:32,axe=[0,.105,-.095];
    // Cuve horizontale, fonds emboutis et col rétreint, deux sangles inox.
    lathe(piece('cuve'),axe,X,loin?[[-.255,.035],[-.215,.085],[.105,.085],[.16,.024]]:
      [[-.255,.019],[-.251,.039],[-.239,.061],[-.219,.079],[-.197,.085],[.085,.085],[.111,.079],[.137,.060],[.153,.038],[.160,.024]],n);
    for(const x of [-.155,.045]){
      box(piece('patins'),[x,.009,-.095],[.045,.018,.155]);
      if(loin)lathe(piece('brides'),axe,X,[[x-.013,.088],[x+.013,.088]],8);
      else{
        lathe(piece('brides'),axe,X,[[x-.014,.084],[x-.014,.087],[x-.011,.089],[x+.011,.089],[x+.014,.087],[x+.014,.084]],24,true);
        box(piece('brides'),[x,.028,-.005],[.032,.018,.028]);
        box(piece('brides'),[x,.028,-.185],[.032,.018,.028]);
        for(const z of [-.006,-.184])cyl(piece('contacts'),[x,.036,z],[x,.043,z],.005,6);
        box(piece('colliers'),[x,.197,-.095],[.034,.010,.030]);
        cyl(piece('contacts'),[x-.021,.201,-.095],[x+.021,.201,-.095],.0035,8);
      }
    }
    // Bloc distributeur, raccord hexagonal, manomètre et levier de sécurité.
    if(loin){cyl(piece('robinet'),[.155,.105,-.095],[.243,.105,-.095],.025,6);cyl(piece('robinet'),[.203,.105,-.095],[.203,.146,-.095],.012,5);}
    else{
      lathe(piece('robinet'),axe,X,[[.158,.021],[.164,.030],[.185,.030],[.190,.021],[.221,.019],[.228,.015]],12);
      cyl(piece('contacts'),[.177,.105,-.095],[.195,.105,-.095],.032,6);
      cyl(piece('robinet'),[.203,.105,-.095],[.203,.146,-.095],.012,10);
      cyl(piece('robinet'),[.222,.105,-.095],[.251,.105,-.095],.011,10);
    }
    const g=[.203,.145,-.095];
    lathe(piece('manometre'),g,Y,loin?[[0,.025],[.015,.025]]:[[0,.023],[.004,.028],[.014,.028],[.017,.025]],loin?6:20);
    cyl(piece('cadran'),add(g,[0,.016,0]),add(g,[0,.019,0]),.022,loin?6:20);
    if(!loin){
      lathe(piece('brides'),g,Y,[[.014,.0225],[.014,.027],[.0185,.027],[.0185,.0225]],16,true);
      const a=.5+2.6*r(),tip=[g[0]+.017*Math.cos(a),g[1]+.020,g[2]+.017*Math.sin(a)];
      cyl(piece('manometre'),[g[0],g[1]+.020,g[2]],tip,.0011,6);
      for(let i=0;i<9;i++){const t=-2.3+i*.55,c=[g[0]+.019*Math.cos(t),g[1]+.020,g[2]+.019*Math.sin(t)];box(piece('manometre'),c,[.0022,.0012,.0022]);}
      box(piece('coupe-batterie'),[.192,.135,-.128],[.064,.008,.016]);
      box(piece('coupe-batterie'),[.184,.149,-.128],[.049,.008,.016]);
      cyl(piece('contacts'),[.216,.143,-.138],[.216,.143,-.118],.0035,8);
    }
    // Support électrique indépendant, coupe-batterie à palette et fusibles.
    box(piece('platine'),[.006,.009,.120],[.40,.018,.138]);
    if(loin)box(piece('manometre'),[.150,.039,.103],[.085,.042,.080]);
    else chanfrein(piece('manometre'),[.150,.039,.103],[.085,.042,.080],.004);
    if(!loin){
      lathe(piece('brides'),[.150,.056,.103],Y,[[0,.032],[.007,.032],[.011,.029]],16);
      cyl(piece('manometre'),[.150,.065,.103],[.150,.085,.103],.014,12);
      for(const x of [.120,.180])cyl(piece('contacts'),[x,.036,.135],[x,.052,.135],.007,6);
    }
    if(loin)box(piece('coupe-batterie'),[.150,.071,.103],[.074,.020,.023]);
    else chanfrein(piece('coupe-batterie'),[.150,.089,.103],[.074,.020,.023],.004);
    if(loin)box(piece('platine'),[-.055,.028,.120],[.216,.020,.105]);
    else chanfrein(piece('platine'),[-.055,.028,.120],[.216,.020,.105],.003);
    const couleurs=['fusibles-ambre','fusibles-bleus','fusibles-rouges'];
    for(let i=0;i<(loin?3:6);i++){
      const x=-.135+i*(loin?.068:.027),z=.120+(loin?0:(i%2? .007:-.007));
      if(loin)box(piece(couleurs[i%3]),[x,.049,z],[.040,.024,.045]);
      else chanfrein(piece(couleurs[i%3]),[x,.049,z],[.022,.024,.045],.002);
      if(!loin)for(const dz of [-.015,.015])box(piece('contacts'),[x,.062,z+dz],[.010,.003,.008]);
    }
    // Faisceaux principaux à droite, sortie de commande et ligne extincteur.
    const delta=(r()-.5)*.014;
    const c1=[[.035,.037,.164],[.105,.052,.235+delta],[.218,.038,.230],[.285,.019,.170]];
    const c2=[[-.155,.035,.149],[-.245,.046,.202],[-.290,.032,.105],[-.285,.018,.050+delta]];
    const c3=[[.245,.105,-.095],[.335,.105,-.092],[.344,.042,.024],[.269,.023,.065]];
    courbe(piece('gaines'),c1,.008,loin?4:8,loin?3:22,!loin);
    courbe(piece('gaines'),c2,.007,loin?4:8,loin?3:16,!loin);
    courbe(piece('gaines'),c3,.006,loin?4:8,loin?3:16,!loin);
    if(!loin){
      for(const [c,rad] of [[c1,.0105],[c2,.0093],[c3,.008]]){
        const d=unit(sub(c[3],c[2]));cyl(piece('colliers'),add(c[3],mul(d,-.008)),add(c[3],mul(d,.005)),rad,6);
      }
      for(const [x,y,z] of [[.118,.047,.205],[-.233,.039,.159],[.314,.066,-.016]])box(piece('colliers'),[x,y,z],[.009,.020,.021]);
      for(const x of [-.17,.085])for(const z of [.064,.176])cyl(piece('contacts'),[x,.017,z],[x,.023,z],.0045,6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
