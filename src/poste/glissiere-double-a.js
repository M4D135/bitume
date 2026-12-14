(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='glissiere-double-a';
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function alea(g){return ()=>{
    g=(g+0x6d2b79f5)>>>0;
    let t=Math.imul(g^(g>>>15),1|g);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };}
  // Surfaces fermées, normales pondérées par angle, plis et coupes francs.
  // Le groupe de lissage est local à chaque volume, pas à la matière.
  function mesh(piece,p,f){
    let volume=0;
    for(const [a,b,c] of f)volume+=dot(p[a],cross(p[b],p[c]));
    if(volume<0)f=f.map(([a,b,c,g])=>[a,c,b,g]);
    const ns=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const adj=p.map(()=>[]);
    f.forEach((face,i)=>{
      for(let j=0;j<3;j++){
        const a=face[j],u=sub(p[face[(j+1)%3]],p[a]),v=sub(p[face[(j+2)%3]],p[a]);
        adj[a].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      }
    });
    f.forEach((face,i)=>{
      const ids=face.slice(0,3);
      const normals=ids.map(a=>{
        const s=[0,0,0];
        for(const [j,w] of adj[a])if(face[3]===f[j][3]&&dot(ns[i],ns[j])>.45){
          for(let k=0;k<3;k++)s[k]+=w*ns[j][k];
        }
        return unit(s);
      });
      piece.tri.push([...ids.map(a=>p[a]),...normals]);
    });
  }
  // Profil W laminé : deux crêtes vers la route (-z), gorge médiane,
  // lèvres rentrantes, tôle réelle de 4,5 mm. Cotes en mètres.
  const profil=[[-.155,-.045],[-.150,-.065],[-.137,-.103],[-.123,-.130],
    [-.101,-.134],[-.075,-.132],[-.052,-.100],[-.026,-.057],[0,-.043],
    [.026,-.057],[.052,-.100],[.075,-.132],[.101,-.134],[.123,-.130],
    [.137,-.103],[.150,-.065],[.155,-.045]];
  const centres=[.405,.750];
  function lisse(piece,y,loin,r){
    const pr=profil; // Même section aux raccords, y compris entre deux LOD.
    const m=pr.length,n=loin?1:16,k=2*m,p=[],f=[];
    const bosses=[[-.60+.25*r(),.35+.10*r(),.007+.004*r()],
      [.40+.24*r(),.32+.10*r(),-.005-.004*r()]],phase=r()*TAU;
    for(let i=0;i<=n;i++){
      const x=-2+4*i/n;
      let d=0;
      for(const [cx,w,a] of bosses){const t=(x-cx)/w;if(Math.abs(t)<1)d+=a*(1-t*t)**2;}
      if(loin)d=0;
      // La déformation ne touche ni les abouts ni les gorges de fixation.
      const voile=loin?0:.002*Math.sin(6*x+phase)*Math.max(0,1-(x/1.6)**2)**2;
      const point=([v,z],arriere)=>[x,y+v,z+(d*(1+.28*v/.155)+voile)*((-.043-z)/.091)+(arriere?.0045:0)];
      p.push(...pr.map(q=>point(q,false)),...pr.slice().reverse().map(q=>point(q,true)));
    }
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k,c=b+k,d=a+k;
      const g=j<m-1?0:j===m-1?1:j<k-1?2:3;
      f.push([a,b,c,g],[a,c,d,g]);
    }
    for(let j=0;j<m-1;j++){
      const a=j,b=j+1,c=k-2-j,d=k-1-j,t=n*k;
      f.push([a,c,b,4],[a,d,c,4],[t+a,t+b,t+c,5],[t+a,t+c,t+d,5]);
    }
    mesh(piece,p,f);
  }
  // Triangulation d'un contour simple concave (section H) sans faces internes.
  function oreilles(q){
    const ids=q.map((_,i)=>i),f=[];
    const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(q.reduce((s,a,i)=>s+a[0]*q[(i+1)%q.length][1]-a[1]*q[(i+1)%q.length][0],0)<0)ids.reverse();
    while(ids.length>3){
      let found=false;
      for(let j=0;j<ids.length;j++){
        const a=ids[(j+ids.length-1)%ids.length],b=ids[j],c=ids[(j+1)%ids.length];
        if(orient(q[a],q[b],q[c])<=1e-12)continue;
        if(ids.some(i=>i!==a&&i!==b&&i!==c&&orient(q[a],q[b],q[i])>=-1e-12&&orient(q[b],q[c],q[i])>=-1e-12&&orient(q[c],q[a],q[i])>=-1e-12))continue;
        f.push([a,b,c]);ids.splice(j,1);found=true;break;
      }
      if(!found)throw Error('Contour non triangulable');
    }
    f.push(ids.slice());return f;
  }
  function extrusion(piece,q,point){
    const m=q.length,p=[...q.map(v=>point(v,0)),...q.map(v=>point(v,1))],f=[];
    const faces=oreilles(q);
    for(const [a,b,c] of faces)f.push([a,c,b,-1],[a+m,b+m,c+m,-2]);
    for(let i=0;i<m;i++){
      const j=(i+1)%m;
      f.push([i,j,j+m,i],[i,j+m,i+m,i]);
    }
    mesh(piece,p,f);
  }
  function poteau(piece,x){
    const a=.063,b=.006,z0=.073,z1=.085,z2=.208,z3=.220;
    const q=[[-a,z0],[a,z0],[a,z1],[b,z1],[b,z2],[a,z2],[a,z3],[-a,z3],[-a,z2],[-b,z2],[-b,z1],[-a,z1]];
    extrusion(piece,q,([u,z],t)=>[x+u,t*.865,z]);
  }
  function entretoise(piece,x,y,loin){
    // Bloc en retrait, légèrement évasé côté poteau, derrière la gorge.
    const q=loin?[[-.046,-.040],[.046,-.040],[.058,.083],[-.058,.083]]:
      [[-.037,-.040],[.037,-.040],[.047,-.030],[.057,.073],
       [.049,.083],[-.049,.083],[-.057,.073],[-.047,-.030]];
    extrusion(piece,q,([u,z],t)=>[x+u,y+(t?1:-1)*(.055+.02*(z+.04)/.123),z]);
  }
  function rond(piece,x,y,z,n,rings,phase){
    const p=[],f=[];
    for(const [dz,r] of rings)for(let i=0;i<n;i++){
      const a=phase+TAU*i/n;p.push([x+r*Math.cos(a),y+r*Math.sin(a),z+dz]);
    }
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n;
      const g=n===6?j*n+i:j;
      f.push([a,b,b+n,g],[a,b+n,a+n,g]);
    }
    const k=(rings.length-1)*n;
    for(let i=1;i<n-1;i++)f.push([0,i+1,i,-1],[k,k+i,k+i+1,-2]);
    mesh(piece,p,f);
  }
  B.poste[NOM]={
    placement:{recul:[.35,.65],pas:4,souplesse:0,rayon:2.05,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(seed(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      lisse(piece('lisse-haute',1.125,[.34,.29,.25]),centres[1],loin,r);
      lisse(piece('lisse-basse',1.125,[.315,.266,.229]),centres[0],loin,r);
      const montants=piece('poteaux-h',1.125,[.235,.208,.185]);
      const blocs=piece('entretoises',1.125,[.255,.225,.195]);
      const tetes=piece('boulons',1.125,[.37,.325,.28]);
      const rondelles=loin?null:piece('rondelles',1.125,[.27,.25,.23]);
      function boulon(x,y,z){
        const phase=r()*TAU;
        if(loin)rond(tetes,x,y,z,6,[[-.012,.018],[.001,.018]],phase);
        else{
          rond(rondelles,x,y,z,10,[[-.004,.022],[.001,.022]],0);
          rond(tetes,x,y,z,6,[[-.014,.012],[-.010,.016],[-.004,.016]],phase);
        }
      }
      for(const x of [-1,1]){
        poteau(montants,x);
        for(const y of centres){
          entretoise(blocs,x,y,loin);
          for(const dx of loin?[0]:[-.034,.034])boulon(x+dx,y,-.043);
        }
      }
      // Un seul bout porte les fixations de raccord ; aucune saillie en x.
      if(!loin)for(const y of centres)for(const dy of [-.101,.101])boulon(-1.86,y+dy,-.134);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
