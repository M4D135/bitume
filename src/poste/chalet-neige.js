(function(B){'use strict';B.poste=B.poste||{};
  // Refuge alpin de 8 m hors tout, axe x sous le faîtage, y vertical.
  const palette={mortier:[23,[.095,.088,.078]],pierre0:[23,[.23,.218,.193]],pierre1:[23,[.165,.157,.143]],pierre2:[23,[.30,.277,.23]],bois:[26,[.125,.065,.028]],poutres:[26,[.057,.031,.016]],volets:[17,[.076,.125,.095]],vitres:[17,[.029,.045,.054]],toit:[26,[.075,.055,.041]],neige:[18.125,[.79,.85,.89]],glace:[17,[.53,.68,.77]],metal:[7,[.092,.095,.089]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 131;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales interpolées seulement dans les surfaces continues; plis francs sur les menuiseries.
  function mesh(p,pts,faces,smooth=false){
    const ns=pts.map(()=>[0,0,0]);const ff=faces.map(f=>{let [i,j,k]=f;let n=unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));if(f[3]&&dot(n,f[3])<0){[j,k]=[k,j];n=mul(n,-1);}if(smooth)for(const a of [i,j,k])ns[a]=add(ns[a],n);return [i,j,k,n];});
    for(const [i,j,k,n] of ff){const normal=a=>{if(!smooth||Math.hypot(...ns[a])<1e-10)return n;const v=unit(ns[a]);return dot(v,n)>.015?v:n;};p.tri.push([pts[i],pts[j],pts[k],normal(i),normal(j),normal(k)]);}
  }
  function convex(p,pts,faces,smooth=false){const c=mul(pts.reduce(add,[0,0,0]),1/pts.length);mesh(p,pts,faces.map(f=>[...f,sub(pts[f[0]],c)]),smooth);}
  function box(p,c,s){const pts=[];for(const z of [-1,1])for(const y of [-1,1])for(const x of [-1,1])pts.push(add(c,[x*s[0]/2,y*s[1]/2,z*s[2]/2]));convex(p,pts,[[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]]);}
  function prism(p,pts,n,smooth=false){const f=[];for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i+1,n+i]);for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}convex(p,pts,f,smooth);}
  // Coordonnées locales de façade : u horizontal, y haut, v saillie extérieure.
  function facade(side,u,y,v){return side===0?[3.65+v,y,u]:side===1?[-3.65-v,y,u]:side===2?[u,y,2.38+v]:[u,y,-2.38-v];}
  function bloc(p,side,u,y,v,w,h,d){const a=facade(side,u,y,v);box(p,a,side<2?[d,h,w]:[w,h,d]);}
  function pierre(p,side,u,y,w,h,r){const b=Math.min(w,h)*(.085+.12*r()),d=.07+.045*r(),pts=[];const a=w/2,k=h/2;
    const c=()=>b*(.65+.7*r());const ring=[[-a+c(),-k],[a-c(),-k],[a,-k+c()],[a,k-c()],[a-c(),k],[-a+c(),k],[-a,k-c()],[-a,-k+c()]].map(([x,y])=>[x*(.96+.04*r()),y*(.95+.05*r())]);
    for(let i=0;i<2;i++)for(const [x,z] of ring)pts.push(facade(side,u+x*(i?.90:1),y+z*(i?.84:1),i?d:-.035));const debut=p.tri.length;prism(p,pts,8,true);for(let i=debut;i<debut+12;i++){const t=p.tri[i],n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let j=3;j<6;j++)t[j]=unit(add(mul(n,.77),mul(t[j],.23)));}
  }
  // Couverture fermée à deux versants. La neige est une vraie épaisseur, pas un plan blanc.
  function couverture(p,xs,zs,bas,haut,smooth){const pts=[],nx=xs.length,nz=zs.length,N=nx*nz;for(let l=0;l<2;l++)for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)pts.push([xs[i],(l?haut:bas)(i,j),zs[j]]);const f=[];
    const quad=(a,b,c,d,dir)=>f.push([a,b,c,dir],[a,c,d,dir]);
    for(let l=0;l<2;l++)for(let i=0;i<nx-1;i++)for(let j=0;j<nz-1;j++){let a=l*N+i*nz+j;quad(a,a+1,a+nz+1,a+nz,[0,l?1:-1,0]);}
    for(let i=0;i<nx-1;i++)for(const j of [0,nz-1]){let a=i*nz+j;quad(a,a+nz,a+nz+N,a+N,[0,0,j?1:-1]);}
    for(const i of [0,nx-1])for(let j=0;j<nz-1;j++){let a=i*nz+j;quad(a,a+1,a+1+N,a+N,[i?1:-1,0,0]);}mesh(p,pts,f,smooth);
  }
  function glac(p,x,y,z,len,r,seg){const pts=[],f=[];for(let i=0;i<2;i++)for(let j=0;j<seg;j++){const a=j*Math.PI*2/seg;pts.push([x+r*(i?.36:1)*Math.cos(a),y-len*(i?.57:0),z+r*(i?.36:1)*Math.sin(a)]);}pts.push([x+r*.14,y-len,z-r*.10],[x,y,z]);for(let j=0;j<seg;j++){const k=(j+1)%seg;f.push([2*seg+1,k,j],[j,k,k+seg],[j,k+seg,j+seg],[j+seg,k+seg,2*seg]);}mesh(p,pts,f,true);}
  B.poste['chalet-neige']={placement:{recul:[7,24],pas:35,souplesse:0,rayon:5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const ep={printemps:.14,ete:.10,automne:.22,hiver:.34}[saison];const pieces=[],by=Object.create(null);
    function p(n){if(!by[n]){const [mat,couleur]=palette[n];pieces.push(by[n]={nom:'poste-chalet-neige-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'chalet-neige'});}return by[n];}
    box(p('mortier'),[0,1.31,0],[7.24,2.62,4.72]);
    // Cinq assises irrégulières de moellons, joints creux et teintes minérales.
    for(let s=0;s<4;s++){const span=s<2?2.36:3.60;if(loin){bloc(p('pierre0'),s,0,1.31,.015,2*span,2.62,.08);continue;}
      for(let row=0;row<5;row++){const n=(s<2?6:8)+(row%2),step=2*span/n;let start=-span;
        for(let i=0;i<n;i++){const end=i===n-1?span:-span+step*(i+1)+step*.29*(r()-.5);const h=.50-.035*r();pierre(p('pierre'+Math.floor(r()*3)),s,(start+end)/2,.264+row*.523+.022*(r()-.5),end-start-.028,h,r);start=end;}}}
    // Pignons lambrissés, toiture débordante, poutre de rive et jambages.
    for(const side of [0,1]){const n=loin?1:18;for(let i=0;i<n;i++){const a=-2.38+4.76*i/n,b=-2.38+4.76*(i+1)/n,ha=2.68+1.50*(1-Math.abs(a)/2.85),hb=2.68+1.50*(1-Math.abs(b)/2.85);const pts=[];
      if(loin){for(const v of [-.04,.04])pts.push(facade(side,-2.38,2.61,v),facade(side,2.38,2.61,v),facade(side,2.38,hb,v),facade(side,0,4.18,v),facade(side,-2.38,ha,v));prism(p('bois'),pts,5);}
      else{for(const v of [-.04,.05])pts.push(facade(side,a+.008,2.61,v),facade(side,b-.008,2.61,v),facade(side,b-.008,hb,v),facade(side,a+.008,ha,v));prism(p('bois'),pts,4);}}
      bloc(p('poutres'),side,0,2.62,.085,4.80,.16,.13);bloc(p('poutres'),side,0,3.35,.105,.15,1.40,.12);if(!loin)for(const sg of [-1,1]){const a=[sg*1.52,2.72],b=[sg*.11,3.97],d=sub(b,a),l=Math.hypot(...d),q=[-d[1]*.047/l,d[0]*.047/l],pts=[];for(const v of [.07,.16])for(const t of [add(a,q),sub(a,q),sub(b,q),add(b,q)])pts.push(facade(side,t[0],t[1],v));prism(p('poutres'),pts,4);}}
    for(const s of [2,3]){bloc(p('poutres'),s,0,2.62,.11,7.42,.19,.18);if(!loin)for(let i=0;i<10;i++)bloc(p('poutres'),s,-3.35+i*.744,2.69,.27,.11,.14,.53);}
    const roof=z=>2.79+1.57*(1-Math.abs(z)/2.85);
    couverture(p('toit'),[-3.98,3.98],[-2.85,0,2.85],(i,j)=>roof([-2.85,0,2.85][j])-.16,(i,j)=>roof([-2.85,0,2.85][j]),false);
    const nx=loin?3:13,zs=loin?[-2.87,-1.44,0,1.44,2.87]:[-2.87,-2.68,-2.10,-1.44,-.73,0,.73,1.44,2.10,2.68,2.87];
    const xs=Array.from({length:nx},(_,i)=>-4+8*i/(nx-1));const noise=xs.map((x,i)=>zs.map((z,j)=>{const bord=Math.abs(z)>2.6;return ep*(.72+.35*r()+.12*Math.cos(x*1.6+z*2))+(bord?.075*r():.027*r());}));
    couverture(p('neige'),xs,zs,(i,j)=>roof(zs[j])-.025,(i,j)=>roof(zs[j])+noise[i][j],true);
    // Fenêtres en retrait simulé, volets à planches, appuis et croisillons.
    function fen(s,u,y,w=.67,h=.79){bloc(p('poutres'),s,u,y,.125,w+.13,h+.13,.09);bloc(p('vitres'),s,u,y,.18,w,h,.04);bloc(p('bois'),s,u,y,.208,.05,h,.035);bloc(p('bois'),s,u,y,.209,w,.052,.035);
      for(const sign of [-1,1]){const c=u+sign*(w/2+.24);bloc(p('volets'),s,c,y,.155,.38,h+.09,.08);if(!loin){for(let i=0;i<3;i++)bloc(p('bois'),s,c-.12+i*.12,y,.202,.013,h,.018);for(const off of [-.22,.22])bloc(p('poutres'),s,c,y+off,.219,.37,.056,.025);}}
      bloc(p('pierre2'),s,u,y-h/2-.09,.21,w+.24,.105,.27);if(!loin)bloc(p('neige'),s,u,y-h/2-.025,.255,w+.18,.035+ep*.09,.16);}
    fen(0,-1.39,1.58);fen(0,1.39,1.58);fen(1,0,1.54,.80,.83);for(const s of [2,3])for(const u of [-2.05,1.95])fen(s,u,1.55,.76,.82);
    // Porte centrale en mélèze, ferrures, marche à la cote du sol.
    bloc(p('poutres'),0,0,1.04,.14,1.04,2.08,.12);bloc(p('bois'),0,0,1.05,.213,.86,1.91,.055);
    if(!loin){for(let i=0;i<7;i++)bloc(p('poutres'),0,-.36+i*.12,1.05,.247,.012,1.88,.015);for(const y of [.44,1.56])bloc(p('metal'),0,-.30,y,.269,.23,.05,.024);bloc(p('metal'),0,.29,1.08,.27,.12,.045,.04);}
    bloc(p('pierre1'),0,0,.10,.245,1.32,.20,.21);
    // Cheminée massive, mitre sombre et bourrelet de neige.
    box(p('pierre1'),[-1.95,4.20,-.94],[.56,1.25,.51]);box(p('pierre2'),[-1.95,4.83,-.94],[.69,.14,.64]);box(p('metal'),[-1.95,4.94,-.94],[.60,.08,.56]);
    if(!loin){for(let i=0;i<3;i++)box(p('mortier'),[-1.95,4.29+i*.15,-.674],[.54,.015,.022]);}
    box(p('neige'),[-1.95,4.89,-1.21],[.70,.065,.13]);
    // Stalactites en groupes irréguliers sous les rives, ancrées dans la neige.
    const count=loin?3:14;for(const sign of [-1,1])for(let i=0;i<count;i++){const x=-3.78+7.56*(i+.07+.86*r())/count;const len=(.16+.39*r()*r())*(saison==='ete'?.43:saison==='hiver'?1.25:1);glac(p('glace'),x,2.81+ep*.19,sign*(2.875+.025*r()),len,.022+.022*r(),loin?3:6);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
