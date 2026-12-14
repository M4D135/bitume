(function(B){'use strict';B.poste=B.poste||{};
  // Transaxle de monoplace : x avant, y haut, z droite. Magnésium moulé,
  // portées reprises à l'outil, croisillons de fixation et salissures localisées.
  const NOM='boite-arriere-d', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function rng(g){let s=5381;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string')for(let i=0;i<g.length;i++)s=Math.imul(s,33)^g.charCodeAt(i);
    return ()=>{s=(s+0x6d2b79f5)|0;let z=Math.imul(s^s>>>15,1|s);z^=z+Math.imul(z^z>>>7,61|z);return ((z^z>>>14)>>>0)/4294967296;};}
  // Lissage angulaire à plis conservés : les flancs d'un congé partagent leurs
  // normales ; une face usinée reste plane. Les triangles suivent le contour CCW.
  function mesh(p,V,F){const N=F.map(f=>unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]]))));
    const adj=V.map(()=>[]);F.forEach((f,i)=>f.forEach(j=>adj[j].push(i)));
    F.forEach((f,i)=>{const ns=f.map(j=>unit(adj[j].reduce((a,k)=>dot(N[i],N[k])>.53?add(a,N[k]):a,[0,0,0])));
      p.tri.push([V[f[0]],V[f[1]],V[f[2]],...ns]);});}
  function loft(p,rings){const n=rings[0].length,V=rings.flat(),F=[];
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){let a=k*n+j,b=k*n+(j+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++){let k=(rings.length-1)*n;F.push([0,j+1,j],[k,k+j,k+j+1]);}mesh(p,V,F);}
  function frame(a,b){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w));return [u,cross(w,u)];}
  function tube(p,a,b,profile,n,phase=0){const [u,v]=frame(a,b);loft(p,profile.map(([t,r,rr])=>Array.from({length:n},(_,i)=>{let q=T*i/n+phase;return add(mix(a,b,t),add(mul(u,r*Math.cos(q)),mul(v,(rr??r)*Math.sin(q))));})));}
  function cyl(p,a,b,r,n,r2=r){tube(p,a,b,[[0,r],[1,r2]],n);}
  function box(p,c,s){const [x,y,z]=s.map(v=>v/2);loft(p,[-x,x].map(d=>[[-y,-z],[y,-z],[y,z],[-y,z]].map(([h,k])=>add(c,[d,h,k]))));}
  const signpow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
  // [x, centreY, demi-hauteur, demi-largeur], section à angles adoucis.
  const corps=[[-.171,.170,.111,.108],[-.158,.170,.129,.126],[-.119,.162,.148,.150],[-.055,.160,.160,.163],[.025,.160,.160,.158],[.112,.173,.151,.146],[.192,.191,.135,.137],[.228,.197,.133,.140]];
  function contour(s,a,e=0){return [s[0],s[1]+(s[2]+e)*signpow(Math.cos(a),.63),(s[3]+e)*signpow(Math.sin(a),.63)];}
  function coque(p,prof,n){loft(p,prof.map(s=>Array.from({length:n},(_,j)=>contour(s,T*j/n))));}
  function nervure(p,prof,a,w,h){loft(p,prof.map((s,k)=>{let e=k===0||k===prof.length-1?h*.30:h;return [contour(s,a-w,-.005),contour(s,a-w*.58,e),contour(s,a+w*.58,e),contour(s,a+w,-.005)];}));}
  // Position exacte sur les deux triangles de la peau, pas sur une ellipse
  // idéale : les incrustations restent collées même au niveau distant.
  function peau(prof,n,x,a){let k=0;while(k<prof.length-2&&x>prof[k+1][0])k++;
    const u=(x-prof[k][0])/(prof[k+1][0]-prof[k][0]),q=((a%T+T)%T)*n/T,j=Math.floor(q),v=q-j;
    const A=contour(prof[k],T*j/n),B=contour(prof[k],T*((j+1)%n)/n),C=contour(prof[k+1],T*((j+1)%n)/n),D=contour(prof[k+1],T*j/n);
    return v>=u?add(add(mul(A,1-v),mul(B,v-u)),mul(C,u)):add(add(mul(A,1-u),mul(C,v)),mul(D,u-v));}
  function trace(p,prof,n,x,a,l,w,h){loft(p,[[x-l*.5,.35],[x,.90],[x+l*.5,.45]].map(([xx,m])=>{
    const v=(ang,e)=>add(peau(prof,n,xx,ang),[0,e*Math.cos(ang),e*Math.sin(ang)]);
    return [v(a-w*m,-.0012),v(a-w*m*.75,h),v(a+w*m*.75,h),v(a+w*m,-.0012)];}));}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.2,souplesse:0,rayon:.46,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===1,r=rng(o.graine),pieces=[];
    function p(n,mat,couleur){const x={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};pieces.push(x);return x;}
    const cast=p('carter-magnesium',17,[.155,.145,.119]),cover=p('couvercle',17,[.115,.106,.088]),
      mach=p('portees-usinees',1.125,[.32,.30,.26]),bolts=p('boulonnerie',1.125,[.23,.225,.21]),
      shaft=p('cardans',1.125,[.128,.128,.116]),rub=p('soufflets',7.25,[.034,.036,.035]),
      arms=p('triangles',17,[.036,.039,.037]),joints=p('rotules',1.125,[.19,.18,.15]),
      dirt=p('patine',18.125,[.083,.062,.041]),
      chips=p('frottements',1.125,[.25,.236,.205]);
    const n=L?8:32;
    const peauCorps=L?corps.filter((_,i)=>[0,2,3,4,6,7].includes(i)):corps;
    coque(cast,peauCorps,n);
    // Couvercle arrière étagé, asymétrie verticale propre au différentiel.
    coque(cover,L?[[-.272,.171,.074,.081],[-.250,.170,.124,.130],[-.172,.170,.125,.129]]:
      [[-.272,.171,.074,.081],[-.269,.171,.083,.090],[-.258,.170,.086,.093],[-.250,.170,.124,.130],[-.239,.170,.125,.131],[-.172,.170,.129,.132]],n);
    // Nervures du couvercle, quatre bossages radiaux autour du bouchon central.
    if(!L)for(const a of [.0,T/4,T/2,3*T/4]){
      const d=[0,Math.cos(a),Math.sin(a)],v=[0,-Math.sin(a),Math.cos(a)];
      const c=[-.252,.170,0];
      loft(cover,[[-.018,.006,.056,.104], [.009,.013,.046,.117]].map(([x,w,ri,ro])=>
        [[ri,-w],[ro,-w],[ro,w],[ri,w]].map(([t,k])=>add(add(add(c,[x,0,0]),mul(d,t)),mul(v,k)))));
    }
    cyl(bolts,[-.275,.170,0],[-.268,.170,0],L?.014:.013,L?4:6);
    coque(mach,L?[[.224,.197,.137,.144],[.268,.197,.144,.151]]:
      [[.224,.197,.137,.144],[.231,.197,.146,.153],[.257,.197,.146,.153],[.268,.197,.142,.149]],n);
    coque(mach,[[-.183,.170,.132,.136],[-.174,.170,.132,.136]],n);
    // Ailettes axiales, fines à leur sommet, raccordées aux bossages du moulage.
    const angles=L?[.60,1.58,4.70,5.68]:[.40,.91,1.42,1.93,2.38,3.90,4.35,4.86,5.37,5.88];
    const rp=L?[corps[1],corps[3],corps[6]]:[corps[1],corps[2],corps[3],corps[5],corps[6]];
    angles.forEach(a=>nervure(cast,rp,a,L?.13:.076,L?.012:.016));
    // Bossages de sortie, cardans et soufflets repliés ; les demi-arbres suivent z.
    for(const s of [-1,1]){
      const a=[-.071,.163,s*.124],b=[-.071,.163,s*.206],c=[-.071,.163,s*.435];
      tube(mach,a,b,L?[[0,.079],[1,.062]]:[[0,.081],[.15,.084],[.28,.071],[.77,.071],[1,.060]],L?8:16);
      cyl(shaft,b,c,.023,L?5:12);
      const bootA=[-.071,.163,s*.195],bootB=[-.071,.163,s*.273];
      const prof=L?[[0,.055],[.54,.044],[1,.025]]:[[0,.054],[.11,.054],[.23,.043],[.34,.052],[.44,.037],[.56,.045],[.69,.031],[.80,.036],[.91,.026],[1,.026]];
      tube(rub,bootA,bootB,prof,L?6:16);
      if(!L){for(const [z,d] of [[.196,.055],[.271,.027]])cyl(mach,[-.071,.163,s*(z-.0025)],[-.071,.163,s*(z+.0025)],d,12);}
      // Porte-moyeu et ancrages triangulés : deux bras par étage, pas de roue incluse.
      cyl(joints,[-.071,.087,s*.416],[-.071,.241,s*.416],L?.018:.016,L?5:10);
      cyl(joints,[-.071,.163,s*.417],[-.071,.163,s*.447],.041,L?6:16);
      for(const [y,ys,xfront,xrear] of [[.086,.096,.125,-.205],[.264,.232,.115,-.208]]){
        const apex=[-.071,ys,s*.416];
        for(const x of [xfront,xrear]){const anchor=[x,y,s*.119];
          cyl(arms,anchor,apex,L?.013:.011,L?3:9);
          if(!L){cyl(joints,[x,y,s*.060],[x,y,s*.151],.022,10);cyl(bolts,[x-.012,y,s*.145],[x+.012,y,s*.145],.010,6);}
        }
        if(!L){cyl(joints,add(apex,[0,-.013,0]),add(apex,[0,.013,0]),.019,12);cyl(bolts,add(apex,[0,.012,0]),add(apex,[0,.023,0]),.011,6);}
      }
      if(!L){cyl(arms,[-.137,.275,s*.133],[-.103,.091,s*.388],.009,8);}
    }
    // Boulons sur les plans de joint : rondelles à tête hexagonale, pas de marquage.
    for(const [x,y,ry,rz,dir] of [[.268,.197,.132,.139,1],[-.250,.170,.105,.110,-1]]){
      const nb=L?4:12;
      for(let j=0;j<nb;j++){let a=T*(j+.5)/nb,cy=y+ry*signpow(Math.cos(a),.63),cz=rz*signpow(Math.sin(a),.63);
        if(!L)cyl(mach,[x-dir*.002,cy,cz],[x+dir*.002,cy,cz],.009,6);
        cyl(bolts,[x,cy,cz],[x+dir*.007,cy,cz],L?.009:.0067,L?3:6);}
    }
    if(!L){ // Vis latérales de vidange, mise à l'air et petites têtes d'assemblage.
      cyl(mach,[-.105,.297,0],[-.105,.315,0],.017,16);cyl(bolts,[-.105,.314,0],[-.105,.324,0],.012,6);
      for(const s of [-1,1])for(const x of [-.136,.067,.179])cyl(bolts,[x,.138,s*.132],[x,.138,s*.166],.009,6);
    }
    // Poussière et frottements localisés dans les creux du moulage. Leur
    // faible relief épouse exactement la triangulation, sans bruit uniforme.
    for(let i=0;i<(L?2:16);i++){
      const a=(r()<.5?1:-1)*(1.12+r()*1.04),x=-.097+.205*r();
      trace(dirt,peauCorps,n,x,a,.013+.021*r(),.022+.021*r(),.00065);
    }
    for(let i=0;i<(L?1:7);i++){
      const a=(r()<.5?1:-1)*(.18+r()*1.16),x=-.083+.232*r();
      trace(chips,peauCorps,n,x,a,.009+.019*r(),.008+.012*r(),.00045);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
