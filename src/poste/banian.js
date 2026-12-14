(function(B){'use strict';B.poste=B.poste||{};
  // Ficus benghalensis : couronne persistante, piliers adventifs et racines tabulaires.
  // En metres, x avant, y haut, z droite. Les fleurs sont internes aux sycones.
  const TAU=2*Math.PI, add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]),
    mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
    cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t)),
    polar=(r,a,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 91;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function repere(w){const u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Maillage ferme oriente, normales ponderees par les angles. Les bouchons et
  // plis extremes ont leurs propres normales, sans contaminer les flancs.
  function mesh(p,V,F){let vol=0;const O=V[0];for(const [a,b,c] of F)vol+=dot(sub(V[a],O),cross(sub(V[b],O),sub(V[c],O)));
    if(vol<0)F=F.map(([a,b,c])=>[a,c,b]);const N=V.map(()=>[0,0,0]);const FN=[];
    for(const f of F){const [a,b,c]=f.map(i=>V[i]);const n=unit(cross(sub(b,a),sub(c,a)));FN.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(V[f[(j+1)%3]],V[i]),v=sub(V[f[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const S=N.map(n=>Math.hypot(...n)>1e-10?unit(n):[0,1,0]);
    F.forEach((f,i)=>{const n=FN[i];p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(S[j],n)>.025?S[j]:n)]);});
  }
  function anneaux(p,R){const n=R[0].length,k=R.length,V=R.flat(),F=[];
    for(let i=0;i<k-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++){F.push([0,j+1,j],[(k-1)*n,(k-1)*n+j,(k-1)*n+j+1]);}mesh(p,V,F);}
  function tube(p,P,radii,n,r,sol=false,flute=.12){const R=[],phase=r()*TAU;let ancien;
    const profil=Array.from({length:n},(_,j)=>1+flute*(Math.cos(j*TAU/n*3+phase)+.65*(r()-.5)));
    for(let i=0;i<P.length;i++){const w=sol&&i===0?[0,1,0]:unit(sub(P[Math.min(i+1,P.length-1)],P[Math.max(i-1,0)]));
      // Une reference fixe le roulis; les racines au sol ont un premier anneau horizontal.
      let u=i?unit(sub(ancien,mul(w,dot(ancien,w)))):repere(w)[0];ancien=u;const v=cross(w,u);R.push(Array.from({length:n},(_,j)=>{const a=j*TAU/n+phase,rr=radii[i]*profil[j];
        const q=add(P[i],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));if(q[1]<0)q[1]=0;return q;}));}
    anneaux(p,R);}
  function contrefort(p,a,r,n){const d=polar(1,a,0),u=polar(1,a+Math.PI/2,0),L=4.2+1.5*r(),H=3.7+1.4*r();
    const t=n===2?[0,.57,1]:[0,.21,.45,.73,1];const R=t.map(s=>{const c=mul(d,1.05+L*s),w=(.60+.17*r())*(1-.82*s),h=.07+H*Math.pow(1-s,2.1);
      const centre=add(c,mul(u,.22*Math.sin(s*Math.PI*1.6)));const v=(x,y)=>add(centre,add(mul(u,x*w),[0,y*h,0]));
      return n===2?[v(-1,0),v(1,0),v(.12,1)]:[v(-1,0),v(1,0),v(.7,.19),v(.14,1),v(-.54,.40)];});anneaux(p,R);}
  // Petits volumes foliaires irréguliers, aucun billboard. Les lobes structurent
  // la masse a distance, les feuilles lenticulaires lisibles garnissent le bord.
  function lobe(p,c,s,n,k,r,a){const V=[add(c,[s[0]*.15*(r()-.5),-s[1],s[2]*.15*(r()-.5)]),add(c,[s[0]*.20*(r()-.5),s[1],s[2]*.20*(r()-.5)])],F=[];
    const q=Array.from({length:n},()=>.77+.39*r());
    for(let j=0;j<k;j++){const phi=-Math.PI/2+Math.PI*(j+1)/(k+1);for(let i=0;i<n;i++){
      const th=i*TAU/n+a,rad=q[i]*(.86+.25*r())*Math.cos(phi),x=s[0]*rad*Math.cos(th),z=s[2]*rad*Math.sin(th);
      V.push(add(c,[x,s[1]*Math.sin(phi)+s[1]*.16*(r()-.5),z]));}}
    for(let i=0;i<n;i++){const j=(i+1)%n;F.push([0,2+i,2+j],[1,2+(k-1)*n+j,2+(k-1)*n+i]);
      for(let l=0;l<k-1;l++){const a=2+l*n+i,b=2+l*n+j;F.push([a,a+n,b+n],[a,b+n,b]);}}
    mesh(p,V,F);}
  function feuille(p,c,d,long,large,r,detail=false){const w=unit(d),[u0,v0]=repere(w),a=(r()-.5)*1.4,
    u=add(mul(u0,Math.cos(a)),mul(v0,Math.sin(a))),v=cross(w,u),m=add(c,mul(w,long*.46));
    const V=[c,add(c,mul(w,long)),add(m,mul(u,large)),add(m,mul(u,-large)),add(m,mul(v,long*.075)),add(m,mul(v,-long*.025))];
    if(!detail){mesh(p,[V[0],V[1],V[2],V[3],V[4]],[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,3,1],[0,1,2]]);return;}
    mesh(p,V,[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[0,5,2],[2,5,1],[1,5,3],[3,5,0]]);}
  const feuilles={printemps:[[.049,.101,.027],[.074,.146,.039],[.103,.183,.057],[.16,.228,.070]],ete:[[.029,.066,.016],[.045,.098,.023],[.064,.132,.034],[.094,.163,.047]],automne:[[.033,.069,.018],[.053,.099,.022],[.080,.132,.034],[.120,.158,.046]],hiver:[[.032,.059,.019],[.047,.082,.026],[.064,.105,.032],[.095,.133,.042]]};
  B.poste.banian={placement:{recul:[8,24],pas:25,souplesse:.23,rayon:14.5,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},L=o.niveau===2?2:o.niveau===1?1:0,g=seed(o.graine),
      saison=Object.hasOwn(feuilles,o.saison)?o.saison:'automne',palette=feuilles[saison],pieces=[],P={};
    const tir=(f,i)=>alea(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const piece=(nom,mat,couleur)=>P[nom]||(P[nom]={nom:'poste-banian-'+nom,mat,couleur:couleur.slice(),groupe:'banian',tri:[]},pieces.push(P[nom]),P[nom]);
    const tronc=piece('tronc',26,[.125,.105,.078]),bois=piece('charpentieres',26,[.10,.087,.063]),rac=piece('contreforts',26,[.103,.086,.061]),aer=piece('racines-aeriennes',26,[.15,.122,.079]);
    const f=palette.map((c,i)=>piece('feuilles-'+i,27,c));
    const rt=tir(1,0),phase=rt()*TAU,dx=(rt()-.5)*.8,dz=(rt()-.5)*.8;
    const axe=[[0,0,0],[.10,1.1,-.12],[dx*.3,3.8,dz*.2],[dx*.9,6.6,dz*.7],[dx,9.3,dz],[dx+.18,12.4,dz-.2],[dx,15.2,dz]], ray=[1.55,1.45,1.16,.94,.70,.40,.12];
    const ids=L===2?[0,3,4,6]:L===1?[0,2,4,5,6]:[0,1,2,3,4,5,6];
    tube(tronc,ids.map(i=>axe[i]),ids.map(i=>ray[i]),L===0?16:L===1?9:5,rt,true,.20);
    const nR=L===2?4:L===1?6:9;
    for(let i=0;i<nR;i++){const r=tir(2,i);contrefort(rac,phase+TAU*i/nR+(r()-.5)*.24,r,L===0?0:2);}
    // Les grands bras partent en éventail bas, puis se divisent en périphérie.
    const bras=[];for(let i=0;i<10;i++){const r=tir(3,i),a=phase+i*TAU/10+(r()-.5)*.35,R=7.6+1.7*r(),Y=12.1+2.0*r();
      const A=add(axe[3],polar(.45,a,1.2*r())),B=polar(R*.38,a+.12,8.7+1.2*r()),C=polar(R*.72,a-.04,Y-1.6),D=polar(R,a+.09,Y);
      bras.push({a,R,Y,A,B,C,D});if(L===2&&i%2)continue;
      tube(bois,L===2?[A,D]:L===1?[A,B,D]:[A,B,C,D],[.53,.32,.16,.045].filter((_,j)=>L===0||L===1&&j!==2||L===2&&(j===0||j===3)),L===0?7:L===1?5:3,r);
      if(L<2)for(let j=0;j<(L===0?2:1);j++){const az=a+(j?-.34:.39),E=polar(R*.83,az,Y+1.4+r());tube(bois,L===0?[B,mix(C,E,.53),E]:[B,E],L===0?[.22,.12,.026]:[.22,.035],L===0?5:3,r);}
    }
    // Racines aériennes lignifiées : colonnes ancrées et rideaux encore pendants.
    const nr=L===2?4:L===1?10:21;
    for(let i=0;i<nr;i++){const r=tir(4,i),b=bras[Math.floor(i*10/nr)],top=mix(b.C,b.D,.15+.70*r());
      const pied=[top[0]+.68*(r()-.5),0,top[2]+.68*(r()-.5)],ep=(i%5===0?.19:.075)+.23*Math.pow(r(),1.7),pts=[pied,add(pied,[.65*(r()-.5),1.1+.65*r(),.65*(r()-.5)]),add(mix(pied,top,.42),[.73*(r()-.5),0,.68*(r()-.5)]),add(mix(pied,top,.75),[.55*(r()-.5),0,.55*(r()-.5)]),top];
      tube(aer,L===2?[pied,top]:L===1?[pied,pts[2],top]:pts,L===2?[ep*1.5,ep*.55]:L===1?[ep*1.5,ep*.78,ep*.55]:[ep*1.55,ep,ep*.74,ep*.65,ep*.5],L===0?5:L===1?4:3,r,true,.17);
      if(L===0&&i%3===0){const a=r()*TAU,base=add(pied,polar(.45+.44*r(),a,0));tube(aer,[base,mix(base,pts[1],.54),pts[1]],[ep*.63,ep*.55,ep*.31],4,r,true,.17);}
      if(L===0){const haut=mix(b.C,b.D,.45+.4*r()),bas=add(haut,[.2*(r()-.5),-2.6-4.9*r(),.35*(r()-.5)]);tube(aer,[bas,add(mix(bas,haut,.51),[.31*(r()-.5),0,.31*(r()-.5)]),haut],[.012+.014*r(),.027,.055],3,r);}
    }
    // Couronne en parasol : trois étages de masses coalescentes, périphérie
    // irrégulière, lumière dans les trouées, feuilles orientées vers l'extérieur.
    const centres=[];for(let i=0;i<10;i++){const b=bras[i],r=tir(5,i);centres.push({c:add(b.D,[0,.65+.45*r(),0]),s:[2.8+.55*r(),2.05+.47*r(),2.6+.5*r()],a:b.a});}
    for(let i=0;i<8;i++){const r=tir(6,i),a=phase+i*TAU/8+.17;centres.push({c:polar(4.7+.8*r(),a,14.2+1.05*r()),s:[2.6+.45*r(),1.65+.35*r(),2.4+.65*r()],a});}
    for(let i=0;i<5;i++){const r=tir(7,i),a=phase+i*TAU/5;centres.push({c:polar(i===4?.25:2.4,a,15.7+.55*r()),s:[2.3+.3*r(),1.35+.32*r(),2.2+.45*r()],a});}
    centres.forEach(({c,s,a},i)=>{const r=tir(8,i);
      if(L===2){lobe(f[i%3],c,s,6,i%7===0?2:1,r,a);return;}
      // Le cœur ferme porte des lobules de volumes et orientations variés.
      lobe(f[i%2],c,mul(s,.83),L===0?7:5,L===0?2:(i%2===0?2:1),r,a);
      const nb=L===0?5:4;
      for(let j=0;j<nb;j++){const az=a+j*TAU/nb+.42*r(),off=polar(.60+.19*r(),az,.13+.31*(r()-.5)),q=add(c,off.map((x,k)=>x*s[k]));
        const sz=[s[0]*(.43+.19*r()),s[1]*(.47+.24*r()),s[2]*(.43+.18*r())];lobe(f[1+(i+j)%3],q,sz,L===0?6:5,L===0?2:1,r,az);
        if(L===0){const d=unit([Math.cos(az),.45+.40*r(),Math.sin(az)]),b=add(q,d.map((x,k)=>x*sz[k]*.94));
          lobe(f[1+(i+j+1)%3],b,[.24+.17*r(),.14+.15*r(),.23+.16*r()],3,1,r,az);const count=9;for(let k=0;k<count;k++){const phi=az+(k%5-2)*.49+.5*(r()-.5),el=(k<5?-.4:.35)+.85*r(),d=unit([Math.cos(phi),el,Math.sin(phi)]),base=add(q,d.map((x,k)=>x*sz[k]*(.91+.14*r())));
          feuille(f[1+(j+k)%3],base,add(d,[0,.16*(r()-.5),0]),.24+.25*r(),.085+.065*r(),r,k===0);}}
        else{const d=unit([Math.cos(az),.35,Math.sin(az)]);feuille(f[3],add(q,d.map((x,k)=>x*sz[k]*.66)),d,.72,.24,r);}
      }
    });
    if(L===0&&saison!=='hiver'){const fr=piece('figues',27,saison==='printemps'?[.106,.16,.032]:saison==='ete'?[.23,.064,.024]:[.115,.046,.026]);
      for(let i=0;i<(saison==='ete'?18:9);i++){const r=tir(9,i),b=bras[i%10],q=add(b.D,[.25*(r()-.5),-.12,.25*(r()-.5)]);lobe(fr,q,[.047,.052,.045],5,1,r,r()*TAU);}}
    // Hauteur commune aux trois LOD. Le vent cisaille progressivement le haut,
    // les normales suivent l'inverse transpose du jacobien; le pied reste fixe.
    let h=0;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)h=Math.max(h,t[i][1]);const sy=18/h;
    const v=o.vent,borne=x=>Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0,vx=borne(typeof v==='number'?v:v?.x)*.36,vz=borne(v?.z)*.36;
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){const [x,y,z]=t[i],Y=y*sy,k=Y/18;const [nx,ny,nz]=t[i+3];t[i]=[x+vx*k*k,Y,z+vz*k*k];t[i+3]=unit([nx,ny/sy-2*k/18*(vx*nx+vz*nz),nz]);}
    // Le cisaillement courbe les longues faces : recaler les rares normales de pli.
    for(const p of pieces)for(const t of p.tri){const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let i=3;i<6;i++)if(dot(t[i],n)<=.025)t[i]=n.slice();}
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
