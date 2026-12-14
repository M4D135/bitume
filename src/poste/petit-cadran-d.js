(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='petit-cadran-d', TAU=2*Math.PI, H=.0275;
  const palette={
    boitier:[7.375,[.012,.011,.010]], lunette:[1.25,[.34,.30,.26]],
    joint:[7.25,[.022,.019,.016]], traits:[18.125,[.30,.245,.17]],
    aiguille:[17,[.53,.085,.014]], moyeu:[7,[.033,.027,.022]],
    traitsUses:[18.125,[.19,.15,.105]],
    poussiere:[18.125,[.095,.071,.047]], rayures:[1.125,[.18,.15,.12]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const p=(x,r,a)=>[x,H+r*Math.cos(a),r*Math.sin(a)];
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Profil de révolution : de la face vers le dos, ou contour fermé de la lunette.
  // Normales analytiques par méridien; les disques plans gardent leur normale axiale.
  function tour(piece,profil,n,ferme=false){
    const m=profil.length, k=ferme?m:m-1;
    const seg=Array.from({length:k},(_,i)=>{const a=profil[i],b=profil[(i+1)%m];return unit([a[1]-b[1],b[0]-a[0]]);});
    const norm=profil.map((v,i)=>{
      if(v[1]===0)return i===0?[-1,0]:[1,0];
      const a=seg[(i+k-1)%k],b=seg[i%k];return unit([a[0]+b[0],a[1]+b[1]]);
    });
    const points=profil.map(([x,r])=>Array.from({length:n},(_,i)=>p(x,r,i*TAU/n)));
    const normale=(i,j,s)=>{const a=j*TAU/n,v=s||norm[i];return [v[0],v[1]*Math.cos(a),v[1]*Math.sin(a)];};
    for(let i=0;i<k;i++){
      const l=(i+1)%m, cap=profil[i][1]===0||profil[l][1]===0;
      for(let j=0;j<n;j++){
        const h=(j+1)%n,a=points[i][j],b=points[i][h],c=points[l][h],d=points[l][j];
        const s=cap?seg[i]:null,na=normale(i,j,s),nb=normale(i,h,s),nc=normale(l,h,s),nd=normale(l,j,s);
        if(profil[i][1]!==0)piece.tri.push([a,b,c,na,nb,nc]);
        if(profil[l][1]!==0)piece.tri.push([a,c,d,na,nc,nd]);
      }
    }
  }
  // Petits solides convexes; les plis restent nets, sans lissage entre pièces.
  function solide(piece,pts,faces){
    const centre=[0,1,2].map(j=>pts.reduce((s,v)=>s+v[j],0)/pts.length);
    for(const f of faces){
      let a=pts[f[0]],b=pts[f[1]],c=pts[f[2]],n=unit(cross(sub(b,a),sub(c,a)));
      if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=n.map(v=>-v);}
      piece.tri.push([a,b,c,n,n,n]);
    }
  }
  function prisme(piece,poly,x0,x1){
    const n=poly.length,pts=[x0,x1].flatMap(x=>poly.map(([y,z])=>[x,H+y,z])),f=[];
    for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i,n+i+1]);
    for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,n+j],[i,n+j,n+i]);}
    solide(piece,pts,f);
  }
  const plan=(a,r,t)=>[r*Math.cos(a)-t*Math.sin(a),r*Math.sin(a)+t*Math.cos(a)];
  function trait(piece,a,r0,r1,w,loin){
    if(loin){
      // Prisme à section triangulaire : huit triangles par trait.
      const pts=[r0,r1].flatMap(r=>[[-.00008,-w/2],[-.00008,w/2],[-.00046,0]].map(([x,t])=>{const q=plan(a,r,t);return [x,H+q[0],q[1]];}));
      solide(piece,pts,[[0,1,2],[3,4,5],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
    }else{
      prisme(piece,[plan(a,r0,-w/2),plan(a,r1,-w/2),plan(a,r1,w/2),plan(a,r0,w/2)],-.00006,-.00042);
    }
  }
  function eclat(piece,x,a,r,dr,dt,h){
    const pts=[plan(a,r-dr,0),plan(a,r+dr,-dt),plan(a,r+dr,dt)].map(q=>[x,H+q[0],q[1]]);
    const q=plan(a,r,0);pts.push([x-h,H+q[0],q[1]]);
    solide(piece,pts,[[0,1,2],[0,1,3],[1,2,3],[2,0,3]]);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.055,souplesse:0,rayon:.0275,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[];
      const piece=nom=>{const [mat,couleur]=palette[nom],p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
      const n=loin?20:64;
      tour(piece('boitier'),loin?[[0,0],[0,.0260],[.017,.0260],[.017,0]]:
        [[0,0],[0,.0258],[.001,.0262],[.014,.0262],[.017,.0258],[.017,0]],n);
      tour(piece('lunette'),loin?[[-.0027,.0255],[-.0039,.0275],[.001,.0275],[.001,.0255]]:
        [[-.0027,.0255],[-.00375,.02575],[-.00425,.02615],[-.0042,.02665],[-.0037,.0272],[-.0025,.0275],[.001,.0275],[.0015,.0255]],n,true);
      if(!loin)tour(piece('joint'),[[-.0004,.02495],[-.001,.02548],[.0001,.02548],[.0001,.02495]],48,true);
      const graduations=piece('traits'), uses=loin?graduations:piece('traitsUses');
      for(let i=0;i<20;i++){
        const a=(-135+270*i/19)*Math.PI/180,grand=i%5===0||i===19;
        const use=i===6||i===14||i===17;
        trait(use?uses:graduations,a,grand?.0182:.0200,.0228,(grand?.00060:.00034)*(use?.84:1),loin);
      }
      // Aiguille basse, contrepoids court; seule sa position varie avec la graine.
      const a=(-64+115*r())*Math.PI/180;
      const pol=loin?[plan(a,-.0037,-.00075),plan(a,.0158,-.00022),plan(a,.0182,0),plan(a,-.0037,.00075)]:
        [plan(a,-.0037,-.00075),plan(a,.001,-.00063),plan(a,.0182,0),plan(a,.001,.00063),plan(a,-.0037,.00075)];
      prisme(piece('aiguille'),pol,-.0008,-.00165);
      tour(piece('moyeu'),loin?[[-.0023,0],[-.0023,.0024],[-.00065,.0024],[-.00065,0]]:
        [[-.0028,0],[-.0028,.0015],[-.00235,.00265],[-.00065,.00265],[-.00065,0]],loin?6:20);
      if(!loin){
        const poussiere=piece('poussiere'),rayures=piece('rayures');
        // Poussière en périphérie, essentiellement dans la partie basse du cadran.
        for(let i=0;i<19;i++){
          const a=Math.PI+(r()-.5)*3.1,rr=.02420+r()*.00060;
          eclat(poussiere,-.000025,a,rr,.000055+r()*.00007,.000035+r()*.00005,.000035);
        }
        // Fines traces tangentielles sur le chrome, concentrées sur deux zones.
        for(let i=0;i<10;i++){
          const a=(i<6?-.95:2.1)+(r()-.5)*.37,rr=.02622+r()*.00022;
          eclat(rayures,-.00427,a,rr,.000024+r()*.00002,.00019+r()*.00023,.000012);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
