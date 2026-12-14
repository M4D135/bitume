(function(B){'use strict';B.poste=B.poste||{};
  // Chandelle de feuillu, bois délavé par la pluie, sans feuilles vivantes hors lierre.
  const T=2*Math.PI, A=(a,b)=>a.map((v,i)=>v+b[i]), S=(a,b)=>a.map((v,i)=>v-b[i]),
    M=(a,s)=>a.map(v=>v*s), D=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),
    C=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    U=a=>M(a,1/Math.hypot(...a)), L=(a,b,t)=>A(a,M(S(b,a),t)),
    pol=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 89;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  const palette={tronc:[26,[.33,.325,.31]],'tronc-argent':[26,[.40,.395,.37]],'tronc-gris':[26,[.245,.23,.213]],
    branches:[26,[.305,.294,.272]], cassures:[26,[.41,.365,.282]], coeur:[26,[.045,.032,.024]],
    fissures:[26,[.085,.072,.062]], lichen:[18.125,[.25,.285,.20]],
    'lierre-tiges':[26,[.078,.054,.03]], 'lierre-sombre':[27,[.034,.073,.023]],
    'lierre-clair':[27,[.064,.115,.035]], 'lierre-jeune':[27,[.112,.16,.045]]};
  B.poste['arbre-mort']={placement:{recul:[4,16],pas:18,souplesse:.025,rayon:5.2,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, n=o.niveau===2?2:o.niveau===1?1:0,
      saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne',
      vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0,
      g=seed(o.graine), tir=(f,i=0)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)),
      p=Object.create(null), pieces=[];
    const piece=k=>{if(!p[k]){const [mat,col]=palette[k], couleur=col.slice();
      if(k.startsWith('lierre-')&&mat===27){const teinte={printemps:[.94,1.14,.86],ete:[.92,1.02,.91],automne:[1.07,.91,.85],hiver:[1.1,.72,.91]}[saison];
        for(let i=0;i<3;i++)couleur[i]*=teinte[i];}
      p[k]={nom:'poste-arbre-mort-'+k,tri:[],mat,couleur,groupe:'arbre-mort'};pieces.push(p[k]);}return p[k];};
    // Normales partagées entre teintes d'un même volume, plis francs aux cassures.
    function mesh(v,f){const sums=v.map(()=>[0,0,0]), normals=[];
      for(const [a,b,c,k,hard] of f){const face=U(C(S(v[b],v[a]),S(v[c],v[a])));normals.push(face);
        if(!hard)for(const [i,j,l] of [[a,b,c],[b,c,a],[c,a,b]]){const x=S(v[j],v[i]),y=S(v[l],v[i]);
          sums[i]=A(sums[i],M(face,Math.atan2(Math.hypot(...C(x,y)),D(x,y))));}}
      const sm=sums.map(a=>Math.hypot(...a)>1e-10?U(a):[0,1,0]);
      f.forEach(([a,b,c,k,hard],i)=>{const nn=normals[i],norm=j=>!hard&&D(sm[j],nn)>.04?sm[j]:nn;
        piece(k).tri.push([v[a],v[b],v[c],norm(a),norm(b),norm(c)]);});}
    const r=tir(1), phase=r()*T, incl=.75+r()*.45, bend=r()*T;
    const centre=y=>[incl*(.063*y+.31*Math.sin(y*.51+phase)-.31*Math.sin(phase))*Math.cos(bend),y,
      incl*(.048*y+.24*Math.sin(y*.69+phase)-.24*Math.sin(phase))*Math.sin(bend+.65)];
    function rayon(y,a){const t=y/11, base=.43*(1-t)**.72+.17+.23*Math.exp(-y*1.7);
      return base*(1+(.09+.08*Math.exp(-y))*Math.sin(5*a+phase+y*.14)+.064*Math.cos(9*a-y*.27)+
        (n===0?.045*Math.sin(21*a+Math.sin(y*.7)*1.3+phase)+.022*Math.sin(13*a+y*4.5):0));}
    const peau=(y,a,d=0)=>A(centre(y),pol(a,rayon(y,a)+d,0));
    // Cylindre irrégulier à sections horizontales. Les trous sont des cavités réelles.
    const H=[44,16,7][n], N=[44,18,8][n], v=[],f=[], trous=[];
    for(let i=0;i<=H;i++)for(let j=0;j<N;j++){
      const a=phase+j*T/N, y=i===H?(j===0?11:10.72+.17*Math.sin(5*a+phase)+.08*Math.cos(9*a)):i/H*10.67;
      v.push(peau(y,a));}
    const idx=(i,j)=>i*N+(j%N+N)%N;
    if(n<2)for(let k=0;k<(n===0?4:2);k++){
      const q=tir(2,k), i=Math.floor(H*(.23+.143*k)), j=Math.floor(N*((k*.31+.06*q()+.05)%1)),
        w=n===0?3:2,h=n===0?2:1;
      trous.push({i,j,w,h});}
    const skip=(i,j)=>trous.some(t=>i>=t.i&&i<t.i+t.h&&((j-t.j+N)%N)<t.w);
    // Avec y vertical, angle croissant vu de dessus : ordre inversé sur les flancs.
    for(let i=0;i<H;i++)for(let j=0;j<N;j++)if(!skip(i,j)){
      const a=idx(i,j),b=idx(i,j+1),c=idx(i+1,j+1),d=idx(i+1,j);
      const t=Math.sin(j*2.7+phase+1.15*Math.sin(i*.27+j*.18))+ .66*Math.cos(j*.81+i*.44),
        k=n===2?'tronc':t>.74?'tronc-argent':t<-.83?'tronc-gris':'tronc';
      f.push([a,c,b,k],[a,d,c,k]);}
    const pied=v.length;v.push(centre(0));const sommet=v.length;v.push(A(centre(10.73),pol(phase+.3,.018,0)));
    for(let j=0;j<N;j++){f.push([pied,idx(0,j),idx(0,j+1),'tronc',true]);
      f.push([sommet,idx(H,j+1),idx(H,j),'cassures',true]);}
    for(const t of trous){const {i,j,w,h}=t, bord=[];
      for(let x=0;x<w;x++)bord.push([i,j+x]);for(let y=0;y<h;y++)bord.push([i+y,j+w]);
      for(let x=w;x>0;x--)bord.push([i+h,j+x]);for(let y=h;y>0;y--)bord.push([i+y,j]);
      const ac=phase+(j+w*.5)*T/N,yc=(i+h*.5)/H*10.67, amax=w*.5*T/N*.84,ymax=h*.5/H*10.67*.88,
        ext=bord.map(([y,x])=>idx(y,x)), inner=[],deep=[];
      for(const [y,x] of bord){const dx=(x-j-w*.5)/(w*.5),dy=(y-i-h*.5)/(h*.5),phi=Math.atan2(dy,dx);
        inner.push(v.length);v.push(peau(yc+ymax*Math.sin(phi),ac+amax*Math.cos(phi),-.012));
        deep.push(v.length);v.push(peau(yc+ymax*.60*Math.sin(phi),ac+amax*.60*Math.cos(phi),-rayon(yc,ac)*.62));}
      const c=v.length;v.push(peau(yc,ac,-rayon(yc,ac)*.80));
      for(let j=0;j<ext.length;j++){const k=(j+1)%ext.length;
        for(const [a,b,col] of [[ext,inner,'tronc'],[inner,deep,'coeur']])f.push([a[j],b[k],a[k],col],[a[j],b[j],b[k],col]);
        f.push([deep[j],c,deep[k],'coeur']);}}
    mesh(v,f);
    // Tubes à repère local, extrémités ébréchées et coeur de bois visible.
    function tube(path,rad,nc,k,rag=0,tip=k,angle=0){const v=[],f=[];
      for(let i=0;i<path.length;i++){
        const w=U(S(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)])),
          u=U(C(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w)), vv=C(w,u);
        for(let j=0;j<nc;j++){const a=j*T/nc+angle,rr=rad[i]*(1+.09*Math.sin(3*a+i*.6)),
          dent=i===path.length-1?rag*(.45*Math.sin(3*a+angle)+.55*Math.cos(5*a)):0;
          v.push(A(A(path[i],A(M(u,Math.cos(a)*rr),M(vv,Math.sin(a)*rr))),M(w,dent)));}}
      const last=(path.length-1)*nc;
      for(let i=0;i<path.length-1;i++)for(let j=0;j<nc;j++){
        const a=i*nc+j,b=i*nc+(j+1)%nc,c=b+nc,d=a+nc;const col=k==='branches'&&n===0?(Math.sin(j*2.2+angle+.9*i)> .83?'tronc-argent':Math.sin(j*2.2+angle+.9*i)<-.88?'tronc-gris':k):k;f.push([a,b,c,col],[a,c,d,col]);}
      const a=v.length;v.push(path[0]);const b=v.length;v.push(path[path.length-1]);
      for(let j=0;j<nc;j++){const z=(j+1)%nc;f.push([a,z,j,k,true],[b,last+j,last+z,tip,true]);}mesh(v,f);}
    // Racines apparentes, aplaties au sol ; prolongement des contreforts du tronc.
    for(let i=0;i<[8,5,3][n];i++){const q=tir(3,i),a=phase+i*2.39996, l=1.05+q()*.66;
      tube([pol(a,.34,.60),pol(a,.66,.29),pol(a,l*.84,.11),pol(a,l,.047)], [.21,.17,.07,.025],[9,6,4][n],'tronc-gris',0,'tronc-gris',a);}
    // Architecture de branches conservée entre LOD. Extrémités non symétriques.
    for(const i of (n===0?[0,1,2,3,4,5,6,7,8,9,10]:n===1?[0,1,2,3,4,5,6,8,10]:[0,2,5,8,10])){
      const q=tir(4,i), h=3.15+i*.55+q()*.56,a=phase+i*2.399963+q()*.4,
        len=(3.45-.16*i)*(.65+.48*q())*(i===3||i===8?.50:1), rise=Math.min(10.40-h,-.38+2.10*q()), r0=(.28-.011*i)*(.86+.32*q()),
        base=A(centre(h),pol(a,rayon(h,a)*.57,0)),
        pts=[base,A(base,pol(a,len*.32,.32)),A(base,pol(a+.18,len*.69,rise*.42+.16)),A(base,pol(a+.05,len,rise))];
      const chemin=n===2?pts:[pts[0],L(pts[0],pts[1],.78),L(pts[1],pts[2],.22),pts[2],pts[3]];
      tube(chemin,n===2?[r0,r0*.82,r0*.64,r0*.39]:[r0,r0*.86,r0*.79,r0*.64,r0*.39],[12,7,5][n],'branches',n===2?.025:.075,'cassures',a);
      if(n<2)for(let j=0;j<(n===0?3:1);j++){
        const t=.24+j*.26, ix=Math.min(2,Math.floor(t*3)),z=L(pts[ix],pts[ix+1],t*3-ix),
          az=a+(j%2?-.88:.82)+q()*.3, ll=(.45+q()*1.04)*(1-i*.035), hh=Math.min(10.64-z[1],.12+q()*.94),
          end=A(z,pol(az,ll,hh));
        tube([z,L(z,end,.53),end],[r0*.47,r0*.29,r0*.16],[7,5][n],'branches',.035,'cassures',az);
        if(n===0&&j<2){const u=L(z,end,.57),tip=A(u,pol(az+1.2,.35+q()*.35,Math.min(10.75-u[1],.27+q()*.23)));
          tube([u,L(u,tip,.52),tip],[.036,.022,.014],5,'branches',.023,'cassures',az);}}
    }
    // Fentes longitudinales, petites lames d'écorce en relief et lichens irréguliers.
    if(n===0)for(let i=0;i<49;i++){const q=tir(5,i),a=q()*T,y=.25+q()*9.35,l=.26+q()*Math.min(1.05,10.48-y),
      rr=.006+q()*.013, b=a+.07*(q()-.5),k=i%5===0?'tronc-argent':'fissures';
      tube([peau(y,a,.002),peau(y+l*.42,b,.008),peau(y+l,b+.035,.002)],[rr*.5,rr,rr*.37],4,k,0,k,a);}
    if(n<2)for(let i=0;i<[44,10][n];i++){const q=tir(6,i),a=q()*T,y=.18+q()*6.6,rr=.026+q()*.066,
      c=peau(y,a,.008),u=pol(a+Math.PI/2,1,0),w=[0,1,0],out=pol(a,1,0),v=[A(c,M(out,.009)),S(c,M(out,.009))],f=[];
      for(let j=0;j<6;j++){const t=j*T/6,r=rr*(.7+.3*q());v.push(A(c,A(M(u,r*Math.cos(t)),M(w,r*Math.sin(t)))));}
      // u × w = -out : inverser la couronne.
      for(let j=0;j<6;j++){const a=2+j,b=2+(j+1)%6;f.push([0,b,a,'lichen'],[1,a,b,'lichen']);}mesh(v,f);}
    // Lierre persistant, feuilles lobées et nervure bombée, en bouquets sur les tiges.
    function feuille(c,a,len,k,q){const out=pol(a,1,0),right=pol(a-Math.PI/2,1,0),up=U(A([0,1,0],M(out,.25+q()*.35))),
      u=U(A(M(right,.88),M(up,.46*(q()-.5)))),w=U(C(out,u));
      // u × w = out ; forme cordée, sommet orienté vers le haut et l'extérieur.
      const shape=n===2?[[0,1],[-.65,-.35],[0,-.17],[.65,-.35]]:n===1?[[0,1],[-.38,.35],[-.75,.4],[-.57,-.44],[0,-.28],[.57,-.44],[.75,.4],[.38,.35]]:
        [[0,1],[-.27,.47],[-.77,.57],[-.57,.14],[-.76,-.38],[-.26,-.53],[0,-.28],[.26,-.53],[.76,-.38],[.57,.14],[.77,.57],[.27,.47]],
        v=[A(c,M(out,len*.105)),S(c,M(out,len*.035))],f=[];
      for(const [x,y] of shape)v.push(A(c,A(M(u,x*len*.62),M(w,y*len*.67))));
      for(let j=0;j<shape.length;j++){const a=2+j,b=2+(j+1)%shape.length;f.push([0,a,b,k],[1,b,a,k]);}mesh(v,f);}
    for(let i=0;i<[13,9,4][n];i++){
      const q=tir(7,i),a=phase+i*2.399963,h=.42+q()*1.65,rad=.026+q()*.025;
      const pt=t=>peau(.12+h*t,a+.32*Math.sin(t*5+i)+vent*.018*t,.017+rad*Math.sin(t*Math.PI));
      if(n<2)tube([pt(0),pt(.33),pt(.66),pt(1)],[.018,.012,.008,.004],[5,4][n],'lierre-tiges');
      const count=[10,5,2][n];for(let j=0;j<count;j++){
        const t=n===2?(.10+j*.24):(j+.55)/count,az=a+.32*Math.sin(t*5+i)+(j%2?.13:-.13),len=(.18+q()*.09)*(n===2?2.1:1),
          pos=A(pt(t),pol(az,n===2?.095+q()*.04:.019+q()*.023,0)),k=j%5===0?'lierre-jeune':(j+i)%3?'lierre-sombre':'lierre-clair';
        feuille(pos,az,len,k,q);}}
    // Bouquets rampants au collet, plus serrés qu'en haut des tiges grimpantes.
    if(n<2)for(let i=0;i<[18,4][n];i++){const q=tir(8,i),a=phase+i*2.399963, y=.22+.25*q(),
      pos=peau(y,a,.055+.055*q()), k=i%4?'lierre-clair':'lierre-jeune';
      feuille(pos,a,.20+.11*q(),k,q);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
