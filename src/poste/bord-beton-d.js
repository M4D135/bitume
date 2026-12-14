(function(B){'use strict';B.poste=B.poste||{};
  // Bord extérieur du vibreur : rayon au milieu du béton, longueur d'arc 4 m.
  const NOM='bord-beton-d', R=12.575, L=4, W=.25;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function monde(s,y,w){const a=s/R;return [(R+w)*Math.sin(a),y,(R+w)*Math.cos(a)-R];}
  // Chaque composante est fermée ; moyennes angulaires aux sommets, pli conservé
  // lorsqu'une normale moyenne tomberait derrière une face concave.
  function mesh(p,v,f,assise=false){const ns=v.map(()=>[0,0,0]), fn=[];
    for(const t of f){const n=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=ns.map(unit);f.forEach((t,k)=>p.tri.push([...t.map(i=>v[i]),...t.map(i=>(!assise||((i%8!==0&&i%8!==1)&&Math.abs(fn[k][0])<.90))&&dot(smooth[i],fn[k])>.05?smooth[i]:fn[k])]));}
  function prism(p,top,bot,faces){const n=top.length,f=[];
    for(const [a,b,c] of faces)f.push([a,b,c],[a+n,c+n,b+n]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,i+n,j+n],[i,j+n,j]);}mesh(p,bot.concat(top),f);}
  const saisons={printemps:[[.049,.085,.014],[.092,.133,.026],[.033,.055,.010]],ete:[[.075,.089,.018],[.125,.133,.033],[.043,.061,.012]],automne:[[.075,.068,.017],[.145,.112,.031],[.033,.048,.009]],hiver:[[.092,.073,.035],[.157,.123,.062],[.046,.044,.020]]};
  B.poste[NOM]={placement:{recul:[1.025,1.025],pas:4,souplesse:0,rayon:2.08,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne';
    const tir=(i)=>rng(g^Math.imul(i,0x9e3779b1)),r=tir(1),pieces=[],par=Object.create(null);
    function piece(k,mat,couleur){if(!par[k]){par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];}
    const blanc=piece('peinture',18.125,[.67,.62,.53]),n=loin?6:36,v=[],f=[];
    // Chanfrein arrondi dissymétrique, assise à y=0. Encoches rares aux arêtes.
    for(let i=0;i<=n;i++){const s=-2+L*i/n,bord=i===0||i===n;
      const ond=bord?0:(r()-.5)*.004, e=bord?0:r()<.25?.006+.012*r():.0015*r(), d=bord?0:r()<.17?.004+.009*r():.001*r();
      const profil=[[-W/2,0],[W/2,0],[W/2,.078+ond],[.118-e*.45,.096+ond-e*.30],[.104-e,.104+ond-e*.42],[-.103+d,.101+ond-d*.35],[-.118+d*.4,.089+ond-d*.4],[-W/2,.069+ond]];
      profil.forEach(([w,y])=>v.push(monde(s,y,w)));}
    for(let i=0;i<n;i++)for(let j=0;j<8;j++){const a=i*8+j,b=(i+1)*8+j,c=(i+1)*8+(j+1)%8,d=i*8+(j+1)%8;f.push([a,b,c],[a,c,d]);}
    for(let j=1;j<7;j++)f.push([0,j,j+1],[n*8,n*8+j+1,n*8+j]);mesh(blanc,v,f,true);
    // Coordonnées barycentriques du dessus réel, pas une surface approximative.
    function surf(s,q,dy){const u=Math.max(0,Math.min(n,(s+2)*n/L)),i=Math.min(n-1,Math.floor(u)),t=u-i;
      const a=v[i*8+4],b=v[(i+1)*8+4],c=v[(i+1)*8+5],d=v[i*8+5];
      const p=t+q>=1?add(add(mul(a,1-t),mul(b,t+q-1)),mul(c,1-q)):add(add(mul(a,q),mul(c,t)),mul(d,1-t-q));p[1]+=dy;return p;}
    function plaque(p,xy,faces,relief=.00065){prism(p,xy.map(([s,q])=>surf(s,q,relief)),xy.map(([s,q])=>surf(s,q,-.0025)),faces);}
    // Écailles fines, granulats apparents, salissures non uniformes sur la peinture.
    const rp=tir(2),teintes=[[.56,.51,.43],[.38,.35,.30],[.27,.25,.21]];
    for(let i=0;i<(loin?4:22);i++){const s=-1.87+3.74*rp(),q=i%3===0?.12+.06*rp():i%3===1?.83+.04*rp():.28+.44*rp();
      const rx=.011+.029*rp(),rz=.021+.055*rp(),m=loin?4:5,xy=[],ff=[];
      for(let j=0;j<m;j++){const a=2*Math.PI*j/m,rr=.68+.32*rp();xy.push([s+Math.cos(a)*rx*rr,q+Math.sin(a)*rz*rr]);}
      for(let j=1;j<m-1;j++)ff.push([0,j,j+1]);plaque(piece('ecailles-'+i%3,i%3===0?18.125:23,teintes[i%3]),xy,ff);}
    // Quelques grains de silex visibles dans la peinture amincie, pas de motif périodique.
    if(!loin){const rg=tir(5);for(let i=0;i<8;i++){const s=-1.87+3.74*rg(),q=.065+.86*rg(),a=.002+.004*rg(),b=.009+.012*rg();
      plaque(piece('ecailles-1',23,teintes[1]),[[s-a,q-b*.2],[s+a,q-b],[s+a*.3,q+b]],[[0,1,2]],.00045);}}
    // Pellicule sale côté chaussée : affleurements bas et écailles de chant.
    function chant(s,q,dx){const u=Math.max(0,Math.min(n,(s+2)*n/L)),i=Math.min(n-1,Math.floor(u)),t=u-i;
      const a=v[i*8+7],b=v[(i+1)*8+7],c=v[(i+1)*8],d=v[i*8];
      const p=t+q>=1?add(add(mul(a,1-t),mul(b,t+q-1)),mul(c,1-q)):add(add(mul(a,q),mul(c,t)),mul(d,1-t-q));
      p[0]-=dx*Math.sin(s/R);p[2]-=dx*Math.cos(s/R);return p;}
    const rs=tir(4);
    for(let i=0;i<(loin?2:8);i++){const s=-1.85+3.7*rs(),q=i%3?.18+.12*rs():.69+.06*rs(),rx=.035+.09*rs(),rz=.07+.08*rs(),m=loin?4:5,xy=[],ff=[];
      for(let j=0;j<m;j++){const a=j*Math.PI*2/m,rr=.75+.25*rs();xy.push([s+rx*Math.cos(a)*rr,q+rz*Math.sin(a)*rr]);}
      for(let j=1;j<m-1;j++)ff.push([0,j,j+1]);prism(piece('patine',18.125,[.44,.39,.32]),xy.map(([s,q])=>chant(s,q,.0007)),xy.map(([s,q])=>chant(s,q,-.002)),ff);}
    // Fissures transversales effilées, paroi sombre de moins de 3 mm.
    const rc=tir(3),fiss=piece('fissures',7,[.086,.072,.054]);
    for(let i=0;i<(loin?2:4);i++){const s=-1.46+i*(loin?2.51:.94)+.16*(rc()-.5),m=loin?3:6,a=[],b=[],ff=[];
      for(let j=0;j<m;j++){const t=j/(m-1),q=.035+.93*t,x=s+.035*Math.sin(t*5+i)+.022*(rc()-.5),w=(.00065+.00065*rc())*(.45+.55*Math.sin(Math.PI*t));a.push([x+w,q]);b.push([x-w,q]);}
      for(let j=0;j<m-1;j++){const k=2*m-1-j;ff.push([k,j,j+1],[k,j+1,k-1]);}plaque(fiss,a.concat(b.reverse()),ff,.00085);
      if(!loin&&i%2===0){const u=a[2][0],q=a[2][1],xy=[[u-.00035,q],[u+.00035,q],[u+.027,q+.105],[u+.053,q+.205],[u+.0518,q+.206],[u+.0258,q+.106]];
        plaque(fiss,xy,[[0,1,2],[0,2,5],[5,2,3],[5,3,4]],.0009);}}
    // Herbes en touffes irrégulières depuis l'extérieur, quelques brins retombent
    // vers le béton. LOD conserve les mêmes points d'ancrage et trois teintes.
    for(let i=0;i<(loin?6:12);i++){const h=tir(20+i),s=-1.82+3.64*i/(loin?5:11)+.26*(h()-.5),z=.136+.026*h(),phase=h();
      for(let j=0;j<(loin?2:7);j++){const a=h()*Math.PI*2,ss=s+.095*(h()-.5),zz=z+.018*(h()-.5),ht=(.095+.115*h())*(saison==='hiver'?.76:1),dx=.065*Math.cos(a),dz=j%3===0?.014+.037*Math.sin(a):-.058-.052*h()+.043*Math.sin(a),w=.0022+.0031*h();
        const p=piece('herbe-'+(i+j)%3,27,saisons[saison][(i+j)%3]),root=monde(ss,0,zz),mid=monde(ss+dx*.38,ht*.88,Math.max(.130,zz+dz*.12)),fin=ht*(.85+.22*phase),tip=monde(ss+dx,fin,fin<.113||ht*.88<.104?Math.max(.129,zz+dz):zz+dz),pts=[],fs=[];
        // Base triangulaire et section médiane plus fine ; aucune face double.
        for(let k=0;k<3;k++){const a0=a+k*Math.PI*2/3;pts.push(add(root,[w*Math.cos(a0),0,w*.7*Math.sin(a0)]));}
        if(loin){pts.push(tip);fs.push([0,1,2],[0,3,1],[1,3,2],[2,3,0]);}
        else{for(let k=0;k<3;k++){const a0=a+k*Math.PI*2/3;pts.push(add(mid,[w*.72*Math.cos(a0),0,w*.52*Math.sin(a0)]));}pts.push(tip);fs.push([0,1,2]);for(let k=0;k<3;k++){const l=(k+1)%3;fs.push([k,k+3,l+3],[k,l+3,l],[k+3,6,l+3]);}}
        mesh(p,pts,fs);
      }}return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
