(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 75;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermees, normales lissees par angle; plis aigus localement separes.
  function mesh(p,V,F){
    const N=V.map(()=>[0,0,0]);const FN=[];
    for(const f of F){
      const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));FN.push(n);
      for(let j=0;j<3;j++){
        const i=f[j],u=sub(V[f[(j+1)%3]],V[i]),v=sub(V[f[(j+2)%3]],V[i]);
        const a=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let k=0;k<3;k++)N[i][k]+=a*n[k];
      }
    }
    const S=N.map(unit);
    F.forEach((f,i)=>p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(S[j],FN[i])>1e-5?S[j]:FN[i])]));
  }
  // Profil de bas en haut, rayon relatif, hauteur relative. Les anneaux
  // peuvent redescendre (dessous du chapeau, puis entonnoir des girolles).
  function tour(p,n,profil,at,phase,ond=.04,plis=0){
    const V=[at(0,profil[0][1],0)],F=[];
    for(let k=1;k<profil.length-1;k++)for(let j=0;j<n;j++){
      const a=phase+j*TAU/n,[r,h]=profil[k];
      const f=1+ond*(.65*Math.sin(3*a+.7)+.35*Math.cos(5*a-1.2));
      const relief=plis*Math.cos((n%2===0?n/2:3)*j*TAU/n)*r*(k<=2?1:.24)+.045*ond*Math.sin(3*a)*r;
      V.push(at(r*f*Math.cos(a),h+relief,r*f*Math.sin(a)));
    }
    const sommet=V.length;V.push(at(0,profil[profil.length-1][1],0));
    const rings=profil.length-2;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;F.push([0,1+j,1+k]);
      for(let i=0;i<rings-1;i++){
        const a=1+i*n+j,b=1+i*n+k,c=a+n,d=b+n;
        F.push([a,c,d],[a,d,b]);
      }
      F.push([1+(rings-1)*n+j,sommet,1+(rings-1)*n+k]);
    }
    mesh(p,V,F);
  }
  // Petite feuille fermee, nervure bombeee et lobe asymetrique, au ras du sol.
  function feuille(p,x,z,L,W,a,bosse,loin){
    const co=Math.cos(a),si=Math.sin(a),at=(u,y,v)=>[x+co*u*L-si*v*W,y,z+si*u*L+co*v*W];
    const contour=loin?[[-1,0],[.25,1],[1,0],[.1,-.8]]:[[-1,0],[-.35,.76],[.32,1],[1,0],[.45,-.72],[-.28,-1]];
    const V=[at(0,0,0),at(.12,bosse,0)],F=[];
    contour.forEach(([u,v],j)=>V.push(at(u,.002+bosse*.2*(1+Math.sin(j*2.7+a)),v)));
    for(let j=0;j<contour.length;j++){const k=(j+1)%contour.length;F.push([0,2+k,2+j],[1,2+j,2+k]);}
    mesh(p,V,F);
  }
  // Ecailles claires en losanges convexes, ancrees au chapeau du coprin.
  function ecaille(p,at,a,r,h,w){
    const V=[at(r*Math.cos(a),h-w, r*Math.sin(a)),at(r*Math.cos(a),h+w,r*Math.sin(a)),
      at(r*Math.cos(a-w*2.2),h,r*Math.sin(a-w*2.2)),at((r+.14)*Math.cos(a),h+.012,(r+.14)*Math.sin(a)),
      at(r*Math.cos(a+w*2.2),h,r*Math.sin(a+w*2.2))];
    const F=[[0,2,3],[2,1,3],[1,4,3],[4,0,3],[0,1,2],[0,4,1]];
    const c=V.reduce((s,v)=>s.map((x,i)=>x+v[i]/V.length),[0,0,0]);
    F.forEach(f=>{if(dot(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])),sub(V[f[0]],c))<0)[f[1],f[2]]=[f[2],f[1]];});
    mesh(p,V,F);
  }
  const couleurs={
    cep:[7,[.19,.068,.025]], pores:[7,[.65,.57,.31]], piedcep:[7,[.69,.55,.37]],
    girolle:[7,[.69,.29,.037]], piedgirolle:[7,[.65,.31,.05]],
    coprin:[7,[.64,.58,.43]], ecaille:[7,[.83,.77,.60]], bordcoprin:[7,[.105,.075,.05]], piedcoprin:[7,[.61,.56,.45]],
    feuille0:[27,[.18,.068,.024]], feuille1:[27,[.30,.147,.045]], feuille2:[27,[.09,.043,.018]], feuille3:[27,[.39,.24,.082]]
  };
  B.poste['champignons']={placement:{recul:[1.1,7],pas:2.4,souplesse:.04,rayon:.44,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const pieces=[],index=Object.create(null);
    const tirage=(f,i)=>alea(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const piece=nom=>{
      if(!index[nom]){const [mat,c]=couleurs[nom];let couleur=c.slice();
        if(nom.startsWith('feuille')){const t=saison==='printemps'?.68:saison==='ete'?.82:saison==='hiver'?.57:1;couleur=c.map(v=>v*t);}
        else if(saison==='hiver')couleur=c.map(v=>v*.72);
        index[nom]={nom:'poste-champignons-'+nom,tri:[],mat,couleur,groupe:'champignons'};pieces.push(index[nom]);}
      return index[nom];
    };
    // Les trois silhouettes sont distinctes : bolet massif, girolle evasee,
    // coprin allonge a ecailles. Aucun indice de comestibilite.
    const sites=[[-.125,-.075,0,1],[-.205,.035,0,.68],[-.065,-.19,0,.48],
      [.115,.045,1,.95],[.22,.012,1,.72],[.17,.145,1,.56],
      [-.035,.175,2,1],[-.12,.22,2,.66]];
    sites.forEach(([x,z,f,e],i)=>{
      if(loin&&![0,3,6].includes(i))return;
      if(saison==='hiver'&&![0,3,6].includes(i))return;
      const r=tirage(1,i),s=e*(.91+.09*r())*(saison==='printemps'?.78:saison==='ete'?.89:saison==='hiver'?.70:1);
      x+=.012*(r()-.5);z+=.012*(r()-.5);
      const a=r()*TAU,dx=.008*(r()-.5),dz=.008*(r()-.5),base=0;
      const at=(rx,ry,h,rad,vert)=>(u,v,w)=>[x+s*(rx+u*rad+dx*v),base+s*(h+v*vert),z+s*(ry+w*rad+dz*v)];
      if(f===0){
        const stem=at(0,0,0,.025,.085),cap=at(dx,dz,.075,.060,.058);
        tour(piece('piedcep'),loin?4:8,loin?[[0,0],[1,.08],[.60,.91],[0,1]]:[[0,0],[.78,.045],[1,.30],[.57,.96],[0,1]],stem,a,.09);
        tour(piece('pores'),loin?5:10,[[0,0],[.94,.08],[.92,.17],[0,.20]],cap,a,.05);
        tour(piece('cep'),loin?6:12,loin?[[0,.12],[1,.14],[.68,.74],[0,1]]:[[0,.16],[.99,.16],[1,.29],[.82,.73],[.45,.94],[0,1]],cap,a,.065);
      }else if(f===1){
        const stem=at(0,0,0,.012,.069),cap=at(dx,dz,.05,.043,.057);
        tour(piece('piedgirolle'),loin?4:6,loin?[[0,0],[.76,.12],[1,.95],[0,1]]:[[0,0],[.68,.06],[.77,.45],[1,.95],[0,1]],stem,a,.10);
        tour(piece('girolle'),loin?6:14,loin?[[0,0],[1,.80],[.50,.65],[0,.35]]:[[0,0],[.35,.23],[.81,.65],[1,.89],[.86,.94],[.43,.66],[0,.48]],cap,a,.11,loin?.025:.09);
      }else{
        const stem=at(0,0,0,.008,.102),cap=at(dx,dz,.072,.026,.072);
        tour(piece('piedcoprin'),loin?4:6,[[0,0],[.93,.035],[.64,.96],[0,1]],stem,a,.06);
        if(!loin)tour(piece('bordcoprin'),8,[[0,0],[1,.06],[.97,.18],[0,.23]],cap,a,.06);
        tour(piece('coprin'),loin?6:10,loin?[[0,.12],[1,.16],[.88,.72],[.50,.93],[0,1]]:[[0,.12],[.99,.14],[1,.38],[.78,.77],[.45,.95],[0,1]],cap,a,.055);
        if(!loin)for(let k=0;k<7;k++){
          const h=.29+(k%3)*.22,rr=h<.5?1.005:h<.7?.925:.79;
          ecaille(piece('ecaille'),cap,a+k*2.39996,rr,h,.105+.02*r());
        }
      }
    });
    const nombre=30;
    for(let i=0;i<nombre;i++){
      if(loin&&i%5!==0)continue;
      const r=tirage(2,i),a=i*2.39996323+r()*.48,d=.265*Math.sqrt((i+.4)/nombre)*(.86+.24*r());
      feuille(piece('feuille'+i%4),Math.cos(a)*d+.012*(r()-.5),Math.sin(a)*d*.85+.012*(r()-.5),.032+.035*r(),.015+.020*r(),TAU*r(),.006+.008*r(),loin);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
