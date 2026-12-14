(function(B){'use strict';B.poste=B.poste||{};
  // x longitudinal, z positif vers l'accotement. Couleurs linéaires.
  const NOM='bord-effrite-a', TAU=2*Math.PI;
  const palette={enrobe:[7,[.075,.062,.055]],terre:[7,[.072,.048,.032]],
    cassure:[7,[.055,.047,.041]],eclat:[7,[.095,.079,.065]],
    gravier0:[23,[.126,.111,.092]],gravier1:[23,[.086,.081,.072]],
    motte:[7,[.098,.070,.045]]};
  const saisons={printemps:[[.049,.081,.021],[.079,.110,.030],[.107,.104,.037]],
    ete:[[.048,.065,.016],[.082,.081,.024],[.145,.112,.040]],
    automne:[[.041,.055,.013],[.069,.065,.021],[.124,.090,.034]],
    hiver:[[.034,.039,.013],[.073,.060,.024],[.112,.083,.035]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>a+(b-a)*t;
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, séparées aux plis francs. Les caps restent plats.
  function mesh(piece,p,f,crease){
    const adj=p.map(()=>[]), normals=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,i)=>t.forEach((v,j)=>{const a=sub(p[t[(j+1)%3]],p[v]),b=sub(p[t[(j+2)%3]],p[v]);
      adj[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);}));
    f.forEach((t,i)=>{const n=normals[i], ns=t.map(v=>{
      let sum=[0,0,0];for(const [k,w] of adj[v])if(dot(n,normals[k])>crease)sum=add(sum,mul(normals[k],w));
      return dot(n,sum)>1e-12?unit(sum):n.slice();});
      piece.tri.push([p[t[0]],p[t[1]],p[t[2]],...ns]);});
  }
  // Section fermée orientée dans le plan yz ; le cap ne partage pas sa normale.
  function ruban(piece,sections,centre){
    const m=sections[0].length,p=sections.flat(),f=[];
    for(let i=0;i<sections.length-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;
      f.push([a,b,c],[a,c,d]);}
    for(const fin of [false,true]){const off=fin?(sections.length-1)*m:0,ix=p.length;
      p.push([sections[fin?sections.length-1:0][0][0],...centre]);
      for(let j=0;j<m;j++){const a=off+j,b=off+(j+1)%m;f.push(fin?[ix,a,b]:[ix,b,a]);}}
    mesh(piece,p,f,.64);
  }
  // Hauteur exacte du triangle supérieur du sol sous un granulat ou un brin.
  function hauteur(piece,x,z){let h=0;for(const t of piece.tri){
    const [a,b,c]=t,d=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
    if(d>=-1e-12)continue;const u=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/d;
    const v=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/d;
    if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)h=Math.max(h,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));}return h;}
  // Éclats anguleux : quatre ou cinq sommets irréguliers, sommet excentré et pied enterré.
  function caillou(piece,r,x,y,z,rx,rz,h,n){
    const a=TAU*r(),p=[[x,Math.max(0,y-h*.42),z],[x+rx*.60*(r()-.5),y+h,z+rz*.54*(r()-.5)]],f=[];
    for(let j=0;j<n;j++){const t=a+j*TAU/n+.25*(r()-.5),s=.72+.28*r();p.push([x+rx*Math.cos(t)*s,y+h*(.12+.27*r()),z+rz*Math.sin(t)*s]);}
    for(let j=0;j<n;j++){const u=2+j,v=2+(j+1)%n;f.push([0,u,v],[1,v,u]);}
    mesh(piece,p,f,.72);
  }
  // Brin en volume, section triangulaire : pli longitudinal et pointe courbée.
  function brin(piece,r,x,y,z,h,loin,vent){
    const a=TAU*r(),dx=Math.cos(a),dz=Math.sin(a),w=.0027+.0031*r();
    const penche=h*(.25+.58*r()),lx=dx*penche+vent*h*.20,lz=dz*penche;
    const section=(t,ww)=>{const cx=x+lx*t*t,cz=z+lz*t*t,cy=y+h*t;
      return [[cx-dz*ww,cy,cz+dx*ww],[cx+dz*ww,cy,cz-dx*ww],[cx+dx*ww*.35,cy,cz+dz*ww*.35]];};
    const p=section(0,w),f=[[0,1,2]];
    if(loin){p.push([x+lx,y+h,z+lz]);for(let j=0;j<3;j++)f.push([j,3,(j+1)%3]);}
    else{p.push(...section(.53,w*.67),[x+lx,y+h,z+lz]);for(let j=0;j<3;j++){const k=(j+1)%3;f.push([j,j+3,k+3],[j,k+3,k],[j+3,6,k+3]);}}
    mesh(piece,p,f,.25);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.1,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne',vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],index=Object.create(null);
    function piece(k){if(!index[k]){const [mat,couleur]=palette[k]||[27,saisons[saison][Number(k.slice(-1))]];
      index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];}
    const r=rng(g^0x682f3a29),phase=TAU*r(),n=loin?6:36,route=[],sol=[],profil=[];
    for(let i=0;i<=n;i++){
      const fixe=i<=1||i>=n-1;
      const x=i===0?-2:i===n?2:i===1?-1.90:i===n-1?1.90:mix(-1.90,1.90,(i-1)/(n-2))+(r()-.5)*(loin?.11:.055);
      const e=fixe?0:.028*Math.sin(x*5.7+phase)+.018*Math.sin(x*16.1-phase)+.048*(2*r()-1);
      const a=fixe?0:(r()-.5)*.005,b=fixe?0:(r()-.5)*.016,c=fixe?0:(r()-.5)*.010;
      profil.push([x,e]);
      route.push([[x,0,-.34],[x,.045,-.34],[x,.045+a,-.18],[x,.044+b*.6,e-.025-(fixe?0:c*.9)],
        [x,.039+b,e],[x,.014+c,e+.008+(fixe?0:b*.6)],[x,.004,e-.012],[x,0,e-.025]]);
      sol.push([[x,0,-.14],[x,.007,-.14],[x,.015+c*.9,e+.055],
        [x,.014+b*.65,e+.21],[x,.008+c*.9,.45],[x,.003,.62],[x,0,.62]]);
    }
    const enrobe=piece('enrobe'),terre=piece('terre');ruban(enrobe,route,[.019,-.16]);ruban(terre,loin?sol:sol.filter((_,i)=>i===0||i===1||i===n-1||i===n||i%2===0&&i!==2&&i!==n-2),[.005,.27]);
    function bord(x){for(let i=1;i<profil.length;i++)if(x<=profil[i][0])return mix(profil[i-1][1],profil[i][1],(x-profil[i-1][0])/(profil[i][0]-profil[i-1][0]));return 0;}
    // Débris détachés concentrés dans les échancrures, puis granulat de transition.
    const rd=rng(g^0x99a510de),nb=loin?10:110;
    for(let i=0;i<nb;i++){
      const type=loin?[0,0,0,0,1,1,1,2,2,2][i]:i<38?0:i<75?1:2;
      const x=-1.85+3.70*rd(),e=bord(x);let z,rx,rz,h,k;
      if(type===0){z=e+.022+.14*Math.pow(rd(),1.7);rx=.010+.033*Math.pow(rd(),2);rz=rx*(.47+.40*rd());h=.004+.015*rd();k=i%3?'cassure':'eclat';}
      else if(type===1){z=Math.max(-.315,e-.020-.26*Math.pow(rd(),2));rx=.004+.008*rd();rz=rx*(.60+.35*rd());h=.0015+.0035*rd();k='gravier'+i%2;}
      else{z=e+.055+.38*Math.pow(rd(),1.6);rx=.007+.017*rd();rz=rx*(.55+.45*rd());h=.003+.007*rd();k=i%3?'gravier'+i%2:'motte';if(k==='motte'){rx*=1.22;rz*=1.22;h*=.7;}}
      if(loin){rx*=1.35;rz*=1.35;}
      const y=Math.max(hauteur(terre,x,z),hauteur(enrobe,x,z));caillou(piece(k),rd,x,y,z,rx,rz,h,!loin&&i<10?5:4);
    }
    // Herbe basse en bouquets discontinus et langues éparses au pied de la chaussée.
    const rg=rng(g^0xb8a7f119),nbTouffes=loin?7:25;
    for(let i=0;i<nbTouffes;i++){
      const x=-1.81+3.62*(i+.08+.84*rg())/nbTouffes,e=bord(x);
      const z=e+.075+.39*Math.pow(rg(),.8),nbBrins=loin?2:4;
      for(let j=0;j<nbBrins;j++){
        const bx=x+.042*(rg()-.5),bz=Math.min(.53,z+.058*(rg()-.5)),y=hauteur(terre,bx,bz);
        const h=.029+.049*rg();brin(piece('herbe'+(i+j)%3),rg,bx,Math.max(0,y-.0006),bz,h,loin||i>=20||j>=2,vent);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
