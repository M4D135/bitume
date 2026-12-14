(function(B){'use strict';B.poste=B.poste||{};
  // Ribes rubrum : cépée, feuilles palmées et grappes pendantes. Mètres, RGB linéaire.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 39;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const u=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(d,u)];}
  // Volumes fermés et orientés ; normales pondérées par angle, indépendantes par organe.
  function solid(p,v,f){
    const c=mul(v.reduce(add,[0,0,0]),1/v.length), ns=v.map(()=>[0,0,0]);
    for(const t of f){let n=cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]));
      if(dot(n,sub(v[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];n=mul(n,-1);}
      n=unit(n);for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const nn=ns.map(unit);for(const t of f){const face=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));p.tri.push([...t.map(i=>v[i]),...t.map(i=>dot(face,nn[i])>.015?nn[i]:face)]);}
  }
  function tube(p,a,b,r,s,n,sol=false){
    const [u,w]=frame(unit(sub(b,a))),v=[],f=[];
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){const t=TAU*j/n,rr=k?s:r;const off=mul(add(mul(u,Math.cos(t)),mul(w,Math.sin(t))),rr);if(!k&&sol)off[1]=0;v.push(add(k?b:a,off));}
    for(let j=0;j<n;j++){const l=(j+1)%n;f.push([j,l,n+l],[j,n+l,n+j]);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[n,n+j,n+j+1]);solid(p,v,f);
  }
  function pointe(p,a,b,r){const [u,w]=frame(unit(sub(b,a))),v=[b];for(let j=0;j<3;j++){const t=j*TAU/3;v.push(add(a,add(mul(u,r*Math.cos(t)),mul(w,r*Math.sin(t)))));}solid(p,v,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
  function perle(p,c,r,loin,az){
    const n=loin?4:5,v=[add(c,[0,-r*.97,0]),add(c,[0,r*1.03,0])],f=[];
    const anneaux=loin?1:2;for(let k=0;k<anneaux;k++){const y=loin?0:(k? .5:-.5);for(let j=0;j<n;j++){const t=az+j*TAU/n;v.push(add(c,[r*Math.sqrt(1-y*y)*Math.cos(t),r*y,r*.98*Math.sqrt(1-y*y)*Math.sin(t)]));}}
    for(let j=0;j<n;j++){const l=(j+1)%n;f.push([0,2+j,2+l],[1,2+(anneaux-1)*n+l,2+(anneaux-1)*n+j]);if(!loin)f.push([2+j,2+n+j,2+n+l],[2+j,2+n+l,2+l]);}solid(p,v,f);
  }
  // Limbe palmé à trois lobes principaux, nervure bombée et pli périphérique.
  const contour=[[0,0],[.13,-.29],[.31,-.50],[.46,-.35],[.62,-.43],[.79,-.26],[1,0],[.79,.26],[.62,.43],[.46,.35],[.31,.50],[.13,.29]];
  function feuille(p,a,d,l,largeur,roulis,loin,simple){
    const u=unit(d), w=unit(cross(u,[0,1,0])), n0=unit(cross(w,u));
    const v=add(mul(w,Math.cos(roulis)),mul(n0,Math.sin(roulis))), n=unit(cross(v,u));
    const forme=loin?[[0,0],[.35,-.48],[1,0],[.35,.48]]:simple?[[0,0],[.29,-.48],[.48,-.29],[.72,-.36],[1,0],[.72,.36],[.48,.29],[.29,.48]]:contour;
    const bord=forme.map(([x,z])=>add(a,add(mul(u,x*l),add(mul(v,z*l*largeur),mul(n,-l*(.075*x*x+.13*Math.abs(z)))))));
    for(const signe of [1,-1]){
      const c=add(a,add(mul(u,.40*l),mul(n,l*(.066+signe*.012))));
      const ns=bord.map((_,i)=>unit(mul(add(n,add(mul(u,.26*(forme[i][0]-.4)),mul(v,.65*forme[i][1]))),signe)));
      for(let j=0;j<bord.length;j++){let k=(j+1)%bord.length, i=j;
        if(dot(cross(sub(bord[i],c),sub(bord[k],c)),n)*signe<0)[i,k]=[k,i];
        p.tri.push([c,bord[i],bord[k],mul(n,signe),ns[i],ns[k]]);}
    }
  }
  const feuilles={printemps:[[.072,.19,.025],[.105,.25,.037],[.045,.13,.017]],ete:[[.037,.12,.016],[.055,.16,.022],[.024,.082,.011]],automne:[[.085,.105,.021],[.205,.133,.023],[.115,.063,.017]]};
  B.poste['groseillier']={placement:{recul:[.8,3.8],pas:2.1,souplesse:.52,rayon:.90,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const hiver=saison==='hiver', printemps=saison==='printemps';
    const pieces=[],table=Object.create(null),tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    function piece(nom,mat,couleur){return table[nom]||(pieces.push(table[nom]={nom:'poste-groseillier-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'groseillier'}),table[nom]);}
    const bois=piece('bois',26,[.083,.047,.025]),jeune=piece('rameaux',26,[.124,.083,.045]);
    const phase=tirage(1,0)()*TAU;
    for(let i=0;i<7;i++){
      const r=tirage(2,i),az=phase+i*TAU/7+(r()-.5)*.45, d=radial(az);
      const h=i===0?1.19:.76+.34*r(), ouverture=i===0?.12:.29+.23*r();
      const a=mul(d,.035+.045*r()),b=add(mul(d,ouverture*.56),[0,h*.47,0]),c=add(mul(d,ouverture),[.055*(r()-.5),h,.055*(r()-.5)]);
      if(loin)tube(bois,a,c,.013,.0035,3,true);else{tube(bois,a,b,.014,.007,4,true);tube(jeune,b,c,.007,.0022,4);}
      const branches=[];for(let j=0;j<2;j++){const base=mix(b,c,.18+.37*j),a2=az+(j?1:-1)*(.72+.4*r());const fin=add(base,add(mul(radial(a2),.16+.10*r()),[0,.13+.04*r(),0]));branches.push([base,fin]);if(!loin)tube(jeune,base,fin,.0045,.0015,3);}
      for(let j=0;j<(loin?3:12);j++){
        const k=loin?j*3:j;let base;if(k<2)base=mix(a,b,.43+.39*k);else if(k<6)base=mix(b,c,.12+.28*(k-2));else{const br=branches[k%2];base=mix(br[0],br[1],.18+.36*Math.floor((k-6)/2));}
        if(loin)base=mix(a,c,.44+.25*j);
        const angle=az+k*2.39996323+(r()-.5)*.6, len=.115+.085*r();
        const direction=unit(add(radial(angle),[0,-.48+1.12*r(),0]));
        if(hiver){if(!loin||j===2)pointe(jeune,base,add(base,mul(direction,.016)),.004);continue;}
        const attache=loin?base:add(base,mul(direction,.024));
        if(!loin)pointe(jeune,base,attache,.0015);
        const couleur=Math.floor(r()*3);feuille(piece('feuille'+couleur,27,feuilles[saison][couleur]),attache,direction,len*(loin?1.45:1),1.04+.26*r(),(r()-.5)*1.5,loin,k<2||k>=6&&k!==10);
      }
      if(hiver||i===0||(!printemps&&saison==='automne'&&i===5))continue;
      // Grappes sous les rameaux, écartées du limbe ; chaque grain a son pédicelle.
      const q=tirage(3,i),ext=radial(az+.22*(q()-.5)),depart=loin?mix(a,c,.65+.12*q()):mix(branches[i%2][0],branches[i%2][1],.72+.18*q());
      const debut=add(depart,[0,-.025,0]),fin=add(debut,add(mul(ext,.035),[0,loin?-.09:-.115,0]));
      const ped=piece('pedoncules',27,[.115,.13,.029]);
      if(loin)pointe(ped,depart,fin,.004);else tube(ped,depart,fin,.003,.0014,3);
      for(let j=0;j<(loin?2:6);j++){
        const t=loin?.25+.60*j:.09+.155*j, an=az+j*2.39996323+(q()-.5)*.35, base=mix(debut,fin,t);
        const rr=printemps?.0065:(.0105+.0020*q())*(1-.18*t), c=add(base,add(mul(radial(an),.013+.007*q()),[0,-.008,0]));
        if(!loin)pointe(ped,base,c,.0011);
        const teinte=j%3, palette=printemps?[[.25,.25,.065],[.34,.31,.095],[.18,.21,.045]]:[[.42,.012,.018],[.62,.023,.024],[.27,.006,.014]];
        perle(piece((printemps?'fleur':'fruit')+teinte,printemps?27:16,palette[teinte]),c,rr*(loin?1.8:1),loin,an);
      }
    }
    // Inclinaison au vent et normale transformée par l'inverse-transposée du jacobien.
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    if(vent){const k=.045*vent;for(const p of pieces)for(const t of p.tri){for(let j=0;j<3;j++){const v=t[j],n=t[j+3];t[j]=[v[0]+k*v[1],v[1],v[2]];t[j+3]=unit([n[0],n[1]-k*n[0],n[2]]);}const face=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let j=3;j<6;j++)if(dot(face,t[j])<=.015)t[j]=face.slice();}}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
