(function(B){'use strict';B.poste=B.poste||{};
  // x : sens de course ; feux tournés vers -x. Portée transversale z de 14 m.
  const NOM='portique-depart-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 425;}
  function rng(g){let s=seed(g);return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palette={acier:[1.125,[.34,.29,.25]],ombre:[1.125,[.235,.218,.193]],
    reprise:[1.125,[.43,.393,.337]],socles:[23,[.22,.19,.16]],boulons:[1.25,[.32,.30,.27]],
    boitiers:[17,[.033,.035,.037]],joints:[7.25,[.019,.021,.022]],
    lentilles:[16,[.32,.017,.011]],reflets:[17,[.13,.008,.006]],
    cables:[7.375,[.018,.021,.025]],armoire:[17,[.17,.155,.13]]};
  function repere(a,b){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[2])<.9?[0,0,1]:[0,1,0]));return [u,cross(w,u),w];}
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Profil convexe : flancs orientés, raccords lissés, fonds à normales franches.
  function extrude(p,a,b,profil,smooth=false,echelle=1){
    const [u,v,w]=repere(a,b), n=profil.length;
    const r=profil.map(([x,y])=>add(mul(u,x),mul(v,y)));
    const aa=r.map(q=>add(a,q)),bb=r.map(q=>add(b,mul(q,echelle)));
    const fn=r.map((_,i)=>unit(cross(sub(aa[(i+1)%n],aa[i]),sub(bb[i],aa[i]))));
    const vn=fn.map((q,i)=>unit(add(q,fn[(i+n-1)%n])));
    for(let i=0;i<n;i++){const j=(i+1)%n,na=smooth?vn[i]:fn[i],nb=smooth?vn[j]:fn[i];quad(p,aa[i],aa[j],bb[j],bb[i],na,nb,nb,na);}
    for(let i=1;i<n-1;i++){tri(p,aa[0],aa[i+1],aa[i],mul(w,-1),mul(w,-1),mul(w,-1));tri(p,bb[0],bb[i],bb[i+1],w,w,w);}
  }
  function rect(p,a,b,h,k,bevel){const c=bevel?Math.min(h,k)*.19:0;
    const q=c?[[h-c,k],[-h+c,k],[-h,k-c],[-h,-k+c],[-h+c,-k],[h-c,-k],[h,-k+c],[h,k-c]]:[[h,k],[-h,k],[-h,-k],[h,-k]];
    extrude(p,a,b,q,!!c);}
  function cyl(p,a,b,r,n,fin=1){extrude(p,a,b,Array.from({length:n},(_,i)=>[r*Math.cos(i*TAU/n),r*Math.sin(i*TAU/n)]),true,fin);}
  // Lentille moulée : trois couronnes puis un pôle, normales de la calotte.
  function lentille(p,a,b,r,n){const [u,v,w]=repere(a,b),rings=[],ns=[];
    for(const [t,k,ax] of [[0,1,.28],[.48,.93,.70],[.85,.64,1.5]]){
      const c=mix(a,b,t),q=[],nn=[];for(let i=0;i<n;i++){const angle=i*TAU/n,d=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle)));q.push(add(c,mul(d,r*k)));nn.push(unit(add(d,mul(w,ax))));}rings.push(q);ns.push(nn);}
    for(let k=0;k<2;k++)for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],ns[k][i],ns[k][j],ns[k+1][j],ns[k+1][i]);}
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(p,rings[2][i],rings[2][j],b,ns[2][i],ns[2][j],w);}
    const back=mul(w,-1);for(let i=1;i<n-1;i++)tri(p,rings[0][0],rings[0][i+1],rings[0][i],back,back,back);
  }
  // Visière noire réellement creuse : arc de tôle en quatre peaux et deux bouts.
  function visiere(p,a,b,r,n){const [u,v,w]=repere(a,b),q=[];
    for(let i=0;i<=n;i++){const t=-1.38+2.86*i/n,d=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));q.push([add(a,mul(d,r)),add(a,mul(d,r-.013)),add(b,mul(d,r)),add(b,mul(d,r-.013)),d]);}
    for(let i=0;i<n;i++){const [ao,ai,bo,bi,d]=q[i],[co,ci,do_,di,e]=q[i+1];
      quad(p,ao,co,do_,bo,d,e,e,d);quad(p,ci,ai,bi,di,mul(e,-1),mul(d,-1),mul(d,-1),mul(e,-1));
      quad(p,ai,ci,co,ao,mul(w,-1),mul(w,-1),mul(w,-1),mul(w,-1));quad(p,bo,do_,di,bi,w,w,w,w);}
    for(const i of [0,n]){const [ao,ai,bo,bi]=q[i];const pts=i?[ao,ai,bi,bo]:[ao,bo,bi,ai];const norm=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));quad(p,...pts,norm,norm,norm,norm);}
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:75,souplesse:0,rayon:7.1,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],par={};
      const p=nom=>{if(!par[nom]){const [mat,couleur]=palette[nom];par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[nom]);}return par[nom];};
      const metal=(a,b,h,k=h,nom='acier',biseau=!loin)=>rect(p(nom),a,b,h,k,biseau);
      // Largeur aux pieds exactement 14 m. Dévers minime, poteaux structurellement droits.
      const zc=[-6.57,6.53], bas=5.29, haut=6.18, xp=[-.43,.39];
      const noeud=(c,i,j,y)=>{const t=y/haut;return [xp[i]*(1-.13*t)+.014*t*(c?1:-1),y,zc[c]+(j?1:-1)*(.31-.045*t)];};
      for(let c=0;c<2;c++){
        const z=zc[c],d=c?.47:.43;
        // repere vertical : u=x, v=-z. Semelle en béton puis platine d'acier.
        rect(p('socles'),[.02,0,z],[.02,.16,z],.62,d,false);
        if(!loin)rect(p('reprise'),[.02,.16,z],[.02,.195,z],.53,.39,true);
        for(let i=0;i<2;i++)for(let j=0;j<2;j++)metal(noeud(c,i,j,.16),noeud(c,i,j,haut),.065,.065);
        const n=loin?3:5,ys=[.21];for(let k=1;k<n;k++)ys.push(.21+(haut-.21)*k/n+(r()-.5)*.24);ys.push(haut);
        // Entretoises diagonales alternées, avec travées de hauteur légèrement différente.
        for(let face=0;face<(loin?2:4);face++){
          const idx=face<2?[[face,0],[face,1]]:[[0,face-2],[1,face-2]];
          const q=(s,y)=>noeud(c,...idx[s],y);
          for(let k=0;k<n;k++){const s=(k+c+face)%2;metal(q(s,ys[k]),q(1-s,ys[k+1]),.033,.031,face%2?'ombre':'acier',false);
            if(!loin)metal(q(0,ys[k]),q(1,ys[k]),.032,.032,'ombre',false);}
          if(!loin)metal(q(0,haut),q(1,haut),.037,.034,'acier',false);
        }
        if(!loin){for(const x of [-.40,.43])for(const dz of [-.32,.32])cyl(p('boulons'),[x,.188,z+dz],[x,.237,z+dz],.034,6);
          const y=c?.92:1.13,zz=z+(c?-.36:.36),h=c?.30:.14,w=c?.19:.115;
          rect(p('armoire'),[-.40,y-h,zz],[-.40,y+h,zz],.13,w,true);
          rect(p('reprise'),[-.535,y-h+.025,zz],[-.535,y+h-.025,zz],.008,w-.019,false);
          if(c){for(const yy of [y-.17,y+.17])cyl(p('boulons'),[-.552,yy-.025,zz+.145],[-.552,yy+.025,zz+.145],.013,6);
            rect(p('joints'),[-.554,y-.042,zz-.12],[-.554,y+.042,zz-.12],.013,.018,false);}}
      }
      // Poutre-caisson ouverte : quatre membrures, deux faces Warren, diaphragmes.
      const zs=[zc[0],zc[1]],n=loin?7:9,stations=[zs[0]];
      for(let k=1;k<n;k++)stations.push(zs[0]+(zs[1]-zs[0])*k/n+(r()-.5)*.32);stations.push(zs[1]);
      const rail=(i,j,z)=>[xp[i]*(1-.13*(j?1:bas/haut)),j?haut:bas,z];
      for(let i=0;i<2;i++)for(let j=0;j<2;j++)metal(rail(i,j,zs[0]-.24),rail(i,j,zs[1]+.24),.071,.071);
      for(let i=0;i<2;i++)for(let k=0;k<n;k++){
        const s=(k+i)%2;metal(rail(i,s,stations[k]),rail(i,1-s,stations[k+1]),.042,.042,i?'ombre':'acier',false);
        if(!loin&&k>0)metal(rail(i,0,stations[k]),rail(i,1,stations[k]),.029,.029,'ombre',false);
      }
      if(!loin){
        // Goussets de reprise rivetés, alternés sur les nœuds chargés du treillis.
        for(const k of [1,3,6,8]){const z=stations[k],y=k%2?bas:haut;
          rect(p('reprise'),[-.435,y-.064,z],[-.435,y+.072,z],.013,.105,false);
          cyl(p('boulons'),[-.448,y,z-.058],[-.47,y,z-.058],.018,6);
          cyl(p('boulons'),[-.448,y,z+.058],[-.47,y,z+.058],.018,6);}
      }
      if(!loin)for(let k=0;k<n;k++)for(let j=0;j<2;j++){
        metal(rail(0,j,stations[k]),rail(1,j,stations[k]),.035,.035,'ombre',false);
        if(k%2===0)metal(rail(k%2,j,stations[k]),rail(1-k%2,j,stations[k+1]),.029,.029,'acier',false);
      }
      // Faisceau sous la membrure avant, légèrement affaissé, départ côté droit.
      const zfeux=[-1.42,-.71,0,.70,1.43].map(z=>z+(r()-.5)*.025);
      const cable=(a,b,rad=.018)=>loin?rect(p('cables'),a,b,rad,rad,false):cyl(p('cables'),a,b,rad,5);
      if(loin)cable([-.28,5.23,-1.62],[-.28,5.23,6.46]);
      else{const pts=[-1.62,...zfeux,2.4,3.8,5.15,6.48].map((z,i)=>[-.29+.022*Math.sin(i*1.7),5.24-.045*(i%2),z]);
        for(let i=1;i<pts.length;i++){cable(pts[i-1],pts[i]);if(i%2===0){const q=pts[i];rect(p('reprise'),[q[0],q[1]-.022,q[2]],[q[0],q[1]+.065,q[2]],.025,.018,false);}}
        cable(pts[pts.length-1],[-.37,4.76,6.50]);cable([-.37,4.76,6.50],[-.37,1.10,6.35]);}
      // Cinq feux distincts : axe optique -x, corps, lentille bombée, visière creuse.
      for(let i=0;i<5;i++){
        const z=zfeux[i],y=4.94+(r()-.5)*.025,x=-.44+(r()-.5)*.022,nr=loin?6:18;
        const a=[x+.14,y,z],b=[x-.10,y,z],f=[x-.156,y,z];
        if(!loin){metal([-.37,bas,z],[-.37,y+.14,z],.044,.035,'boitiers',false);
          cable([-.29,5.21,z],[x+.09,y+.10,z],.013);}
        else metal([-.37,bas,z],[-.37,y+.14,z],.039,.039,'boitiers',false);
        cyl(p('boitiers'),a,b,.174,nr);
        if(!loin){cyl(p('joints'),b,[x-.128,y,z],.167,nr);cyl(p('reflets'),[x-.127,y,z],f,.145,nr,.96);
          visiere(p('boitiers'),[x-.115,y,z],[x-.30-(r()-.5)*.022,y,z],.178,9);}
        if(loin)cyl(p('lentilles'),b,[x-.187,y,z],.139,8,.84);
        else lentille(p('lentilles'),f,[x-.207,y,z],.139,nr);
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
