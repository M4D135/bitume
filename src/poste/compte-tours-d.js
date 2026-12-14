(function(B){'use strict';B.poste=B.poste||{};
  const NOM='compte-tours-d', R=.055, TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const pt=(x,r,a)=>[x,R+r*Math.cos(a),r*Math.sin(a)];
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 588;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Profil axial (x,r), du dos vers la face visible depuis -x. Les profils
  // annulaires se referment à l'intérieur, sans disque fictif au milieu.
  function tour(piece,profil,n,ferme=false){
    const rings=profil.map(([x,r],i)=>{
      if(!r)return {p:[pt(x,0,0)],n:[[i===0?1:-1,0,0]]};
      const prev=profil[i===0?(ferme?profil.length-1:0):i-1];
      const next=profil[i===profil.length-1?(ferme?0:i):i+1];
      const a=unit([r-prev[1],prev[0]-x,0]), b=unit([next[1]-r,x-next[0],0]);
      const nr=unit([a[0]+b[0],a[1]+b[1],0]);
      const p=[],norm=[];
      for(let j=0;j<n;j++){const t=TAU*j/n;p.push(pt(x,r,t));norm.push([nr[0],nr[1]*Math.cos(t),nr[1]*Math.sin(t)]);}
      return {p,n:norm};
    });
    function face(a,i,b,j,c,k){piece.tri.push([a.p[i],b.p[j],c.p[k],a.n[i],b.n[j],c.n[k]]);}
    for(let i=0;i<rings.length-(ferme?0:1);i++){
      const a=rings[i],b=rings[(i+1)%rings.length];
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        if(a.p.length===1)face(a,0,b,j,b,k);
        else if(b.p.length===1)face(a,j,b,0,a,k);
        else{face(a,j,b,j,b,k);face(a,j,b,k,a,k);}
      }
    }
  }
  // Polyèdres convexes : normales moyennées par angle, jamais entre deux
  // graduations. La face arrière est fermée et les arêtes orientées.
  function poly(piece,p,f){
    const c=p[0].map((_,i)=>p.reduce((s,v)=>s+v[i],0)/p.length);
    const ns=p.map(()=>[0,0,0]);
    for(const t of f){
      let v=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(dot(v,sub(p[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];v=v.map(x=>-x);}
      const n=unit(v);
      for(let k=0;k<3;k++){
        const i=t[k],a=sub(p[t[(k+1)%3]],p[i]),b=sub(p[t[(k+2)%3]],p[i]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
        for(let j=0;j<3;j++)ns[i][j]+=w*n[j];
      }
    }
    const n=ns.map(unit);
    for(const [a,b,c] of f)piece.tri.push([p[a],p[b],p[c],n[a],n[b],n[c]]);
  }
  function prism(piece,contour,a,x0,x1,retrait=1){
    const ca=Math.cos(a),sa=Math.sin(a),p=[],f=[],n=contour.length;
    const centre=contour[0].map((_,i)=>contour.reduce((s,v)=>s+v[i],0)/n);
    for(const x of [x0,x1])for(const [r,w] of contour){
      const k=x===x0?1:retrait,u=centre[0]+(r-centre[0])*k,v=centre[1]+(w-centre[1])*k;
      p.push([x,R+u*ca-v*sa,u*sa+v*ca]);
    }
    for(let j=1;j<n-1;j++)f.push([0,j,j+1],[n,n+j,n+j+1]);
    for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,k+n],[j,k+n,j+n]);}
    poly(piece,p,f);
  }
  function trait(piece,a,r,l,w,loin){
    if(loin){
      const c=Math.cos(a),s=Math.sin(a),p=[];
      for(const [u,v] of [[r-l/2,-w/2],[r+l/2,-w/2],[r+l/2,w/2],[r-l/2,w/2]])p.push([.00712,R+u*c-v*s,u*s+v*c]);
      p.push([.00635,R+r*c,r*s]);
      poly(piece,p,[[0,1,2],[0,2,3],[0,1,4],[1,2,4],[2,3,4],[3,0,4]]);return;
    }
    const d=w*.18,L=l/2,W=w/2;
    prism(piece,[[r-L,-W+d],[r-L+d,-W],[r+L-d,-W],[r+L,-W+d],
      [r+L,W-d],[r+L-d,W],[r-L+d,W],[r-L,W-d]],a,.00712,.00634,.86);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.055,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const boitier=piece('boitier',7.375,[.033,.031,.028]);
      tour(boitier,loin?[[.030,0],[.030,.051],[.0087,.051],[.0087,0]]:
        [[.030,0],[.030,.048],[.0285,.051],[.010,.051],[.009,.0525],[.005,.0525],[.005,.0498],[.027,.0498],[.027,0]],loin?16:40);
      const chrome=piece('lunette',1.25,[.57,.55,.51]);
      tour(chrome,loin?[[.008,.055],[-.001,.055],[-.001,.0495],[.008,.0495]]:
        [[.008,.0534],[.006,.055],[.001,.055],[-.001,.0542],[-.002,.0526],[-.0015,.0506],[.0005,.0495],[.0065,.0495],[.008,.051]],loin?20:64,true);
      const fond=piece('fond',18.125,[.012,.013,.014]);
      tour(fond,[[.0085,0],[.0085,.0494],[.007,.0494],[.007,0]],loin?16:40);
      if(!loin){
        const joint=piece('joint',7.25,[.021,.020,.019]);
        tour(joint,[[.0065,.050],[.0036,.050],[.003,.0488],[.0065,.0488]],32,true);
      }
      const ivoire=piece('traits-ivoire',18.125,[.63,.57,.46]);
      const roux=piece('traits-roux',18.125,[.59,.102,.026]);
      // 50 index, arc de 280 degrés. Un long tous les cinq, zone haute en rouge passé.
      for(let i=0;i<50;i++){
        const a=(140-280*i/49)*Math.PI/180,grand=i%5===0||i===49;
        const l=grand?.0084:.0045,w=grand?.00135:.00076;
        trait(i>=43?roux:ivoire,a,.0463-l/2,l,w,loin);
      }
      const orange=piece('aiguille',17,[.87,.22,.025]);
      const a=(-38+(r()-.5)*8)*Math.PI/180;
      prism(orange,[[-.0105,-.0019],[.005,-.00145],[.041,-.00035],[.041,.00035],[.005,.00145],[-.0105,.0019]],a,.0044,.0028,.91);
      const moyeu=piece('moyeu',1.125,[.27,.25,.23]);
      tour(moyeu,loin?[[.005,0],[.005,.006],[.0014,.005],[.0014,0]]:
        [[.005,0],[.005,.0057],[.003,.006],[.0018,.0055],[.0011,.0042],[.0011,0]],loin?8:20);
      const verre=piece('verre',1.25,[.72,.79,.82]);
      // Alpha séparé comme la bulle du véhicule : le monteur doit conserver
      // ce champ dans la passe translucide (sinon le verre masque les traits).
      verre.alpha=.075;
      tour(verre,loin?[[ -.0022,0],[.00085,.0498],[.0001,.0498],[-.003,0]]:
        [[-.0022,0],[-.0018,.018],[-.0009,.032],[.00025,.045],[.00085,.0498],
          [.0001,.0498],[-.0005,.045],[-.00165,.032],[-.00255,.018],[-.003,0]],loin?14:32);
      if(!loin){
        const poussiere=piece('poussiere',18.125,[.070,.057,.043]);
        // Accumulation discrète dans le bas du fond, hors des index.
        for(let i=0;i<17;i++){
          const ang=Math.PI+(r()-.5)*1.25,rr=.034+.011*r(),w=.00012+.00024*r();
          prism(poussiere,[[rr-w,-w*.45],[rr+w,-w*.4],[rr+w*.3,w*.65]],ang,.00709,.00696,.72);
        }
        const usure=piece('micro-eclats',1.125,[.37,.35,.32]);
        for(let i=0;i<11;i++){
          const ang=TAU*r(),rr=.0526+(r()-.5)*.0004,w=.0001+r()*.00015,l=.00025+r()*.00055;
          prism(usure,[[rr-w,-l],[rr+w*.8,-l*.55],[rr+w,l*.65],[rr-w*.4,l]],ang,-.00198,-.00212,.78);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
