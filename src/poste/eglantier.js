(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, Y=[0,1,0];
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])<.9?Y:[1,0,0],w));return [u,cross(w,u)];}
  // Primitives convexes fermées : orientation extérieure, normales pondérées
  // par angle. Pas de partage de sommets entre organes indépendants.
  function volume(p,pts,faces){
    const c=mul(pts.reduce(add,[0,0,0]),1/pts.length), ns=pts.map(()=>[0,0,0]);
    for(const f of faces){let n=cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]));
      if(dot(n,sub(pts[f[0]],c))<0){[f[1],f[2]]=[f[2],f[1]];n=mul(n,-1);}n=unit(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const normals=ns.map(unit);
    for(const f of faces){const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      // Aux plis très aigus, une normale de face évite une lumière retournée.
      p.tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(normals[i],n)>1e-6?normals[i]:n)]);}
  }
  function ringVolume(p,ring,a,b){const pts=[a,b,...ring],f=[];for(let i=0;i<ring.length;i++){const j=2+i,k=2+(i+1)%ring.length;f.push([0,j,k],[1,k,j]);}volume(p,pts,f);}
  function thorn(p,a,b,r){const [u,v]=frame(unit(sub(b,a)));const pts=[b,...[0,1,2].map(i=>add(a,add(mul(u,r*Math.cos(i*TAU/3)),mul(v,r*Math.sin(i*TAU/3)))))];volume(p,pts,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
  function ellipsoid(p,c,w,l,r,n){const [u,v]=frame(w);ringVolume(p,Array.from({length:n},(_,i)=>add(c,add(mul(u,r*Math.cos(i*TAU/n)),mul(v,r*Math.sin(i*TAU/n))))),add(c,mul(w,l)),add(c,mul(w,-l)));}
  function hip(p,c,w,l,r){const [u,v]=frame(w),n=5,pts=[add(c,mul(w,-l)),add(c,mul(w,l))],f=[];
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){const a=j*TAU/n,rr=r*(k?.76:.93);pts.push(add(c,add(mul(w,l*(k?.50:-.46)),add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))))));}
    for(let j=0;j<n;j++){const a=2+j,b=2+(j+1)%n;f.push([0,b,a],[a,b,b+n],[a,b+n,a+n],[1,a+n,b+n]);}volume(p,pts,f);}
  // Tube continu effilé, les bouchons restent plats et les anneaux lissés.
  function tube(p,centres,rayons,n){const rings=[],normals=[];
    for(let i=0;i<centres.length;i++){
      const w=i===0&&centres[i][1]===0?Y:unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(0,i-1)]));
      const old=normals[i-1]?.[0], u=old?unit(sub(old,mul(w,dot(old,w)))):frame(w)[0], v=cross(w,u);const ns=Array.from({length:n},(_,j)=>add(mul(u,Math.cos(j*TAU/n)),mul(v,Math.sin(j*TAU/n))));
      normals.push(ns);rings.push(ns.map(q=>add(centres[i],mul(q,rayons[i]))));}
    const emit=(a,b,c,na,nb,nc)=>{let f=cross(sub(b,a),sub(c,a));if(dot(f,add(add(na,nb),nc))<0){[b,c]=[c,b];[nb,nc]=[nc,nb];f=mul(f,-1);}const normal=unit(f);p.tri.push([a,b,c,...[na,nb,nc].map(q=>dot(q,normal)>1e-6?q:normal)]);};
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n,a=rings[i],b=rings[i+1],na=normals[i],nb=normals[i+1];emit(a[j],a[k],b[k],na[j],na[k],nb[k]);emit(a[j],b[k],b[j],na[j],nb[k],nb[j]);}
    for(const i of [0,rings.length-1]){const r=rings[i],n0=unit(cross(sub(r[0],centres[i]),sub(r[1],centres[i]))),nn=i===0?mul(n0,-1):n0;for(let j=0;j<n;j++)emit(centres[i],r[j],r[(j+1)%n],nn,nn,nn);}
  }
  // Folioles ovoïdes nervurées, denture stylisée aux deux épaules.
  function blade(p,a,b,width,roll,detail){const w=unit(sub(b,a)),[u,v]=frame(w),side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),up=cross(w,side),c=mix(a,b,.48);
    const ring=[a,add(mix(a,b,.28),mul(side,width*.78))];
    if(detail)ring.push(add(mix(a,b,.61),mul(side,width)));
    ring.push(b);if(detail)ring.push(add(mix(a,b,.59),mul(side,-width*.95)));
    ring.push(add(mix(a,b,.27),mul(side,-width*.77)));
    ringVolume(p,ring,add(c,mul(up,width*.14)),add(c,mul(up,-width*.065)));}
  function petal(p,c,d,u,r){const side=unit(cross(u,d)),a=add(c,mul(d,.003)),b=add(c,add(mul(d,r),mul(u,r*.18))),m=mix(a,b,.61);
    const ring=[a,add(mix(a,b,.48),mul(side,r*.38)),add(mix(a,b,.82),mul(side,r*.37)),b,add(mix(a,b,.82),mul(side,-r*.37)),add(mix(a,b,.48),mul(side,-r*.38))];ringVolume(p,ring,add(m,mul(u,r*.12)),add(m,mul(u,-r*.025)));}
  const palette={bois:[26,[.083,.044,.020]],jeune:[27,[.097,.125,.027]],aiguillons:[26,[.16,.058,.025]],
    feuille0:[27,[.045,.108,.023]],feuille1:[27,[.069,.145,.035]],feuille2:[27,[.089,.168,.041]],
    rose0:[27,[.78,.29,.43]],rose1:[27,[.86,.48,.60]],coeur:[27,[.75,.48,.055]],
    fruit0:[27,[.64,.072,.014]],fruit1:[27,[.85,.19,.021]],sepale:[27,[.12,.10,.032]]};
  B.poste.eglantier={placement:{recul:[.8,3.8],pas:2.4,souplesse:.64,rayon:1.75,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},s=seed(o.graine),loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const hiver=saison==='hiver',fleurs=saison==='printemps'||saison==='ete',fruits=saison==='automne'||hiver;
    const pieces=[],byName=Object.create(null),p=nom=>{if(!byName[nom]){let [mat,couleur]=palette[nom];couleur=couleur.slice();if(nom.startsWith('feuille')&&saison==='automne')couleur=[couleur[0]*2.05,couleur[1]*.82,couleur[2]*.74];if(nom.startsWith('feuille')&&saison==='printemps')couleur=couleur.map(x=>x*1.14);byName[nom]={nom:'poste-eglantier-'+nom,tri:[],mat,couleur,groupe:'eglantier'};pieces.push(byName[nom]);}return byName[nom];};
    const rand=(i,k)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(k+1,0x85ebca6b));
    for(let i=0;i<8;i++){
      const r=rand(i,0),az=i*2.39996323+.52*r(),d=polar(az),side=polar(az+Math.PI/2),base=mul(polar(az+.6),.065+.11*r());
      const H=i<4?1.78+.12*r():.79+.21*(i-4)+.14*r(),R=i<4?.82+.24*r():.69+.38*r(),bend=(r()-.5)*.24,phase=r()*TAU;
      const at=t=>add(base,add(mul(d,R*Math.pow(t,1.28)),add(mul(side,bend*Math.sin(t*Math.PI)+.055*t*Math.sin(phase+t*5)),[0,H*Math.sin(t*2.14),0])));
      const rad=.008+.006*r();const ts=loin?[0,.34,.72,1]:Array.from({length:i<4?11:8},(_,j)=>j/(i<4?10:7));
      tube(p('bois'),ts.map(at),ts.map(t=>rad*(1-.83*t)),loin||i>=4?3:4);
      if(!loin)for(let k=0;k<3;k++){const t=.19+k*.24,a=at(t),v=unit(add(polar(az+k*2.4),[0,-.42,0]));thorn(p('aiguillons'),a,add(a,mul(v,.020+.008*r())),.005);}
      if(!hiver){const count=loin?2:6;for(let k=0;k<count;k++){
        const q=rand(i,k+1),t=loin?.31+k*.49:.18+k*.154+.04*(q()-.5),anchor=at(t),a=az+(k%2?1:-1)*(.45+1.65*q()),dir=unit(add(polar(a),[0,.08+.47*q(),0])),lat=unit(cross(Y,dir));
        const length=.19+.09*q(),stem=add(anchor,mul(dir,length)),leaf=p('feuille'+(i+k)%3);
        if(loin){for(const sign of [-1,1]){const end=add(stem,add(mul(lat,sign*.074),mul(dir,.05)));thorn(leaf,anchor,end,.028);}continue;}
        thorn(p('jeune'),anchor,stem,.0027);
        for(let j=0;j<5;j++){const end=j===4,sign=j%2?1:-1,start=end?mix(anchor,stem,.82):mix(anchor,stem,j<2?.27:.57),w=end?dir:unit(add(mul(dir,.54),mul(lat,sign*.84)));
          const fin=add(start,add(mul(w,(end?.125:.104)*(.85+.30*q())),[0,.008*(q()-.5),0]));blade(leaf,start,fin,.040*(.82+.38*q()),-1.05+2.10*q(),j===4);}
      }}
      const q=rand(i,9),pos=at(.71+.25*q()),u=unit(add(polar(az+.55*(q()-.5)),[0,.65+.45*q(),0])),c=add(pos,mul(u,.055));
      if(fleurs){if(loin){ellipsoid(p('rose'+i%2),c,u,.013,.034,4);}else{
        tube(p('jeune'),[pos,c],[.0028,.0016],3);const [a,b]=frame(u),rot=q()*TAU,rr=.035+.012*q();
        for(let j=0;j<5;j++){const phi=rot+j*TAU/5;petal(p('rose'+(i+j)%2),c,add(mul(a,Math.cos(phi)),mul(b,Math.sin(phi))),u,rr);}
        ellipsoid(p('coeur'),add(c,mul(u,.003)),u,.005,.009,4);
      }}else if(fruits&&(!hiver||i%3!==0)){
        for(let j=0;j<(loin?1:2);j++){const a=at(.62+j*.28+.035*q()),w=unit(add(polar(az+(j?-.7:.5)),[0,.28-.56*q(),0])),c2=add(a,mul(w,.035));
          const l=.017+.004*q(),rr=.009+.003*q();
          if(loin)ellipsoid(p('fruit'+i%2),c2,w,l,rr,4);else{tube(p('jeune'),[a,c2],[.0024,.0016],3);hip(p('fruit'+(i+j)%2),c2,w,l,rr);thorn(p('sepale'),add(c2,mul(w,l*.92)),add(c2,mul(w,l+.008)),.0045);}}

      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
