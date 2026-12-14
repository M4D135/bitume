(function(B){'use strict';B.poste=B.poste||{};
  // Petits agarics de lisière : mètres, couleurs linéaires, sans socle.
  const NOM='champignons-b', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(x=>x/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Lissage pondéré par les angles. Un pli très fermé conserve la normale de
  // sa face lorsque la moyenne franchirait l'hémisphère extérieur.
  function mesh(p,V,F,feuille){
    const N=V.map(()=>[0,0,0]), haut=V.map(()=>[0,0,0]), faces=[];
    for(const f of F){const [a,b,c]=f.map(i=>V[i]);const n=unit(cross(sub(b,a),sub(c,a)));faces.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(V[f[(j+1)%3]],V[i]),v=sub(V[f[(j+2)%3]],V[i]);
        const w=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));const accu=feuille&&f[0]===1?haut:N;for(let k=0;k<3;k++)accu[i][k]+=n[k]*w;}}
    const U=N.map(v=>Math.hypot(...v)>0?unit(v):[0,-1,0]), H=haut.map(v=>Math.hypot(...v)>0?unit(v):[0,1,0]);
    F.forEach((f,i)=>{const n=feuille&&f[0]===1?H:U;p.tri.push([...f.map(j=>V[j]),...f.map(j=>dot(n[j],faces[i])>.035?n[j]:faces[i])]);});
  }
  // Surface fermée par deux pôles, anneaux du bas vers le haut. Les phases
  // angulaires sont communes aux niveaux pour conserver la silhouette.
  function lathe(p,n,rows,point){
    const V=[point(rows[0],0,0,true)], F=[];
    for(let k=1;k<rows.length-1;k++)for(let j=0;j<n;j++)V.push(point(rows[k],j*TAU/n,k,false));
    const top=V.length;V.push(point(rows[rows.length-1],0,rows.length-1,true));
    const m=rows.length-2;
    for(let j=0;j<n;j++){const q=(j+1)%n;F.push([0,1+j,1+q]);
      for(let k=0;k<m-1;k++){const a=1+k*n+j,b=1+k*n+q;F.push([a,a+n,b+n],[a,b+n,b]);}
      F.push([1+(m-1)*n+j,top,1+(m-1)*n+q]);}
    mesh(p,V,F);
  }
  const palette={
    chapeau0:[7,[.125,.049,.021]],chapeau1:[7,[.215,.095,.037]],
    chapeau2:[7,[.085,.032,.014]],chapeau3:[7,[.32,.161,.064]],
    pied0:[7,[.42,.30,.19]],pied1:[7,[.27,.179,.104]],
    lamelles0:[7,[.26,.162,.083]],lamelles1:[7,[.16,.088,.043]],
    feuille0:[27,[.150,.096,.016]],feuille1:[27,[.090,.035,.012]],feuille2:[27,[.28,.135,.029]]
  };
  const saisons={printemps:[[.10,.075,.025],[.075,.035,.012],[.24,.15,.035]],ete:[[.13,.09,.028],[.10,.048,.014],[.31,.19,.055]],automne:null,hiver:[[.075,.055,.031],[.049,.030,.018],[.15,.095,.052]]};
  const colonies=[[-.075,.022,.097,.034],[-.018,-.025,.083,.030],[.039,.028,.068,.025],[-.043,-.081,.058,.022],[.044,-.066,.097,.035],[.107,-.014,.052,.019],[-.095,-.058,.047,.016],[.012,.076,.044,.017],[-.077,.091,.073,.028]];
  const litiere=[[-.126,-.035],[-.088,.067],[-.023,.102],[.071,.103],[.12,.044],[.139,-.046],[.073,-.111],[-.003,-.12],[-.10,-.108],[-.145,.024],[.009,.026],[-.024,-.052]];
  B.poste[NOM]={placement:{recul:[.4,8],pas:.9,souplesse:0,rayon:.22,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne', pieces=[], index=Object.create(null);
      function piece(n){if(!index[n]){const [mat,c]=palette[n], saisonC=n.startsWith('feuille')&&saisons[saison];
        index[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:(saisonC?saisonC[+n.slice(-1)]:c).slice(),groupe:NOM};pieces.push(index[n]);}return index[n];}
      colonies.forEach(([px,pz,h0,r0],i)=>{
        const r=rng(s^Math.imul(i+1,0x9e3779b1));
        const x=px+(r()-.5)*.008,z=pz+(r()-.5)*.008,h=h0+(r()-.5)*.004,R=r0*(.92+.16*r());
        const a=r()*TAU, b=r()*TAU, leanX=(r()-.5)*.021,leanZ=(r()-.5)*.021;
        const depth=h*([.24,.31,.36,.25,.20,.33,.32,.39,.23][i]+.035*(r()-.5)),base=h-depth, stalk=R*(.19+.065*r());
        const eccentric=.07+.085*r(), wobble=.043+.035*r(), flat=.81+.17*r();
        const tint=[1,0,3,2,0,1,2,3,1][i], stem=i%3===0?1:0;
        function axe(t){return [x+leanX*t*t+.004*Math.sin(a)*Math.sin(Math.PI*t),z+leanZ*t*t+.003*Math.cos(a)*Math.sin(Math.PI*t)];}
        const stemRows=loin?[[0,0],[.045,1],[.80,.70],[1,0]]:[[0,0],[.035,1.14],[.40,.91],[.88,.67],[1,0]];
        lathe(piece('pied'+stem),loin?3:([0,1,4].includes(i)?8:6),stemRows,([t,f],theta)=>{
          const ang=theta+b+.22*t, [cx,cz]=axe(t), rr=stalk*f*(1+.08*Math.cos(2*ang+a));
          return [cx+rr*Math.cos(ang),t*(base+.004),cz+rr*Math.sin(ang)];});
        const [cx,cz]=axe(1);
        function capPoint([t,f],theta,k,pole){
          const ang=theta+a, rr=R*f*(1+eccentric*Math.cos(2*ang+b)+wobble*Math.sin(3*ang+a)+.025*Math.cos(5*ang-b));
          const edge=f*(.095*Math.cos(ang-b)+.060*Math.sin(3*ang+a));
          return [cx+rr*Math.cos(ang)+.003*t*Math.cos(b),base+depth*(t+(pole?0:edge)),cz+rr*flat*Math.sin(ang)+.002*t*Math.sin(b)];}
        const crown=.30+.24*r(), mature=[0,3,4,8].includes(i);
        const capRows=loin?[[0,0],[.12,1],[.66,.72],[1,0]]:[[0,0],[.035,.53],[mature?.26:.10,1],[mature?.61:.47,mature?.80:.91],[.88,crown],[1,0]];
        lathe(piece('chapeau'+tint),loin?5:([0,1,4].includes(i)?16:12),capRows,capPoint);
        if(!loin){ // Lamelles en relief radial, dessous indépendant et fermé.
          const gRows=[[-.09,0],[-.085,.36],[mature?.18:.065,.91],[.27,0]];
          lathe(piece('lamelles'+(i%3===0?1:0)),14,gRows,([t,f],theta,k,pole)=>{
            const ang=theta+a, pleat=pole?0:(Math.cos(theta*7)>.5?-.066:.012)*f;
            const rr=R*f*(1+eccentric*Math.cos(2*ang+b)+wobble*Math.sin(3*ang+a)+.025*Math.cos(5*ang-b));
            const edge=f*(.095*Math.cos(ang-b)+.060*Math.sin(3*ang+a));
            return [cx+rr*Math.cos(ang),base+depth*(t+edge+pleat),cz+rr*flat*Math.sin(ang)];});
        }
      });
      // Feuilles mortes recourbées, dispersées : aucune dalle ni disque de terre.
      litiere.forEach(([x,z],i)=>{if(loin&&i!==1&&i!==6)return;
        const r=rng(s^Math.imul(i+17,0x85ebca6b)), a=r()*TAU,L=.033+.036*r(),W=L*(.34+.20*r());
        const ca=Math.cos(a),sa=Math.sin(a), curl=.0025+.007*r(), y=.0024;
        const poly=loin?[[-.5,0],[.22,.5],[.5,-.35]]:[[-.5,0],[-.24,.39],[.15,.52],[.5,.04],[.17,-.41],[-.29,-.46]];
        const V=[[x,y-.0005,z],[x+.003*ca,y+.0011,z+.003*sa]];
        poly.forEach(([u,v],j)=>V.push([x+L*u*ca-W*v*sa,.001+curl*(.15+.68*Math.abs(u)+.45*r()),z+L*u*sa+W*v*ca]));
        const F=[];for(let j=0;j<poly.length;j++){const k=2+j,q=2+(j+1)%poly.length;F.push([0,q,k],[1,k,q]);}
        mesh(piece('feuille'+i%3),V,F,true);
      });
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
