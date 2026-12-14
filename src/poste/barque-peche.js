(function(B){'use strict';
  B.poste=B.poste||{};
  // Barque de pêche côtière à clins, tirée au sec. Mètres, x vers l'étrave.
  const P={carene:[17,[.215,.046,.026]],bleu:[17,[.032,.155,.187]],bleupale:[17,[.067,.215,.242]],
    ivoire:[17,[.58,.53,.40]],interieur:[26,[.193,.104,.052]],bois:[26,[.34,.213,.106]],
    vieux:[26,[.125,.081,.047]],fer:[7,[.075,.071,.061]],filet:[29.125,[.105,.171,.118]],
    corde:[29.125,[.30,.218,.115]],flotteur:[7.375,[.63,.19,.037]],casier:[26,[.255,.16,.083]],
    ecailles:[26,[.47,.36,.225]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}return 135;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const profil=[[-2.50,.65,.25,.99],[-2.12,.84,.13,.98],[-1.40,.95,.065,1.00],[-.50,.99,.045,1.02],[.45,.95,.055,1.06],[1.27,.79,.12,1.13],[1.91,.54,.24,1.23],[2.39,.24,.43,1.36],[2.64,.045,.67,1.43]];
  function section(x){let i=0;while(i<profil.length-2&&x>profil[i+1][0])i++;const a=profil[i],b=profil[i+1],l=profil[Math.max(0,i-1)],r=profil[Math.min(profil.length-1,i+2)],d=b[0]-a[0],t=(x-a[0])/d;
    return [x,...[1,2,3].map(k=>{const m=(b[k]-l[k])/(b[0]-l[0]),n=(r[k]-a[k])/(r[0]-a[0]);return (2*t*t*t-3*t*t+1)*a[k]+(t*t*t-2*t*t+t)*d*m+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*d*n;})];}
  function bord(x,t,interne){const [,w,k,h]=section(x),a=t*Math.PI/2;
    const z=w*Math.sin(a),y=k+(h-k)*(1-Math.pow(Math.max(0,Math.cos(a)),.85));
    return [x,y+(interne?.052:0),z*(interne?.92:1)];}
  function normaleBord(x,t,interne){const u=sub(bord(Math.min(2.64,x+.003),t,interne),bord(Math.max(-2.5,x-.003),t,interne)),v=sub(bord(x,Math.min(1,t+.003),interne),bord(x,Math.max(-1,t-.003),interne));return mul(unit(cross(u,v)),interne?-1:1);}
  function mesh(p,v,f,lisse=true){
    // Orientation globale par volume signé : aussi valable pour les clins concaves.
    let vol=0;const o=v[0];for(const [a,b,c] of f)vol+=dot(sub(v[a],o),cross(sub(v[b],o),sub(v[c],o)));
    if(vol<0)f=f.map(([a,b,c])=>[a,c,b]);
    const ns=v.map(()=>[0,0,0]), normals=f.map(([a,b,c])=>unit(cross(sub(v[b],v[a]),sub(v[c],v[a]))));
    f.forEach((face,i)=>face.forEach((a,j)=>{const u=sub(v[face[(j+1)%3]],v[a]),w=sub(v[face[(j+2)%3]],v[a]);ns[a]=add(ns[a],mul(normals[i],Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}));
    f.forEach((face,i)=>{const n=normals[i],smooth=a=>{const m=ns[a],len=Math.hypot(...m);return lisse&&len>1e-10&&dot(m,n)/len>.12?mul(m,1/len):n;};p.tri.push([...face.map(a=>v[a]),...face.map(smooth)]);});
  }
  function loft(p,rings,lisse=true){const n=rings[0].length,m=rings.length,v=rings.flat(),f=[];
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[(m-1)*n,(m-1)*n+j,(m-1)*n+j+1]);mesh(p,v,f,lisse);}
  function box(p,c,s){const [x,y,z]=c,[a,b,d]=mul(s,.5);loft(p,[-1,1].map(q=>[[x+q*a,y-b,z-d],[x+q*a,y+b,z-d],[x+q*a,y+b,z+d],[x+q*a,y-b,z+d]]),false);}
  function tube(p,points,r,n=5){const rings=points.map((a,i)=>{const w=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
      const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
      return Array.from({length:n},(_,j)=>{const t=2*Math.PI*j/n;return add(a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t))));});});loft(p,rings);}
  function boule(p,c,s,n=8){const rings=[-.7,0,.7].map(t=>Array.from({length:n},(_,j)=>{const a=j*Math.PI*2/n,r=Math.sqrt(1-t*t);return add(c,[s[0]*r*Math.cos(a),s[1]*t,s[2]*r*Math.sin(a)]);}));loft(p,rings);}
  B.poste['barque-peche']={placement:{recul:[3,16],pas:17,souplesse:0,rayon:3.3,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],by={};
      function p(n){if(!by[n]){const [mat,couleur]=P[n];by[n]={nom:'poste-barque-peche-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'barque-peche'};pieces.push(by[n]);}return by[n];}
      const xs=loin?[-2.5,-1.4,-.5,.45,1.27,1.91,2.64]:profil.flatMap((a,i)=>i===profil.length-1?[a[0]]:[a[0],(a[0]+profil[i+1][0])/2]);
      // Deux bords de clins continus : légère marche aux joints, faces internes incluses.
      const nb=loin?2:5;
      for(const s of [-1,1])for(let j=0;j<nb;j++){
        const a=s*j/nb,b=s*(j+1)/nb,nom=j===0?'carene':j===nb-1?'bleupale':j===1?'carene':'bleu';
        const rings=xs.map(x=>[bord(x,a,false),bord(x,b,false),bord(x,b,true),bord(x,a,true)].map((v,i)=>{
          // Décollement millimétrique des bords de clins, sans trou dans la coque.
          if(i===1&&!loin)v=add(v,[0,-.006,s*.006]);return add(v,[0,.0007*j,s*.0006]);}));const q=p(nom),debut=q.tri.length;loft(q,rings);
        // Normales analytiques de la coque : continuité le long des clins, plis nets aux chants.
        for(let i=0;i<xs.length-1;i++)for(const [offset,interne] of [[0,false],[4,true]])for(let k=0;k<2;k++){
          const tr=q.tri[debut+i*8+offset+k],f=unit(cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])));
          for(let v=0;v<3;v++){const pt=tr[v],x=pt[0],ta=bord(x,a,interne),tb=bord(x,b,interne),t=Math.abs(pt[2]-ta[2])<Math.abs(pt[2]-tb[2])?a:b;
            const nn=normaleBord(x,t,interne);if(dot(nn,f)>.12)tr[v+3]=nn;}
        }
      }
      // Tableau arrière, étrave épaisse, quille et plat-bords courbes.
      const n=loin?4:10;
      const tableau=Array.from({length:n+1},(_,i)=>bord(-2.5,-1+2*i/n,false));
      loft(p('bleu'),[tableau.map(v=>add(v,[-.035,0,0])),tableau.map(v=>add(v,[.025,0,0]))],false);
      loft(p('vieux'),[[[2.60,.66,-.05],[2.60,1.43,-.05],[2.60,1.43,.05],[2.60,.66,.05]],[[2.68,.73,-.026],[2.68,1.45,-.026],[2.68,1.45,.026],[2.68,.73,.026]]],false);
      tube(p('vieux'),xs.map(x=>add(bord(x,0,false),[0,-.026,0])),.039,loin?3:6);
      for(const s of [-1,1])tube(p('ivoire'),xs.map(x=>add(bord(x,s,false),[0,.043,0])),loin?.052:.047,loin?4:7);
      // Bancs transversaux, sole ajourée et membrures intérieures.
      for(const x of [-1.57,-.2,1.13]){const [,w,,h]=section(x);box(p('bois'),[x,h-.24,0],[.30,.064,w*1.80]);
        if(!loin)for(const s of [-1,1])box(p('vieux'),[x,h-.30,s*w*.77],[.36,.10,.13]);}
      if(loin)box(p('interieur'),[-.43,.245,0],[2.65,.065,.75]);
      else{
        for(let i=-2;i<=2;i++)box(p(i%2?'bois':'interieur'),[-.35,.245+Math.abs(i)*.014,i*.158],[2.78,.057,.146]);
        for(const x of [-1.94,-1.28,-.85,.35,.82,1.62,2.03])tube(p('interieur'),Array.from({length:11},(_,i)=>(v=>[v[0],v[1]+.065,v[2]*.87])(bord(x,-.97+i*.194,true))),.024,5);
        for(const s of [-1,1])for(const x of [-.78,.78]){const a=add(bord(x,s,false),[0,.04,0]);tube(p('fer'),[a,add(a,[0,.15,0])],.017,6);}
      }
      // Deux rames aux pales aplaties, posées en travers de deux bancs.
      for(const s of [-1,1]){const a=[-1.74, .94,s*.42],b=[1.10,1.005,s*.25],d=unit(sub(b,a));
        tube(p('bois'),[a,b],.025,loin?3:7);
        const c=add(b,mul(d,.61)),u=unit(cross([0,1,0],d));
        const ring=(q,w,h)=>[add(q,add(mul(u,-w),[0,-h,0])),add(q,add(mul(u,w),[0,-h,0])),add(q,add(mul(u,w),[0,h,0])),add(q,add(mul(u,-w),[0,h,0]))];
        loft(p('vieux'),[ring(b,.035,.017),ring(mix(b,c,.42),.098,.013),ring(c,.077,.009)],false);
      }
      // Casiers à homards : arceaux, longerons, mailles et entrée en entonnoir.
      function casier(x,z,y){const L=.67,W=.45,H=.37;
        if(loin){box(p('casier'),[x,y+.045,z],[L,.09,W]);
          for(const s of [-1,1])tube(p('filet'),[[x+s*L/2,y,z-W/2],[x+s*L/2,y+H,z],[x+s*L/2,y,z+W/2]],.025,3);
          for(const t of [-1,0,1])tube(p('casier'),[[x-L/2,y+H*(1-.35*Math.abs(t)),z+t*.17],[x+L/2,y+H*(1-.35*Math.abs(t)),z+t*.17]],.022,3);return;}
        const arc=(a,t)=>[x+a,y+H*Math.sin(t),z+W*.5*Math.cos(t)];
        for(const a of [-L/2,0,L/2])tube(p('casier'),Array.from({length:7},(_,i)=>arc(a,i*Math.PI/6)),.021,5);
        for(let j=0;j<=8;j++){const t=j*Math.PI/8;tube(p(j%2?'filet':'casier'),[arc(-L/2,t),arc(L/2,t)],.010,4);}
        for(let j=1;j<6;j++)tube(p('filet'),Array.from({length:5},(_,i)=>arc(-L/2+L*j/6,i*Math.PI/4)),.007,3);
        for(let i=0;i<5;i++)box(p('vieux'),[x-L*.4+i*L*.2,y+.022,z],[.09,.044,W]);
        for(const s of [-1,1])tube(p('corde'),Array.from({length:9},(_,i)=>{const t=i*Math.PI/8;return [x+s*L*.50,y+.09+H*.60*Math.sin(t),z+W*.33*Math.cos(t)];}),.010,4);
      }
      casier(-.89,-.24,.32);const avantSol=new Map(pieces.map(q=>[q,q.tri.length]));casier(-.05,1.32,.035);const auSol=new Set(pieces.flatMap(q=>q.tri.slice(avantSol.get(q)||0))); 
      // Filet drapé sur le banc avant : réseau maillé en volume, bord lesté et flotteurs.
      const net=(u,v)=>{const x=.71+u*.85;return [x,.99+.06*Math.sin(u*Math.PI)-.26*v*v+.024*Math.sin(9*u+3*v),(-.78+1.5*v)*section(x)[1]];};
      if(loin){for(const t of [0,.5,1]){tube(p('filet'),[net(t,0),net(t,.5),net(t,1)],.014,3);tube(p('filet'),[net(0,t),net(.5,t),net(1,t)],.014,3);}}
      else{
        for(let j=0;j<11;j++){const u=j/10;tube(p('filet'),Array.from({length:5},(_,k)=>net(u,k/4)),.0065,3);}
        for(let j=0;j<9;j++){const v=j/8;tube(p('filet'),Array.from({length:5},(_,k)=>net(k/4,v)),.0065,3);}
        for(const v of [0,1])tube(p('corde'),Array.from({length:9},(_,j)=>net(j/8,v)),.014,5);
        for(let j=0;j<5;j++)boule(p('flotteur'),add(net(.08+.21*j,0),[0,.019,0]),[.056,.039,.037],7);
        // Peinture arrachée, petites plaquettes irrégulières alignées sur les clins.
        for(let i=0;i<35;i++){const s=i%2?1:-1,x=-2.23+4.25*r(),t=s*(.47+.48*r()),a=bord(x,t,false),b=bord(x+.04+.075*r(),t,false);
          const q=add(a,[0,0,s*.012]),w=add(b,[0,0,s*.013]);tube(p('ecailles'),[q,w],.006+.004*r(),3);}
        for(let i=0;i<2;i++){const pts=[];for(let j=0;j<=16;j++){const a=j*.72+i*1.2;pts.push([-1.53+.15*Math.cos(a),.83+j*.0015,.18+.12*Math.sin(a)]);}tube(p('corde'),pts,.014,5);}
      }
      // Gîte de bateau échoué ; les casiers restent verticaux sur la plage.
      const angle=.07+.045*(r()-.5),c=Math.cos(angle),s=Math.sin(angle);
      // Transformation unique par vecteur partagé (les triangles réutilisent leurs sommets).
      const done=new Set(),sol=new Set();let min=Infinity,minSol=Infinity;
      for(const q of pieces)for(const t of q.tri)for(let i=0;i<3;i++){const v=t[i];if(done.has(v))continue;done.add(v);
        if(auSol.has(t)){sol.add(v);minSol=Math.min(minSol,v[1]);continue;}const y=v[1],z=v[2];v[1]=c*y-s*z;v[2]=s*y+c*z;min=Math.min(min,v[1]);}
      for(const v of done)v[1]-=sol.has(v)?minSol:min;
      for(const q of pieces)for(const t of q.tri){const face=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let i=0;i<3;i++){const n=t[i+3],m=auSol.has(t)?n.slice():[n[0],c*n[1]-s*n[2],s*n[1]+c*n[2]];t[i+3]=dot(face,m)>.04?m:face.slice();}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
