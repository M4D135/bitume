(function(B){'use strict';
  B.poste=B.poste||{};
  // Litière forestière de 2 × 2 m. x : route, y : haut, z : droite.
  const NOM='tapis-aiguilles', TAU=2*Math.PI;
  const placement={recul:[.5,35],pas:2,souplesse:0,rayon:Math.SQRT2,raccord:2};
  const palette={
    humus:[7,[.093,.049,.021]],
    humusClair:[7,[.102,.055,.024]],
    humusSombre:[7,[.083,.044,.020]],
    feutre:[7,[.141,.078,.031]],
    aiguilles0:[27,[.145,.077,.031]],
    aiguilles1:[27,[.224,.128,.052]],
    aiguilles2:[27,[.327,.203,.087]],
    aiguilles3:[27,[.083,.062,.025]],
    cone:[26,[.076,.042,.022]],
    ecailles0:[26,[.145,.078,.035]],
    ecailles1:[26,[.229,.139,.071]],
    ecorce:[26,[.083,.054,.034]],
    bois:[26,[.285,.208,.126]]
  };
  const saisonTeinte={printemps:[.91,1.10,.96],ete:[1.12,1.06,.96],automne:[1,1,1],hiver:[.72,.76,.83]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 76;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function cadre(a,b,normal){
    const w=unit(sub(b,a)),u=unit(cross(w,normal|| (Math.abs(w[1])<.9?[0,1,0]:[1,0,0])));
    return [u,cross(w,u)];
  }
  // Lissage angulaire. Les arêtes franches du socle et les sommets très
  // aigus des aiguilles gardent une normale compatible avec chaque face.
  function maillage(piece,p,f,orienter=true){
    const c=mul(p.reduce((a,b)=>add(a,b),[0,0,0]),1/p.length);
    const acc=p.map(()=>[0,0,0]);
    const faces=f.map(ids=>{
      const t=ids.slice();let n=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(orienter&&dot(n,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);
      for(let j=0;j<3;j++){
        const k=t[j],a=sub(p[t[(j+1)%3]],p[k]),b=sub(p[t[(j+2)%3]],p[k]);
        acc[k]=add(acc[k],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return [t,n];
    });
    const ns=acc.map(a=>Math.hypot(...a)>1e-12?unit(a):[0,1,0]);
    for(const [t,n] of faces)piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(ns[i],n)>.001?ns[i]:n)]);
  }
  function plat(piece,a,b,c,n){piece.tri.push([a,b,c,n,n,n]);}
  // Prismes / fuseaux fermés, sans plans transparents à deux faces.
  function fuseau(piece,a,b,l,e,normal,detail=true){
    const [u,v]=cadre(a,b,normal),m=mix(a,b,.44);
    if(!detail){
      const p=[a,b,add(m,add(mul(u,l),mul(v,e))),add(m,add(mul(u,-l),mul(v,e*.19)))];
      maillage(piece,p,[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;
    }
    const p=[a,b],f=[];
    for(let i=0;i<3;i++){const t=TAU*i/3;p.push(add(m,add(mul(u,l*Math.cos(t)),mul(v,e*Math.sin(t)))));}
    for(let i=0;i<3;i++){const j=2+i,k=2+(i+1)%3;f.push([0,j,k],[1,k,j]);}
    maillage(piece,p,f);
  }
  function rameau(piece,a,b,r){
    const [u,v]=cadre(a,b),p=[],f=[[0,1,2],[3,5,4]];
    for(let k=0;k<2;k++)for(let i=0;i<3;i++){
      const t=TAU*i/3,s=r*(k?.64:1);p.push(add(k?b:a,add(mul(u,s*Math.cos(t)),mul(v,s*Math.sin(t)))));
    }
    for(let i=0;i<3;i++){const j=(i+1)%3;f.push([i,j,j+3],[i,j+3,i+3]);}
    maillage(piece,p,f);
  }
  function pomme(piece,centre,axe,longueur,rayon,n,loin){
    const a=add(centre,mul(axe,-longueur/2)),b=add(centre,mul(axe,longueur/2));
    const [u,v]=cadre(a,b),p=[a,b],f=[],rangs=loin?[[.43,1]]:[[.16,.65],[.44,1],[.75,.71]];
    for(const [t,r] of rangs)for(let i=0;i<n;i++){
      const az=TAU*i/n; p.push(add(mix(a,b,t),add(mul(u,rayon*r*Math.cos(az)),mul(v,rayon*r*Math.sin(az)))));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([0,2+i,2+j],[1,2+(rangs.length-1)*n+j,2+(rangs.length-1)*n+i]);
      for(let k=0;k<rangs.length-1;k++){const s=2+k*n;f.push([s+i,s+j,s+n+j],[s+i,s+n+j,s+n+i]);}
    }
    maillage(piece,p,f);return [a,b,u,v];
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.hasOwn(saisonTeinte,o.saison)?o.saison:'automne';
    const pieces=[],index=Object.create(null),teinte=saisonTeinte[saison];
    const piece=k=>{if(!index[k]){const [mat,c]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:c.map((v,i)=>v*teinte[i]),groupe:NOM};pieces.push(index[k]);}return index[k];};
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const rs=tirage(1,0),phase=TAU*rs(),phase2=TAU*rs();
    // Profil identique aux quatre bords, indépendamment de la graine et du LOD.
    const h=(x,z)=>.009+.013*Math.max(0,1-x*x)*Math.max(0,1-z*z)*(.65+.2*Math.sin(9*x+phase)*Math.cos(8*z+phase2)+.15*Math.sin(17*z+5*x+phase));
    const n=loin?2:8,p=[],f=[],bord=[],sol=piece('humus'),id=(i,j)=>i*(n+1)+j;
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){const r=tirage(6,id(i,j)),interieur=i>0&&i<n&&j>0&&j<n;
      const x=-1+2*i/n+(interieur?(r()-.5)*.8/n:0),z=-1+2*j/n+(interieur?(r()-.5)*.8/n:0);
      p.push([x,h(x,z)+(interieur?.002*(r()-.5):0),z]);}
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);f.push([a,c,b],[b,c,d]);}
    // Une seule enveloppe fermée, ventilée en trois teintes de litière.
    const surface={tri:[]};maillage(surface,p,f,false);
    for(let i=0;i<surface.tri.length;i++){
      const r=tirage(7,i),t=surface.tri[i],x=(t[0][0]+t[1][0]+t[2][0])/3,z=(t[0][2]+t[1][2]+t[2][2])/3;
      const v=.65*r()+.35*(.5+.5*Math.sin(13*x+phase)*Math.cos(11*z+phase2));
      piece(v<.29?'humusSombre':v>.66?'humusClair':'humus').tri.push(t);
    }
    for(let i=0;i<n;i++)bord.push(id(i,0));for(let j=0;j<n;j++)bord.push(id(n,j));
    for(let i=n;i>0;i--)bord.push(id(i,n));for(let j=n;j>0;j--)bord.push(id(0,j));
    for(let i=0;i<bord.length;i++){
      const a=p[bord[i]],b=p[bord[(i+1)%bord.length]],c=[a[0],0,a[2]],d=[b[0],0,b[2]];
      const normal=unit(cross(sub(b,a),sub(d,a)));plat(sol,a,b,d,normal);plat(sol,a,d,c,normal);plat(sol,[0,0,0],c,d,[0,-1,0]);
    }
    // Feutrage irrégulier sous les aiguilles individuelles, groupé en îlots.
    if(!loin)for(let i=0;i<40;i++){
      const r=tirage(2,i),x=-.85+1.70*r(),z=-.85+1.70*r(),a=TAU*r(),l=.07+.11*r(),dx=Math.cos(a)*l/2,dz=Math.sin(a)*l/2;
      fuseau(piece(i%3?'feutre':'aiguilles0'),[x-dx,h(x-dx,z-dz)+.003,z-dz],[x+dx,h(x+dx,z+dz)+.004,z+dz],.010+.010*r(),.0025,[0,1,0],false);
    }
    // Distribution stratifiée, deux directions dominantes par secteur et
    // quelques aiguilles claires en travers. LOD1 conserve le feutrage coloré.
    const compte=loin?32:440,colonnes=loin?8:22,lignes=loin?4:20;
    for(let i=0;i<compte;i++){
      const r=tirage(3,i),paire=!loin&&i%7===1&&i%colonnes!==0,cellule=paire?i-1:i,rc=tirage(3,cellule);
      const x=-.93+1.86*((cellule%colonnes)+.13+.74*rc())/colonnes+(paire?.006:0),z=-.93+1.86*(Math.floor(cellule/colonnes)+.13+.74*rc())/lignes+(paire?.004:0);
      const az=TAU*rc()*.70+1.8*Math.sin(x*5+phase)+.8*Math.cos(z*4+phase2)+(paire?.28:0),len=loin?.12+.05*r():.075+.078*r();
      const dx=Math.cos(az)*len/2,dz=Math.sin(az)*len/2,y=.002+.009*r();
      const a=[x-dx,h(x-dx,z-dz)+y,z-dz],b=[x+dx,h(x+dx,z+dz)+y+.006*r(),z+dz];
      const k=r(),couleur=k<.25?0:k<.62?1:k<.86?2:3;
      fuseau(piece('aiguilles'+couleur),a,b,loin?.013:.0032+.0026*r(),loin?.003:.0009+.0008*r(),[0,1,0],!loin&&i>=410);
    }
    // Cônes couchés et semi-enfoncés. Écailles imbriquées et décalées en hélice.
    const sites=[[-.59,-.34],[.49,.47],[.61,-.58],[-.27,.63]];
    sites.forEach(([x,z],i)=>{
      const r=tirage(4,i);x+=.09*(r()-.5);z+=.09*(r()-.5);
      const az=TAU*r(),axe=unit([Math.cos(az),.10*(r()-.5),Math.sin(az)]),len=.116+.060*r(),rad=.028+.012*r();
      const centre=[x,h(x,z)+rad*1.12+.004,z],sides=loin?4:6;
      const [a,b,u,v]=pomme(piece('cone'),centre,axe,len,rad,sides,loin);
      const rangs=loin?1:4;
      for(let j=0;j<rangs;j++)for(let k=0;k<sides;k++){
        const t=loin?.43:.12+.19*j+.022*(r()-.5),angle=TAU*(k+.5*(j%2))/sides+.15*i+.14*(r()-.5);
        const radial=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)));
        const rr=rad*(1-.65*Math.abs(t-.45)),base=add(mix(a,b,t),mul(radial,rr*.74));
        const bout=add(mix(a,b,Math.min(.94,t+(loin?.31:.205+.025*r()))),mul(radial,rr*(1.17+.18*r())));
        fuseau(piece((j+k+i)%3?'ecailles0':'ecailles1'),base,bout,rad*(loin?.46:.35+.04*r()),rad*.20,radial,!loin&&(k===j%sides||(j<3&&k===(j+2)%sides)));
      }
    });
    // Bois cassé : tronçons effilés et bifurcations courtes, sans répétition.
    [[-.45,.11],[.35,-.19],[.11,.75],[-.72,-.63]].forEach(([x,z],i)=>{
      const r=tirage(5,i),az=TAU*r(),l=.25+.19*r(),d=[Math.cos(az),0,Math.sin(az)],c=[-d[2],0,d[0]],rad=.004+.003*r();
      const pos=(t,off,haut)=>{const a=add([x,0,z],add(mul(d,l*(t-.5)),mul(c,off)));a[1]=h(a[0],a[2])+haut;return a;};
      const a=pos(0,0,rad),b=pos(.37,.012,rad*2.7),q=pos(.70,-.007,rad*1.8),fin=pos(1,.018,rad*.7);
      if(loin){rameau(piece('ecorce'),a,fin,rad*1.2);return;}
      rameau(piece('ecorce'),a,b,rad);rameau(piece('ecorce'),b,q,rad*.88);const cassure=mix(q,fin,.87);rameau(piece('ecorce'),q,cassure,rad*.59);rameau(piece('bois'),cassure,fin,rad*.46);
      for(const [base,t,signe] of [[b,.59,1],[q,.85,-1]])rameau(piece('ecorce'),base,pos(t,signe*(.037+.036*r()),rad*1.5),rad*.45);
    });
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
