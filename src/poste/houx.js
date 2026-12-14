(function(B){'use strict';B.poste=B.poste||{};
  // Ilex aquifolium : couronne persistante, feuilles cireuses et fruits axillaires.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function semence(s){if(typeof s==='number'&&Number.isFinite(s))return s>>>0;
    if(typeof s==='string'){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function hasard(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function base(d){const u=unit(cross(Math.abs(d[1])>.94?[1,0,0]:[0,1,0],d));return [u,cross(d,u)];}
  // Normales pondérées par angle, indépendantes pour chaque volume. Aux épines
  // très aiguës, replis de normale limités à l'hémisphère de la face.
  function mesh(piece,p,f){const sums=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(n);
      for(let j=0;j<3;j++){const a=sub(p[t[(j+1)%3]],p[t[j]]),b=sub(p[t[(j+2)%3]],p[t[j]]);
        sums[t[j]]=add(sums[t[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const ns=sums.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    f.forEach((t,i)=>{const n=fn[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>{
      const a=ns[j],d=dot(a,n);return d>.08?a:unit(add(a,mul(n,.12-d)));})]);});}
  // Tubes fermés : les anneaux suivent la tangente locale ; capuchons orientés.
  function tube(piece,centres,rayons,n,sol=false){const p=[],f=[];
    for(let k=0;k<centres.length;k++){const d=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const [u,v]=sol&&k===0?[[1,0,0],[0,0,-1]]:base(d);
      for(let j=0;j<n;j++){const a=TAU*j/n;p.push(add(centres[k],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),rayons[k])));}}
    const dernier=(centres.length-1)*n;
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++)f.push([0,j+1,j],[dernier,dernier+j,dernier+j+1]);
    mesh(piece,p,f);}
  // Limbe véritablement volumique. Le contour alterne sinus et épines latérales,
  // avec torsion et ondulation ; une nervure bombée relie pétiole et pointe.
  function feuille(piece,a,d,longueur,largeur,roulis,detail,r){const [u,v]=base(d);
    const e=add(mul(u,Math.cos(roulis)),mul(v,Math.sin(roulis))), haut=cross(d,e);
    const profil=detail===2?[[.23,.80],[.36,.51],[.53,1.03],[.73,.52]]:
      detail===1?[[.31,1],[.62,.65]]: [[.48,1]];
    const p=[],f=[],onde=(r()-.5)*.10,asym=.91+.18*r();
    const point=(t,w,h)=>add(a,add(mul(d,t*longueur),add(mul(e,w*largeur),mul(haut,h*longueur))));
    if(detail===-1){p.push(point(0,0,0),point(.44,1,.075),point(1,0,.01+onde),point(.52,-1,.045));
      const ff=[[0,2,1],[0,1,3],[0,3,2],[1,2,3]];
      if(dot(sub(p[1],p[0]),cross(sub(p[2],p[0]),sub(p[3],p[0])))<0)for(const t of ff)[t[1],t[2]]=[t[2],t[1]];
      mesh(piece,p,ff);return;}
    p.push(point(0,0,0));
    for(let j=0;j<profil.length;j++){const [t,w]=profil[j];p.push(point(t,w*asym,(j%2?.023:-.017)+onde*t));}
    p.push(point(1,0,.026+onde));
    for(let j=profil.length-1;j>=0;j--){const [t,w]=profil[j];p.push(point(t,-w/asym,(j%2?-.021:.015)+onde*t));}
    const n=p.length,hautI=n,basI=n+1;
    p.push(point(.48,0,.035+onde*.48),point(.48,0,-.015+onde*.48));
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([hautI,k,j],[basI,j,k]);}mesh(piece,p,f);}
  // Drupe lisse : bipyramide à deux ceintures de cinq sommets, ou octaèdre LOD.
  function baie(piece,c,r,loin,az){const n=loin?4:5,p=[add(c,[0,-r,0]),add(c,[0,r,0])],f=[];
    if(loin){for(let j=0;j<n;j++){const a=az+TAU*j/n;p.push(add(c,[r*Math.cos(a),0,r*Math.sin(a)]));}
      for(let j=0;j<n;j++){const a=2+j,b=2+(j+1)%n;f.push([0,a,b],[1,b,a]);}}
    else{for(const y of [-.40,.40])for(let j=0;j<n;j++){const a=az+TAU*j/n;p.push(add(c,[.916*r*Math.cos(a),y*r,.916*r*Math.sin(a)]));}
      for(let j=0;j<n;j++){const a=2+j,b=2+(j+1)%n;f.push([0,a,b],[a,a+n,b+n],[a,b+n,b],[1,b+n,a+n]);}}
    mesh(piece,p,f);}
  B.poste['houx']={placement:{recul:[.65,2.4],pas:2.1,souplesse:.20,rayon:1.12,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=semence(o.graine);
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const rouge=saison==='automne'||saison==='hiver';
      const palettes={tronc:[26,[.083,.062,.043]],rameaux:[26,[.074,.089,.037]],
        sombre:[17,[.015,.060,.024]],moyen:[17,[.026,.100,.037]],clair:[27,[.052,.145,.045]],
        jeune:[27,saison==='printemps'?[.121,.255,.063]:[.065,.155,.047]],
        fruits:[17,rouge?[.55,.019,.012]:[.102,.22,.031]],fruits2:[17,rouge?[.34,.009,.006]:[.17,.28,.044]],
        fleurs:[27,[.79,.76,.62]],coeur:[27,[.56,.48,.12]]};
      const pieces=[],par={};const piece=k=>{if(!par[k]){const [mat,couleur]=palettes[k];par[k]={nom:'poste-houx-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'houx'};pieces.push(par[k]);}return par[k];};
      const tirage=i=>hasard(g^Math.imul(i+1,0x9e3779b1));
      const r0=tirage(100),phase=r0()*TAU,penche=(r0()-.5)*.12;
      const axe=y=>[penche*y/2.5+.09*vent*(y/2.5)**2,y,.045*Math.sin(y*1.7+phase)*y/2.5];
      const hauteurs=loin?[0,.65,1.52,2.39]:[0,.43,.89,1.37,1.91,2.39];
      tube(piece('tronc'),hauteurs.map(axe),loin?[.039,.030,.016,.004]:[.039,.035,.029,.022,.013,.003],loin?4:7,true);
      for(let i=0;i<16;i++){if(loin&&(i===1||i===9))continue;const r=tirage(i),t=(i+.35)/16,y=.18+1.91*t+.13*(r()-.5);
        const az=phase+i*2.39996323+.38*(r()-.5),d=[Math.cos(az),0,Math.sin(az)],c=[-d[2],0,d[0]];
        const rayon=(.63*Math.sin(Math.PI*(.27+.68*t))+.045)*(.86+.19*r());
        const a=axe(y),m=add(a,add(mul(d,.54*rayon),[0,.12+.12*r(),0]));
        const b=add(a,add(mul(d,rayon),add(mul(c,.10*(r()-.5)),[.032*vent,.22+.10*r(),0])));
        const q=add(m,add(mul(d,.31*rayon),add(mul(c,(i%2?1:-1)*(.13+.10*r())),[0,.24+.06*r(),0])));
        const radius=.012*(1-.56*t);
        if(loin)tube(piece('rameaux'),[a,b],[radius,.003],3);
        else{tube(piece('rameaux'),[a,m,b],[radius,radius*.61,.0025],5);tube(piece('rameaux'),[m,q],[radius*.45,.0018],3);}
        const nombre=loin?4:13;
        for(let j=0;j<nombre;j++){
          const k=loin?j*3:j, surQ=!loin&&k>=7,s=surQ?(.10+.17*(k-7)):(loin?.18+.26*j:.06+.145*k);
          const ancre=loin?mix(a,b,s):surQ?mix(m,q,s):s<.54?mix(a,m,s/.54):mix(m,b,(s-.54)/.46);
          const angle=az+(k%2?1:-1)*(.55+1.62*r())+(surQ?(i%2?1:-1)*.28:0);
          const dir=unit([Math.cos(angle)+.08*vent,.22+1.34*(r()-.5),Math.sin(angle)]);
          const l=(.18+.085*r())*(1-.18*t)*(loin?1.57:1),w=l*(.25+.055*r());
          const teinte=k===12?'jeune':['sombre','moyen','clair'][(i+k)%3];
          feuille(piece(teinte),ancre,dir,l,w,(r()-.5)*2.65,loin?-1:[2,4,6,9,12].includes(k)?(k===2&&[0,2,4,6,8,12,14].includes(i)?1:2):[0,1,5,8,11].includes(k)?1:0,r);
        }
        // Fruits serrés aux aisselles, persistants en hiver. Floraison discrète.
        if(saison!=='printemps'&&[0,2,4,6,8,12,14].includes(i)){
          const n=loin?1:4, rac=loin?mix(a,b,.88):mix(m,b,.78);if(!loin)tube(piece('rameaux'),[rac,add(rac,[0,-.025,0])],[.0024,.0012],3);for(let j=0;j<n;j++){
            const aFruit=az+j*TAU/4, p=add(rac,[.017*Math.cos(aFruit),-.014-.010*(j%2),.017*Math.sin(aFruit)]);
            baie(piece(j%3===2?'fruits2':'fruits'),p,(rouge?.016:.012)*(loin?1.18:1),loin,az+j);}}
        if(saison==='printemps'&&[0,2,4,6,8,12,14].includes(i)){
          const p=add(loin?mix(a,b,.84):mix(m,b,.72),[0,.011,0]);
          if(loin)baie(piece('fleurs'),p,.014,true,az);
          else{baie(piece('coeur'),p,.004,true,az);for(let j=0;j<4;j++){const a=az+j*TAU/4;
            feuille(piece('fleurs'),p,unit([Math.cos(a),.24,Math.sin(a)]),.012,.0045,.12,0,r);}}}
      }
      for(let j=0;j<3;j++){const r=tirage(40+j),az=phase+j*TAU/3,dir=unit([Math.cos(az)*.55,.83,Math.sin(az)*.55]);
        feuille(piece('jeune'),axe(2.28+.035*j),dir,.16+.028*r(),.046,(r()-.5)*.9,loin?0:2,r);}
      // Ajustement isotrope : 2,50 m, sans déformer les normales ni le sol.
      let h=0;for(const p of pieces)for(const tr of p.tri)for(let k=0;k<3;k++)h=Math.max(h,tr[k][1]);
      const e=2.5/h,visites=new Set();for(const p of pieces)for(const tr of p.tri)for(let k=0;k<3;k++){const v=tr[k];if(!visites.has(v)){visites.add(v);for(let a=0;a<3;a++)v[a]*=e;}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
