(function(B){'use strict';B.poste=B.poste||{};
  // Boîte-pont longitudinale, x vers le moteur, z vers les roues. Mètres.
  const NOM='boite-arriere-a', TAU=2*Math.PI;
  const P={carter:[1.125,[.202,.185,.153]],nervures:[1.125,[.205,.185,.149]],flasques:[1.125,[.34,.30,.245]],joint:[7,[.034,.028,.022]],boulons:[1.125,[.39,.38,.35]],arbres:[1.125,[.255,.26,.25]],soufflets:[7.25,[.045,.047,.049]],triangles:[17,[.048,.052,.054]],ancrages:[1.125,[.20,.183,.154]],moyeux:[1.125,[.285,.28,.255]],colliers:[1.25,[.31,.32,.32]],bouchons:[1.125,[.40,.29,.13]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const sp=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Surface fermée à anneaux. Les bouchons plans ont leurs propres normales ;
  // les sommets du manteau sont lissés, sauf repli local d'une lèvre très vive.
  function loft(piece,rings,axis){
    const n=rings[0].length,m=rings.length,p=rings.flat(),norm=p.map(()=>[0,0,0]),faces=[];
    const face=(a,b,c)=>{const f=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));faces.push([a,b,c,f]);
      const ids=[a,b,c];for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);norm[i]=add(norm[i],mul(f,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}};
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;face(a,b,b+n);face(a,b+n,a+n);}
    const smooth=norm.map(unit);
    for(const [a,b,c,f] of faces)piece.tri.push([p[a],p[b],p[c],...[a,b,c].map(i=>dot(smooth[i],f)>1e-6?smooth[i]:f)]);
    const center=r=>mul(r.reduce(add,[0,0,0]),1/n),a=center(rings[0]),b=center(rings[m-1]),back=mul(axis,-1);
    for(let i=0;i<n;i++){const j=(i+1)%n;piece.tri.push([a,rings[0][j],rings[0][i],back,back,back],[b,rings[m-1][i],rings[m-1][j],axis,axis,axis]);}
  }
  function tube(piece,a,b,profile,n,power=1,phase=0){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const rings=profile.map(([t,r,s=r])=>Array.from({length:n},(_,i)=>{const q=TAU*i/n+phase;return add(add(a,mul(sub(b,a),t)),add(mul(u,r*sp(Math.cos(q),power)),mul(v,s*sp(Math.sin(q),power))));}));
    loft(piece,rings,w);
  }
  function cyl(piece,a,b,r,n){tube(piece,a,b,[[0,r],[1,r]],n);}
  const carter=[[-.275,.065,.075],[-.263,.083,.086],[-.231,.090,.092],[-.172,.106,.102],[-.105,.125,.129],[-.044,.134,.137],[.038,.128,.132],[.103,.114,.117],[.193,.104,.108],[.241,.118,.123],[.263,.118,.123],[.275,.111,.117]];
  function section(x){for(let i=1;i<carter.length;i++)if(x<=carter[i][0]){const a=carter[i-1],b=carter[i],t=(x-a[0])/(b[0]-a[0]);return [a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];}return carter.at(-1).slice(1);}
  const CY=.143;
  function coque(piece,profil,n,power=.62){loft(piece,profil.map(([x,ry,rz])=>Array.from({length:n},(_,i)=>{const a=TAU*i/n;return [x,CY+ry*sp(Math.cos(a),power),rz*sp(Math.sin(a),power)];})),[1,0,0]);}
  function nervure(piece,angle,xs,n,h){
    const ca=Math.cos(angle),sa=Math.sin(angle),d=[0,ca,sa],t=[0,-sa,ca];
    const rings=xs.map((x,k)=>{const [ry,rz]=section(x),base=[x,CY+ry*sp(ca,.62),rz*sp(sa,.62)],tail=k===0||k===xs.length-1,hh=tail?h*.24:h;
      return Array.from({length:n},(_,i)=>{const a=TAU*i/n;return add(base,add(mul(d,hh*.34+hh*.76*Math.cos(a)-.003),mul(t,.007*Math.sin(a))));});});
    loft(piece,rings,[1,0,0]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.65,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[],par=Object.create(null);
    const piece=k=>{if(!par[k]){const [mat,couleur]=P[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];};
    const n=loin?10:20, profil=loin?[0,2,4,5,8,9,11].map(i=>carter[i]):carter;
    coque(piece('carter'),loin?profil:profil.map((r,i)=>i===0?[-.266,r[1],r[2]]:i===profil.length-1?[.269,r[1],r[2]]:r),n);
    // Semelle de vidange moulée, fond réellement à y=0.
    tube(piece('carter'),[-.058,0,0],[-.058,.026,0],loin?[[0,.079,.132],[1,.09,.145]]:[[0,.077,.13],[.15,.087,.141],[.78,.09,.145],[1,.084,.137]],loin?8:16,.55);
    // Nervures longitudinales à extrémités noyées dans le moulage.
    const angles=loin?[-1.28,-.45,.45,1.28]:[-2.25,-1.69,-1.13,-.57,0,.57,1.13,1.69,2.25];
    for(const a of angles)nervure(piece('nervures'),a,loin?[-.215,-.052,.208]:[-.226,-.13,-.044,.103,.232],loin?4:6,.013);
    if(!loin){
      // Plans de joint et brides usinées, sans extension hors de la cote 550 mm.
      coque(piece('flasques'),[[.239,.119,.124],[.244,.125,.13],[.263,.125,.13],[.271,.119,.124]],24);
      coque(piece('joint'),[[.237,.119,.124],[.240,.119,.124]],24);
      coque(piece('flasques'),[[-.270,.074,.083],[-.268,.079,.087],[-.265,.079,.087],[-.263,.078,.086]],16);
      tube(piece('flasques'),[-.271,CY,0],[-.275,CY,0],[[0,.049],[.48,.047],[1,.041]],16);
      // Vis de la cloche moteur : têtes hexagonales séparées du plan de joint.
      const bolt=(a,b,r)=>{const q=(g%360)*Math.PI/180;tube(piece('boulons'),a,b,[[0,r],[.70,r],[1,r*.84]],6,1,q);};
      for(let i=0;i<10;i++){const a=TAU*(i+.5)/10,y=CY+.109*sp(Math.cos(a),.62),z=.115*sp(Math.sin(a),.62);bolt([.270,y,z],[.275,y,z],.007);}
      for(let i=0;i<8;i++){const a=TAU*i/8,y=CY+.073*Math.cos(a),z=.080*Math.sin(a);bolt([-.270,y,z],[-.275,y,z],.0058);}
      // Vis de vidange couleur bronze, sur le flanc inférieur et accessibles.
      cyl(piece('bouchons'),[.018,.268,0],[.018,.293,0],.011,6);
      tube(piece('bouchons'),[-.105,.034,.084],[-.105,.034,.096],[[0,.012],[.25,.012],[1,.010]],6,1,(g%6)*.14);
    }
    for(const s of [-1,1]){
      const cx=-.070, y=.149;
      const a=[cx,y,s*.091],b=[cx,y,s*.191];
      tube(piece('flasques'),a,b,loin?[[0,.079],[.60,.064],[1,.035]]:[[0,.076],[.24,.080],[.39,.080],[.50,.064],[.73,.062],[.87,.041],[1,.038]],loin?8:14);
      // Les tulipes de cardan et les soufflets coniques à plis indépendants.
      const z1=s*.183,z2=s*.268,z3=s*.468;
      tube(piece('soufflets'),[cx,y,z1],[cx,y-.009,z2],loin?[[0,.038],[.28,.042],[1,.017]]:[[0,.036],[.07,.039],[.16,.031],[.27,.041],[.37,.029],[.48,.036],[.58,.024],[.69,.029],[.80,.019],[.91,.023],[1,.015]],loin?8:12);
      cyl(piece('arbres'),[cx,y-.009,z2],[cx-.013,y-.028,z3],.014,loin?6:10);
      if(!loin){
        tube(piece('colliers'),[cx,y,s*.185],[cx,y,s*.195],[[0,.038],[1,.038]],16);
        tube(piece('colliers'),[cx,y-.009,s*.258],[cx,y-.009,s*.268],[[0,.019],[1,.019]],12);
        for(let i=0;i<5;i++){const a=TAU*i/5,px=cx+.052*Math.cos(a),py=y+.052*Math.sin(a);tube(piece('boulons'),[px,py,s*.145],[px,py,s*.154],[[0,.0057],[1,.0052]],6,1,(g%360)*Math.PI/180);}
      }
      // Porte-moyeu et quatre points d'ancrage : deux triangles superposés.
      const hx=cx-.014,hz=s*.505;
      tube(piece('moyeux'),[hx,.121,s*.462],[hx,.121,s*(loin?.532:.531)],loin?[[0,.035],[.45,.045],[1,.032]]:[[0,.029],[.14,.041],[.65,.046],[.86,.039],[1,.033]],loin?8:16);
      if(!loin)cyl(piece('joint'),[hx,.121,s*.530],[hx,.121,s*.532],.016,6);
      tube(piece('moyeux'),[hx,.051,s*.496],[hx+.012,.191,s*.486],loin?[[0,.016,.013],[1,.016,.013]]:[[0,.015,.013],[.26,.023,.016],[.70,.022,.016],[1,.014,.012]],loin?6:10,.72);
      for(const haut of [false,true]){
        const py=haut?.218:.064,oy=haut?.191:.051,inner=s*(haut?.113:.125),outer=s*(haut?.486:.499);
        const apex=[hx+(haut?.012:0),oy,outer];
        for(const x of [-.205,.125]){
          const start=[x,py,inner];
          if(!loin||haut)tube(piece('ancrages'),[x,py+(haut?-.025:.021),s*.055],start,[[0,.026,.017],[1,.017,.013]],loin?4:6,.68);
          tube(piece('triangles'),start,apex,loin?[[0,.010,.008],[1,.010,.008]]:[[0,.014,.010],[.18,.010,.007],[.85,.010,.007],[1,.013,.010]],loin?5:8);
          if(!loin){const ey=py+(haut?.008:-.006);tube(piece('ancrages'),[x-.014,ey,inner],[x+.014,ey,inner],[[0,.018],[.25,.020],[1,.018]],8,.72);cyl(piece('boulons'),[x-.018,ey,inner],[x+.018,ey,inner],.007,6);}
        }
        if(!loin)tube(piece('moyeux'),[apex[0],oy-.016,outer],[apex[0],oy+.015,outer],[[0,.013],[.50,.018],[1,.012]],8);
      }
      if(!loin){
        // Bielle de pincement, distincte des bras inférieurs et des arbres.
        cyl(piece('triangles'),[-.239,.115,s*.097],[hx-.049,.108,s*.487],.007,10);
        tube(piece('ancrages'),[-.24,.115,s*.086],[-.24,.115,s*.117],[[0,.016],[1,.016]],10);
      }
    }
    // Les saisons et le vent ne modifient pas un assemblage métallique.
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
