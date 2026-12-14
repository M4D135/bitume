(function(B){'use strict';B.poste=B.poste||{};
  const NOM='aileron-arriere-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const centre=r=>mul(r.reduce(add,[0,0,0]),1/r.length);
  function graine(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return 46;
    let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Anneaux fermés convexes : normales latérales moyennées par angle,
  // fonds plans indépendants des reflets des flancs. Pas de doublage de peau.
  function volume(p,rings){
    const n=rings[0].length, m=rings.length, c=rings.map(centre);
    const a=rings[0];let axe=[0,0,0];
    for(let i=0;i<n;i++)axe=add(axe,cross(sub(a[i],c[0]),sub(a[(i+1)%n],c[0])));
    if(dot(axe,sub(c[m-1],c[0]))<0)rings=rings.map(r=>r.slice().reverse());
    const pts=rings.flat(), ns=pts.map(()=>[0,0,0]), fs=[];
    function face(i,j,k){
      const ids=[i,j,k], normal=unit(cross(sub(pts[j],pts[i]),sub(pts[k],pts[i])));
      for(let q=0;q<3;q++){
        const l=ids[q],u=sub(pts[ids[(q+1)%3]],pts[l]),v=sub(pts[ids[(q+2)%3]],pts[l]);
        ns[l]=add(ns[l],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      fs.push([ids,normal]);
    }
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=k*n+i,b=k*n+j,d=(k+1)*n+i,e=(k+1)*n+j;
      face(a,b,e);face(a,e,d);
    }
    const normals=ns.map(unit);
    for(const [ids,f] of fs)p.tri.push([...ids.map(i=>pts[i]),...ids.map(i=>dot(normals[i],f)>1e-8?normals[i]:f)]);
    for(const k of [0,m-1])for(let i=0;i<n;i++){
      const j=(i+1)%n, u=rings[k][k===0?j:i],v=rings[k][k===0?i:j];
      const f=unit(cross(sub(u,c[k]),sub(v,c[k])));
      p.tri.push([c[k],u,v,f,f,f]);
    }
  }
  // Profil à nez arrondi, bord de fuite fini (1,4 mm), cambrure inversée.
  // L'axe x positif est l'avant ; le volet remonte vers l'arrière.
  function profil(avant,corde,y,montee,ep,n){
    const haut=[],bas=[];
    for(let i=0;i<=n;i++){
      const t=(1-Math.cos(Math.PI*i/n))/2;
      const h=5*ep*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t*t*t-.1015*t*t*t*t);
      const yc=y+montee*t-.009*Math.sin(Math.PI*t),x=avant-corde*t;
      haut.push([x,yc+h]);if(i)bas.push([x,yc-h]);
    }
    return haut.concat(bas.reverse());
  }
  const extrude=(p,poly,z0,z1)=>volume(p,[poly.map(([x,y])=>[x,y,z0]),poly.map(([x,y])=>[x,y,z1])]);
  // Arrondi local des coins, sans subdiviser les grandes surfaces planes.
  function coins(poly,t){
    const out=[];for(let i=0;i<poly.length;i++){
      const a=poly[(i+poly.length-1)%poly.length],b=poly[i],c=poly[(i+1)%poly.length];
      out.push(b.map((v,j)=>v+(a[j]-v)*t),b.map((v,j)=>v+(c[j]-v)*t));
    }return out;
  }
  function cercle(x,y,z,r,n,angle){return Array.from({length:n},(_,i)=>{
    const t=angle+TAU*i/n;return [x+r*Math.cos(t),y+r*Math.sin(t),z];
  });}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.05,souplesse:0,rayon:.58,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const g=graine(o.graine), patine=((Math.imul(g^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.045;
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const blanc=[.77+patine,.725+patine,.675+patine],rouge=[.42+patine*.7,.022,.016];
      const principal=piece('plan-principal',16,blanc.slice());
      extrude(principal,profil(.172,.255,.391,.019,.032,loin?5:12),-.513,.513);
      const volet=piece('volet',16,blanc.slice());
      extrude(volet,profil(-.100,.163,.425,.079,.025,loin?5:12),-.513,.513);
      // Filet rapporté de peinture sur le nez inférieur du volet ; section
      // mince fermée, enfouie dans la lame plutôt que deux surfaces coplanaires.
      const filet=piece('filet-rouge',16,rouge.slice());
      extrude(filet,[[-.097,.425],[-.103,.434],[-.116,.439],[-.130,.439],[-.133,.422],[-.119,.416],[-.104,.417]],-.513,.513);
      const derives=piece('derives-rouges',16,rouge.slice());
      const silhouette=[[-.270,.105],[.095,.105],[.180,.192],[.180,.510],[.165,.525],[-.258,.525],[-.270,.513]];
      const contour=loin?silhouette:coins(silhouette,.045);
      const milieu=[-.045,.315];
      for(const s of [-1,1]){
        const anneau=(z,k)=>contour.map(([x,y])=>[milieu[0]+(x-milieu[0])*k,milieu[1]+(y-milieu[1])*k,s*z]);
        volume(derives,loin?[anneau(.510,1),anneau(.5235,1)]:[anneau(.510,.976),anneau(.5125,1),anneau(.521,1),anneau(.5235,.976)]);
      }
      // Mât central profilé : pied large, col étroit sous le plan principal.
      const mat=piece('mat-central',7.125,[.035,.037,.039]);
      const section=(y,x,l,w,n)=>Array.from({length:n},(_,i)=>{
        const t=TAU*i/n;return [x+l*Math.cos(t),y,w*Math.sin(t)];
      });
      const nMat=loin?8:16;
      const pied=section(.012,-.016,.076,.027,nMat),tete=section(.397,-.050,.058,.019,nMat);
      volume(mat,loin?[pied,tete]:[pied,section(.080,-.019,.073,.026,nMat),section(.328,-.046,.058,.019,nMat),tete]);
      if(!loin)volume(mat,[section(.382,-.029,.073,.030,12),section(.398,-.029,.070,.029,12)]);
      const platine=piece('platine',17,[.045,.043,.039]);
      volume(platine,[section(0,-.026,.103,.049,loin?8:16),section(.015,-.026,.099,.046,loin?8:16)]);
      const vis=piece('fixations',1.125,[.31,.29,.26]);
      const rondelles=loin?null:piece('rondelles',7,[.075,.060,.049]);
      for(const s of [-1,1])for(const [x,y] of [[.095,.400],[-.209,.481]]){
        const phase=(g%61)*.041,n=loin?5:10;
        if(rondelles)volume(rondelles,[cercle(x,y,s*.523,.0085,n,phase),cercle(x,y,s*.524,.008,n,phase)]);
        volume(vis,[cercle(x,y,s*.5236,.0065,n,phase),cercle(x,y,s*.525,.0053,n,phase)]);
      }
      if(!loin){
        const usure=piece('micro-eclats',17,[.45,.125,.075]);
        for(const s of [-1,1])for(let i=0;i<3;i++){
          const x=.147-i*.009, y=.457-i*.022+patine*.12, h=.009+i*.003;
          extrude(usure,[[x,y],[x+.0018,y+.002],[x+.0008,y+h],[x-.0008,y+h-.001]],s*.5234,s*.5238);
        }
      }
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
