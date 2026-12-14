(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='capot-roue-vente', PI=Math.PI, TAU=2*PI;
  // Arche droite : x avant, y haut, z extérieur. Pieds au plan local y=0.
  // Pneu de référence R=0,190 m ; rayon libre minimal 0,220 m, corde comprise.
  // Profil (rayon, z) fermé : bride de pose, épaulement évasé, ourlet roulé,
  // retour de la tôle de 3 mm. La portée hors tout suivant x vaut 0,500 m.
  const PROFIL=[
    [.250,-.080],[.250,-.076],[.247,-.074],[.239,-.074],
    [.238,-.071],[.239,-.060],[.242,-.046],[.242,-.025],
    [.240,.006],[.236,.034],[.230,.060],[.230,.070],
    [.229,.077],[.2255,.080],[.2216,.077],[.2204,.073],
    [.222,.069],[.226,.067],[.227,.060],[.233,.034],
    [.237,.006],[.239,-.025],[.239,-.045],[.236,-.059],
    [.235,-.075],[.239,-.080]
  ];
  const LOD=[
    [.250,-.080],[.250,-.074],[.239,-.074],[.230,.070],
    [.226,.080],[.222,.073],[.227,.060],[.235,-.080]
  ];
  const unit=(a)=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const mel=(a,b)=>unit(a.map((v,i)=>v+b[i]));
  const croix2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const ajouter=(p,a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
  function empreinte(graine){
    if(typeof graine==='number'&&Number.isFinite(graine))return graine>>>0;
    if(typeof graine==='string'){
      let h=2166136261;
      for(let i=0;i<graine.length;i++)h=Math.imul(h^graine.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 168;
  }
  function tirage(s){
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Triangulation des bouchons concaves dans le plan du profil (CCW).
  function oreilles(p){
    const ids=p.map((_,i)=>i), f=[];
    while(ids.length>3){
      let coupe=false;
      for(let i=0;i<ids.length;i++){
        const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];
        if(croix2(p[a],p[b],p[c])<=1e-12)continue;
        if(ids.some(j=>j!==a&&j!==b&&j!==c&&croix2(p[a],p[b],p[j])>=-1e-12&&
          croix2(p[b],p[c],p[j])>=-1e-12&&croix2(p[c],p[a],p[j])>=-1e-12))continue;
        f.push([a,b,c]);ids.splice(i,1);coupe=true;break;
      }
      if(!coupe)throw new Error('Profil non simple');
    }
    f.push(ids);return f;
  }
  // Normales analytiques en (radial, axial), lissées au congé ; les plis
  // francs gardent leurs propres normales (notamment la bride de fixation).
  function normalesProfil(p,ferme){
    const n=p.length, k=ferme?n:n-1;
    const faces=Array.from({length:k},(_,i)=>{
      const a=p[i],b=p[(i+1)%n];return unit([b[1]-a[1],a[0]-b[0]]);
    });
    return faces.map((v,i)=>{
      const avant=i>0?faces[i-1]:ferme?faces[k-1]:v;
      const apres=i+1<k?faces[i+1]:ferme?faces[0]:v;
      return [dot(v,avant)>.52?mel(v,avant):v,dot(v,apres)>.52?mel(v,apres):v];
    });
  }
  function cercle(a){return [Math.cos(a),Math.sin(a)];}
  const orienter=(n,c)=>[n[0]*c[0],n[0]*c[1],n[1]];
  function coque(piece,profil,n){
    const m=profil.length, normals=normalesProfil(profil,true);
    const angles=Array.from({length:n+1},(_,i)=>i===0?[1,0]:i===n?[-1,0]:cercle(i*PI/n));
    const points=angles.map(c=>profil.map(p=>orienter(p,c)));
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const k=(j+1)%m, [u,v]=normals[j],a=points[i][j],b=points[i+1][j],c=points[i+1][k],d=points[i][k];
      const na=orienter(u,angles[i]),nb=orienter(u,angles[i+1]),nc=orienter(v,angles[i+1]),nd=orienter(v,angles[i]);
      ajouter(piece,a,b,c,na,nb,nc);ajouter(piece,a,c,d,na,nc,nd);
    }
    const bas=[0,-1,0];
    for(const [a,b,c] of oreilles(profil)){
      ajouter(piece,points[0][a],points[0][b],points[0][c],bas,bas,bas);
      ajouter(piece,points[n][a],points[n][c],points[n][b],bas,bas,bas);
    }
  }
  // Têtes de rivet aveugle, avec épaulement et empreinte de mandrin creuse.
  function rivet(piece,angle,loin,rotation){
    const pas=PI/(loin?14:30),r=.244*Math.cos(pas/2)/Math.cos(angle%pas-pas/2);
    const cx=r*Math.cos(angle),cy=r*Math.sin(angle);
    const n=loin?4:8;
    const profil=loin?[[.0036,-.076],[.0036,-.071]]:
      [[.0037,-.076],[.0037,-.0733],[.0028,-.0708],[.0011,-.0705]];
    const angles=Array.from({length:n},(_,i)=>cercle(rotation+i*TAU/n));
    const points=profil.map(([r,z])=>angles.map(c=>[cx+r*c[0],cy+r*c[1],z]));
    const normals=normalesProfil(profil,false);
    for(let j=0;j<profil.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n, [u,v]=normals[j];
      const a=points[j][i],b=points[j][k],c=points[j+1][k],d=points[j+1][i];
      const na=orienter(u,angles[i]),nb=orienter(u,angles[k]),nc=orienter(v,angles[k]),nd=orienter(v,angles[i]);
      ajouter(piece,a,b,c,na,nb,nc);ajouter(piece,a,c,d,na,nc,nd);
    }
    const bas=[0,0,-1],haut=[0,0,1],p=points[0],q=points[points.length-1];
    for(let i=1;i<n-1;i++)ajouter(piece,p[0],p[i+1],p[i],bas,bas,bas);
    if(loin){for(let i=1;i<n-1;i++)ajouter(piece,q[0],q[i],q[i+1],haut,haut,haut);}
    else{
      const centre=[cx,cy,-.0717];
      for(let i=0;i<n;i++){
        const k=(i+1)%n,a=q[i],b=q[k],u=a.map((v,j)=>v-centre[j]),v=b.map((v,j)=>v-centre[j]);
        const normal=unit([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
        ajouter(piece,centre,a,b,haut,normal,normal);
      }
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.54,souplesse:0,rayon:.27,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=tirage(empreinte(o.graine));
      const teinte=.020+.003*r();
      const carbone={nom:'poste-'+NOM+'-coque',tri:[],mat:7.125,couleur:[teinte,teinte*.99,teinte*1.03],groupe:NOM};
      const inox={nom:'poste-'+NOM+'-rivets',tri:[],mat:1.125,couleur:[.42,.43,.45],groupe:NOM};
      coque(carbone,loin?LOD:PROFIL,loin?14:30);
      for(let i=0;i<9;i++){
        const angle=.14+(PI-.28)*i/8+.008*(r()-.5),rotation=r()*TAU;
        if(!loin||i%4===0)rivet(inox,angle,loin,rotation);
      }
      return [carbone,inox];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
