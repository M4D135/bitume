(function(B){'use strict';B.poste=B.poste||{};
  const NOM='racines-pied-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 364;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par sommet, pondérées par angle, sans lisser à travers les pièces.
  function mesh(piece,p,f){const n=p.map(()=>[0,0,0]);const faces=f.map(t=>{
    const d=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
    for(let i=0;i<3;i++){const j=t[i],a=sub(p[t[(i+1)%3]],p[j]),b=sub(p[t[(i+2)%3]],p[j]);n[j]=add(n[j],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}return d;});
    const smooth=n.map(unit);f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],faces[i])>.015?smooth[j]:faces[i])]));}
  // Les axes sont continus et communs aux deux LOD. Le ventre est enterré.
  function root(path,profile,phase,detail,segments,sides,piece){const p=[],f=[];
    for(let i=0;i<=segments;i++){const t=i/segments,c=path(t),v=sub(path(Math.min(1,t+.002)),path(Math.max(0,t-.002)));
      const a=unit([-v[2],0,v[0]]),[w,h]=profile(t);
      for(let j=0;j<sides;j++){const q=j*TAU/sides;
        const bark=1+(detail?.13:.035)*Math.sin(3*q+phase+1.1*t)+ (detail?.075:0)*Math.sin(5*q-phase+2.6*t);
        p.push(add(c,add(mul(a,w*Math.cos(q)*bark),[0,h*Math.sin(q)*bark,0])));}}
    for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;f.push([a,c,d],[a,d,b]);}
    const a=p.length;p.push(path(0),path(1));for(let j=0;j<sides;j++){const k=(j+1)%sides;f.push([a,j,k],[a+1,segments*sides+k,segments*sides+j]);}mesh(piece,p,f);}
  // Limbe fermé, dissymétrique, nervure centrale et bords ondulés/repliés.
  function leaf(piece,c,az,L,W,curl,r,detail){const p=[],f=[],d=[Math.cos(az),0,Math.sin(az)],v=[-d[2],0,d[0]];
    const outline=detail?[[-.5,0],[-.32,.68],[-.10,1],[.14,.79],[.34,.40],[.5,0],[.25,-.60],[.01,-.91],[-.24,-.80],[-.39,-.40]]:[[-.5,0],[-.03,.86],[.5,0],[-.05,-.92]];
    const twist=(r()-.5)*.75,shift=(r()-.5)*.18;
    for(const [x,z] of outline){const y=.004+curl*(.2+1.8*x*x+.22*z*z)+twist*W*z;
      p.push(add(c,add(mul(d,L*x),add(mul(v,W*(z+shift*x)),[0,Math.max(.001,y),0]))));}
    const n=p.length;p.push(add(c,[0,.005+curl*.28,0]),add(c,[0,.002+curl*.28,0]));
    // Le contour est parcouru dans le sens donnant une normale +y.
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([n,j,k],[n+1,k,j]);}mesh(piece,p,f);}
  B.poste[NOM]={placement:{recul:[1.2,9],pas:3.5,souplesse:0,rayon:.8,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), detail=o.niveau!==1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[],by=new Map(),pal={
        bois0:[26,[.050,.036,.026]],bois1:[26,[.078,.054,.037]],bois2:[26,[.041,.029,.021]],
        feuille0:[27,[.150,.096,.016]],feuille1:[27,[.185,.074,.028]],feuille2:[27,[.092,.047,.021]],feuille3:[27,[.31,.16,.031]]};
      const facteur={printemps:.57,ete:.78,automne:1,hiver:.64}[saison];
      const piece=k=>{if(!by.has(k)){const [mat,col]=pal[k],couleur=col.map((v,i)=>v*(k.startsWith('feuille')?(i===2?Math.sqrt(facteur):facteur):1));const p={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};by.set(k,p);pieces.push(p);}return by.get(k);};
      const tir=(a,i)=>rng(s^Math.imul(a,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const rot=tir(1,0)()*TAU, axes=[], angles=[0,.38,1.18,2.52,3.10,4.63,5.04], lengths=[.79,.40,.65,.34,.78,.58,.49];
      for(let i=0;i<7;i++){const r=tir(2,i),a=rot+angles[i]+.13*(r()-.5),L=lengths[i]*(i===0||i===4?1:.86+.14*r());
        const d=[Math.cos(a),0,Math.sin(a)],v=[-d[2],0,d[0]],base=.037+.043*r()+(i===0||i===4?.015:0),bend=(r()-.5)*.32,phase=r()*TAU;
        const path=t=>add(mul(d,.048+(L-.048)*t),add(mul(v,bend*Math.sin(Math.PI*t)+.024*Math.sin(2*Math.PI*t+phase)*Math.sin(Math.PI*t)),[0,(.063+.022*Math.sin(phase))*Math.pow(1-t,2.3)-.009*t+.018*Math.sin(Math.PI*t)*Math.sin(3*t+phase),0]));
        const profile=t=>{const taper=Math.pow(1-t,1.42);return [.005+base*taper*(1+.11*Math.sin(9*t+phase)),.007+base*1.36*Math.pow(1-t,1.8)*(1+.09*Math.sin(13*t+phase))];};
        axes.push({path,profile,d,v});root(path,profile,phase,detail,detail?8:2,detail?11:4,piece('bois'+i%3));}
      // Les ramifications sortent latéralement d'une racine, pas d'un moyeu.
      for(let i=0;i<4;i++){const r=tir(3,i),a=axes[[0,2,4,5][i]],t0=.32+.17*r(),start=a.path(t0),sg=i%2?1:-1;
        const length=.13+.105*r(),angle=sg*(.46+.45*r()),d=add(mul(a.d,Math.cos(angle)),mul(a.v,Math.sin(angle))),v=[-d[2],0,d[0]],bend=(r()-.5)*.09,w=.024+.015*r();
        const path=t=>add(start,add(mul(d,length*t),add(mul(v,bend*Math.sin(Math.PI*t)),[0,(-.014-start[1])*t+.009*Math.sin(Math.PI*t),0])));
        const profile=t=>[.003+w*Math.pow(1-t,1.3),.003+w*.81*Math.pow(1-t,1.4)];
        root(path,profile,r()*TAU,detail,detail?5:1,detail?6:4,piece('bois'+(i+1)%3));}
      // Petits amas de feuilles dans les creux entre racines ; pas de tapis circulaire.
      const count=detail?24:10;const n=saison==='printemps'?Math.ceil(count*.55):saison==='ete'?Math.ceil(count*.68):saison==='hiver'?Math.ceil(count*.84):count;
      for(let i=0;i<n;i++){const r=tir(4,i),a=axes[(i*3+Math.floor(i/7))%7],t=.15+.59*r(),side=r()<.5?-1:1,center=a.path(t),w=a.profile(t)[0],offset=side*(w*.88+.009+.033*r());
        const c=add(center,mul(a.v,offset));c[1]=-.003+.004*r();
        leaf(piece('feuille'+Math.floor(r()*4)),c,r()*TAU,.055+.043*r(),.014+.020*r(),.005+.014*r(),r,detail);}
      return pieces;}
  };
})(globalThis.BITUME=globalThis.BITUME||{});
