(function(B){'use strict';B.poste=B.poste||{};
  // Ponton droit de monoplace : x avant, y haut, z droite. Cotes en mètres.
  const NOM='ponton-radiateur-c', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const sp=(v,e)=>Math.abs(v)<1e-14?0:Math.sign(v)*Math.pow(Math.abs(v),e);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Normales pondérées par angle, jamais mélangées entre volumes disjoints.
  function mesh(piece,p,f,plat=false){
    const n=p.map(()=>[0,0,0]), faces=f.map(t=>unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]))));
    f.forEach((t,k)=>{for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);
      n[i]=add(n[i],mul(faces[k],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}});
    const smooth=n.map(v=>Math.hypot(...v)>1e-14?unit(v):[1,0,0]);
    f.forEach((t,k)=>piece.tri.push([...t.map(i=>p[i]),...t.map(i=>plat||dot(smooth[i],faces[k])<=1e-6?faces[k]:smooth[i])]));
  }
  // Anneaux en superellipse. Stations du nez vers l'arrière, puis retour
  // par le conduit : la boucle conserve les vrais vides aux deux extrémités.
  // [x, bas, haut, centre z, demi-largeur, exposant]
  const O=[
    [.548,.071,.285,.012,.185,.57],[.535,.050,.310,.012,.208,.57],
    [.480,.025,.338,.013,.235,.50],[.360,.015,.350,.006,.245,.48],
    [.220,.012,.345,0,.240,.48],[.080,.013,.330,-.005,.228,.50],
    [-.120,.016,.303,-.012,.209,.52],[-.270,.022,.268,-.026,.184,.55],
    [-.420,.034,.220,-.043,.152,.61],[-.520,.045,.185,-.053,.120,.74],
    [-.548,.057,.168,-.054,.107,.72]];
  const I=[
    [-.550,.069,.156,-.054,.096,.71],[-.535,.074,.150,-.054,.091,.71],
    [-.470,.070,.155,-.045,.105,.70],[-.340,.067,.175,-.027,.122,.69],
    [-.120,.065,.222,-.008,.158,.67],[.100,.063,.275,.001,.192,.66],
    [.300,.070,.285,.007,.203,.65],[.420,.080,.280,.011,.197,.65],
    [.490,.085,.267,.012,.177,.67],[.535,.092,.259,.012,.160,.56],
    [.550,.085,.270,.012,.167,.56]];
  function ring(s,k,n,offset=0){const [x,b,h,z,r,e]=s,t=k*TAU/n;
    return [x,(b+h)/2+((h-b)/2+offset)*sp(Math.sin(t),e),z+(r+offset)*sp(Math.cos(t),e)*(Math.cos(t)<0?.91:1)];}
  function boucle(piece,stations,n){
    const p=[],f=[];for(const [s,d] of stations)for(let k=0;k<n;k++)p.push(ring(s,k,n,d));
    for(let j=0;j<stations.length;j++)for(let k=0;k<n;k++){
      const a=j*n+k,b=j*n+(k+1)%n,c=((j+1)%stations.length)*n+(k+1)%n,d=((j+1)%stations.length)*n+k;
      f.push([a,b,c],[a,c,d]);}
    mesh(piece,p,f);
  }
  // Prismes orientés : sections yz en sens horaire vues depuis +x.
  function solide(piece,rings,plat=false){const n=rings[0].length,p=rings.flat(),f=[];
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){
      const a=j*n+k,b=j*n+(k+1)%n,c=(j+1)*n+(k+1)%n,d=(j+1)*n+k;f.push([a,b,c],[a,c,d]);}
    const last=(rings.length-1)*n;
    for(let k=1;k<n-1;k++)f.push([0,k+1,k],[last,last+k,last+k+1]);
    mesh(piece,p,f,plat);
  }
  function boite(piece,x0,x1,y0,y1,z0,z1){
    const r=x=>[[x,y0,z1],[x,y1,z1],[x,y1,z0],[x,y0,z0]];
    solide(piece,[r(x1),r(x0)],true);
  }
  function reservoir(piece,x0,x1,y0,y1,z0,z1,loin){
    const b=loin?.002:.004, s=[x1,y0,y1,(z0+z1)/2,(z1-z0)/2,.55];
    const sections=[[x1-b,y0+b,y1-b,s[3],s[4]-b,.55],[x1-b*2,y0,y1,s[3],s[4],.55],
      [x0+b,y0,y1,s[3],s[4],.55],[x0,y0+b,y1-b,s[3],s[4]-b,.55]];
    if(loin){boite(piece,x0,x1,y0,y1,z0,z1);return;}
    const n=8;solide(piece,sections.map(q=>Array.from({length:n},(_,i)=>ring(q,i,n))));
  }
  // Lamelle ondulée fermée, épaisseur réelle ; section xz parcourue
  // dans le sens donnant des faces vers l'extérieur en descendant y.
  function ailette(piece,z,phase,loin){
    const n=loin?1:6,p=[],f=[],bas=.103,haut=.255;
    for(let j=0;j<=n;j++){
      const y=haut-(haut-bas)*j/n;
      const c=z+(loin?.00020*Math.cos(phase):Math.cos(j*Math.PI+phase)*.0021),d=loin?.0012:.00042;
      p.push([.360,y,c+d],[.326,y,c+d],[.326,y,c-d],[.360,y,c-d]);
    }
    for(let j=0;j<n;j++)for(let k=0;k<4;k++){
      const a=4*j+k,b=4*j+(k+1)%4,c=4*(j+1)+(k+1)%4,d=4*(j+1)+k;
      f.push([a,b,c],[a,c,d]);}
    const l=4*n;f.push([0,2,1],[0,3,2],[l,l+1,l+2],[l,l+2,l+3]);
    mesh(piece,p,f,true);
  }
  // Vis à tête bombée : axe perpendiculaire au panneau, chanfrein de 0,7 mm.
  function vis(piece,p,axe){
    const u=unit(cross(axe,[1,0,0])),v=cross(u,axe),n=6;
    const sections=[[.0014,.0026],[.0007,.0038],[-.0005,.0038]];
    solide(piece,sections.map(([h,r])=>Array.from({length:n},(_,k)=>{
      const a=k*TAU/n;return add(add(p,mul(axe,h)),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));})));
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:1.10,souplesse:0,rayon:.61,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const n=loin?12:32, out=loin?[0,2,4,7,10].map(i=>O[i]):O, inn=loin?[0,2,5,7,10].map(i=>I[i]):I;
      const red=piece('coque-laquee',16,[.42,.022,.016]);
      boucle(red,[...out,...inn].map(s=>[s,0]),n);
      // Bande ivoire légèrement rapportée, chants de laque visibles.
      const blanc=piece('bande-ivoire',16,[.72,.62,.50]);
      const bande=loin?[O[4],O[7]]:O.slice(4,8);
      boucle(blanc,[...bande.map(s=>[s,.0011]),...bande.slice().reverse().map(s=>[s,-.0011])],n);
      // Chemisage carbone dans le conduit, à distance des lèvres peintes.
      const carbon=piece('conduit-carbone',7.125,[.023,.025,.027]);
      const liner=(loin?[2,5,7]:[2,3,4,5,6,7,8]).map(i=>I[i]).reverse();
      boucle(carbon,[...liner.map(s=>[s,.0008]),...liner.slice().reverse().map(s=>[s,-.0018])],n);
      // Plancher mince : volume réel, sol local y=0.
      const plancher=piece('semelle-carbone',7.125,[.036,.037,.039]);
      const floor=[[.45,0,.018,.010,.168,.52],[.25,0,.020,.001,.217,.52],[-.19,0,.022,-.016,.181,.52],[-.46,0,.035,-.045,.106,.57]];
      const nf=loin?8:12;solide(plancher,(loin?[floor[0],floor[1],floor[3]]:floor).map(s=>Array.from({length:nf},(_,i)=>ring(s,i,nf))));
      // Radiateur à 190 mm derrière le bord d'attaque : ailettes ajourées,
      // tubes plats, collecteurs latéraux arrondis et brides indépendantes.
      const fin=piece('ailettes-alu',1.125,[.26,.27,.28]), tubes=piece('tubes-eau',1.125,[.17,.18,.19]);
      const res=piece('collecteurs',1.125,[.36,.35,.33]), joint=piece('joints-noirs',7.25,[.027,.029,.031]);
      const phase=(g%4096)/4096*TAU, count=loin?8:28;
      for(let j=0;j<count;j++)ailette(fin,-.141+.306*j/(count-1),phase+j*.37,loin);
      for(let j=0;j<(loin?4:10);j++){
        const y=.103+.152*j/(loin?3:9);boite(tubes,.319,.365,y-.0023,y+.0023,-.148,.172);}
      for(const z of [-.161,.185]){
        reservoir(res,.306,.376,.098,.260,z-.011,z+.011,loin);
        boite(joint,.306,.314,.096,.262,z-.013,z+.013);
      }
      boite(res,.310,.374,.256,.269,-.172,.196);
      boite(res,.310,.374,.089,.102,-.172,.196);
      // Fond du faisceau : trois bandes sombres séparées par deux fentes.
      // Les fins interstices restent ouverts, sans vue directe sur la laque arrière.
      const fond=piece('fond-radiateur',7,[.030,.034,.036]);
      for(const [a,b] of [[.101,.151],[.153,.203],[.205,.257]])
        boite(fond,.300,.304,a,b,-.151,.175);
      // Deux oreilles de fixation et têtes hexagonales, sans insigne.
      const fix=piece('fixations',1.125,[.42,.40,.37]);
      for(const z of [-.168,.192]){
        boite(fix,.284,.308,.085,.101,z-.009,z+.009);
        if(!loin)reservoir(fix,.378,.386,.168,.182,z-.007,z+.007,false);
      }
      if(!loin)for(const i of [5,6])for(const k of [3,n/2-3]){
        const p=ring(O[i],k,n,.0011),t=sub(ring(O[i],k+1,n,.0011),ring(O[i],k-1,n,.0011));
        const x=sub(ring(O[i+1],k,n,.0011),ring(O[i-1],k,n,.0011));
        vis(fix,p,unit(cross(t,x)));
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
