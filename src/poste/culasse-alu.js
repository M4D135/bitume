(function(B){'use strict';B.poste=B.poste||{};
  // Culasse ouverte, six paires de soupapes. Cotes en mètres, x avant, y haut.
  const TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){
    face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);
  }
  // Profil fermé (rayon, hauteur), parcouru vers le haut à l'extérieur.
  // Les normales sont lissées autour de l'axe, mais les arêtes d'usinage restent nettes.
  function tube(p,x,y,z,profil,n,port=false){
    const orient=a=>port?[a[0],-a[2],a[1]]:a;
    const angles=Array.from({length:n},(_,i)=>[Math.cos(i*TAU/n),Math.sin(i*TAU/n)]);
    const pts=profil.map(([r,h])=>angles.map(([c,s])=>{
      const a=orient([r*c,h,r*s]);return [x+a[0],y+a[1],z+a[2]];
    }));
    for(let i=0;i<profil.length;i++){
      const k=(i+1)%profil.length,dr=profil[k][0]-profil[i][0],dh=profil[k][1]-profil[i][1];
      const normals=angles.map(([c,s])=>unit(orient([dh*c,-dr,dh*s])));
      for(let j=0;j<n;j++){
        const l=(j+1)%n;
        quad(p,pts[i][j],pts[k][j],pts[k][l],pts[i][l],normals[j],normals[j],normals[l],normals[l]);
      }
    }
  }
  function contour(x,z,c,y){
    return c?[[x,y,z-c],[x-c,y,z],[-x+c,y,z],[-x,y,z-c],[-x,y,-z+c],[-x+c,y,-z],[x-c,y,-z],[x,y,-z+c]]:
      [[x,y,z],[-x,y,z],[-x,y,-z],[x,y,-z]];
  }
  // Profils de fonderie rectangulaires chanfreinés; cavité réelle en partie haute.
  function coque(p,profils,ferme){
    const rings=profils.map(([x,z,c,y])=>contour(x,z,c,y)),n=rings[0].length;
    const bandes=ferme?rings.length:rings.length-1;
    for(let i=0;i<bandes;i++){
      const a=rings[i],b=rings[(i+1)%rings.length];
      for(let j=0;j<n;j++){const k=(j+1)%n;quad(p,a[j],b[j],b[k],a[k]);}
    }
    if(!ferme){
      const a=rings[0],b=rings[rings.length-1];
      for(let j=1;j<n-1;j++){face(p,a[0],a[j],a[j+1]);face(p,b[0],b[j+1],b[j]);}
    }
  }
  function boite(p,x0,x1,y0,y1,z0,z1){
    coque(p,[[x1-x0,z1-z0,0,y0],[x1-x0,z1-z0,0,y1]].map(([x,z,c,y])=>[x/2,z/2,c,y]),false);
    // La primitive est créée à l'origine; translater exclusivement ses 12 triangles.
    const dx=(x0+x1)/2,dz=(z0+z1)/2;
    for(const t of p.tri.slice(-12))for(let i=0;i<3;i++)t[i]=[t[i][0]+dx,t[i][1],t[i][2]+dz];
  }
  // Nervure triangulaire de fonderie, avec pente vers le guide.
  function nervure(p,x,w,z0,z1,y,h){
    const a=[x-w/2,y,z0],b=[x+w/2,y,z0],c=[x+w/2,y,z1],d=[x-w/2,y,z1];
    const e=[x-w/2,y+h,z1],f=[x+w/2,y+h,z1];
    // Orienter les faces du prisme quelle que soit la direction de la pente.
    const center=[x,y+h/3,(z0+2*z1)/3];
    for(const t of [[a,b,c],[a,c,d],[a,e,f],[a,f,b],[d,c,f],[d,f,e],[a,d,e],[b,f,c]]){
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0]));
      if(n.reduce((v,k,i)=>v+k*(t[0][i]-center[i]),0)<0)face(p,t[0],t[2],t[1]);
      else face(p,...t);
    }
  }
  function bouchon(p,x,y,z,r,n){
    const a=[],b=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n;a.push([x+r*Math.cos(t),y-r*Math.sin(t),z]);
      b.push([x+r*Math.cos(t),y-r*Math.sin(t),z+.001]);
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[i],b[i],b[j],a[j]);}
    for(let i=1;i<n-1;i++){face(p,a[0],a[i],a[i+1]);face(p,b[0],b[i+1],b[i]);}
  }
  function hash(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['culasse-alu']={
    placement:{recul:[1.5,5],pas:8,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const seed=hash(o.graine),pieces=[];
      const nuance=(Math.imul(seed^0x9e3779b9,0x85ebca6b)>>>0)/4294967296;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-culasse-alu-'+nom,tri:[],mat,couleur,groupe:'culasse-alu'};pieces.push(p);return p;};
      const brut=piece('fonderie',7,[.35+.055*nuance,.36+.055*nuance,.37+.055*nuance]);
      const cuivre=piece('joint-cuivre',1.125,[.62,.28,.13]);
      const guides=piece('guides',loin?1.25:1.125,[.47,.49,.50]);
      const c=loin?0:.012;
      coque(cuivre,[[.25,.125,c,0],[.25,.125,c,.003],[.222,.098,c,.003],[.222,.098,c,0]],true);
      if(loin){
        coque(brut,[[.247,.116,0,.0028],[.247,.116,0,.074],[.219,.090,0,.074],[.219,.090,0,.043]],false);
        for(let i=0;i<6;i++)for(const s of [-1,1]){
          tube(guides,(i-2.5)*.073,.043,s*.051,[[.013,0],[.010,.043],[.0045,.043],[.0045,0]],4);
        }
        return pieces;
      }
      coque(brut,[[.247,.116,.012,.0028],[.249,.116,.011,.008],[.244,.110,.014,.038],
        [.246,.114,.011,.068],[.241,.109,.010,.074],[.217,.088,.010,.074],[.217,.088,.010,.043]],false);
      const plan=piece('plan-usine',1.25,[.48,.49,.50]);
      coque(plan,[[.241,.109,.010,.0739],[.241,.109,.010,.076],[.220,.091,.010,.076],[.220,.091,.010,.0739]],true);
      const assises=piece('assises',1.25,[.72,.71,.67]);
      const rondelles=piece('rondelles-cuivre',1.125,[.69,.32,.15]);
      const bossages=piece('bossages',1.125,[.31,.32,.33]);
      const fonds=piece('fonds-orifices',7,[.047,.042,.038]);
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.073;
        for(const s of [-1,1]){
          const z=s*.051,largeur=s>0?1.06:.94,hauteur=s>0?.003:-.002;
          const siege=profil=>profil.map(([r,h])=>[r*largeur,h]);
          tube(rondelles,x,.043,z,siege([[.017,0],[.017,.0026],[.0138,.0026],[.0138,0]]),6);
          tube(assises,x,.0455,z,siege([[.014,0],[.014,.005],[.0118,.0085],[.009,.0085],[.009,0]]),8);
          tube(guides,x,.0456,z,siege([[.0089,0],[.0089,.037+hauteur],[.0074,.0414+hauteur],[.0045,.0414+hauteur],[.0045,0]]),10);
          nervure(brut,x,.013,s*.069,s*.091,.0431,.016);
        }
        // Six orifices de collecteur côté droit, et nervures de fonderie opposées.
        tube(bossages,x,.048,.105,[[.021,0],[.019,.017],[.013,.017],[.013,0]],8,true);
        bouchon(fonds,x,.048,.115,.0126,8);
        boite(brut,x-.005,x+.005,.012,.062,-.121,-.108);
        if(i<5)nervure(brut,x+.0365,.009,.106,.122,.009,.045);
      }
      // Galerie d'huile surélevée, interrompue au droit des accès de fixation.
      for(const x of [-.146,0,.146])boite(brut,x-.043,x+.043,.0429,.054,-.008,.008);
      for(const s of [-1,1])nervure(brut,s*.224,.012,-.021,.021,.0431,.017);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
