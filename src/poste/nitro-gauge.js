(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, R=.020, Y=R*Math.sqrt(3)/2;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const num=(v,d)=>typeof v==='number'&&Number.isFinite(v)?v:d;
  const frac=v=>v-Math.floor(v);
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return 77;
    let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Vue de face suivant +x, hexagone de côté 20 mm, base y=0.
  const hex=r=>Array.from({length:6},(_,i)=>[Y+r*Math.cos((i+.5)*TAU/6),r*Math.sin((i+.5)*TAU/6)]);
  const at=(x,p)=>[x,p[0],p[1]];
  function tri(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  function quad(p,a,b,c,d){tri(p,a,b,c);tri(p,a,c,d);}
  // Profil fermé dans (x, rayon), parcouru du dos extérieur vers l'avant.
  // Les arêtes usinées restent nettes : les normales sont propres à chaque pan.
  function ring(p,profil){
    const loops=profil.map(([x,r])=>hex(r).map(q=>at(x,q)));
    for(let k=0;k<loops.length;k++){
      const a=loops[k],b=loops[(k+1)%loops.length];
      for(let i=0;i<6;i++){const j=(i+1)%6;quad(p,a[i],a[j],b[j],b[i]);}
    }
  }
  function prism(p,poly,x0,x1,bombe=0){
    const a=poly.map(q=>at(x0,q)),b=poly.map(q=>at(x1,q));
    for(let i=1;i<a.length-1;i++){tri(p,a[0],a[i+1],a[i]);if(!bombe)tri(p,b[0],b[i],b[i+1]);}
    if(bombe){
      const milieu=poly.reduce((q,v)=>[q[0]+v[0]/poly.length,q[1]+v[1]/poly.length],[0,0]);
      const c=at(x1+bombe,milieu), normals=poly.map(q=>unit([1,(q[0]-milieu[0])*9,(q[1]-milieu[1])*9]));
      for(let i=0;i<b.length;i++){const j=(i+1)%b.length;tri(p,c,b[i],b[j],[1,0,0],normals[i],normals[j]);}
    }
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(p,a[i],a[j],b[j],b[i]);}
  }
  // Coupe exacte d'un polygone convexe par un plan horizontal, sans doublons.
  function coupe(poly,h,haut){
    const out=[],inside=q=>haut?q[0]<=h:q[0]>=h;
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],ia=inside(a),ib=inside(b);
      if(ia)out.push(a);
      if(ia!==ib){const t=(h-a[0])/(b[0]-a[0]);out.push([h,a[1]+(b[1]-a[1])*t]);}
    }
    return out.filter((q,i)=>Math.hypot(q[0]-out[(i+out.length-1)%out.length][0],q[1]-out[(i+out.length-1)%out.length][1])>1e-10);
  }
  // Anneau d'air à reflet spéculaire, centre laissant voir le liquide.
  // Normales analytiques lissées et maillage fermé, même au LOD distant.
  function bulle(p,x,y,z,r,n,m){
    const tube=r*.20, pos=[],norm=[];
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*TAU/n,b=j*TAU/m,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
      pos.push([x+tube*sb,y+(r+tube*cb)*ca,z+(r+tube*cb)*sa]);
      norm.push([sb,cb*ca,cb*sa]);
    }
    const face=(a,b,c)=>tri(p,pos[a],pos[b],pos[c],norm[a],norm[b],norm[c]);
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      face(a,b,c);face(a,c,d);
    }
  }
  B.poste['nitro-gauge']={
    placement:{recul:[0,0],pas:.05,souplesse:0,rayon:.021,raccord:0},
    // niveauLiquide = fraction de hauteur initiale (0..1), temps en secondes.
    // decharge=true : vidange complète en .55 s à partir de cette fraction.
    // Appels indépendants : le temps anime les bulles, pas l'état global.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const t=clamp(num(o.temps,0),0,1e6), f=clamp(num(o.niveauLiquide,.72),0,1)*(o.decharge===true?Math.max(0,1-t/.55):1);
      const hasard=rng(seed(o.graine)),pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-nitro-gauge-'+nom,tri:[],mat,couleur,groupe:'nitro-gauge'};pieces.push(p);return p;}
      // Aluminium anthracite usiné, chanfrein fin, sertissage ambre.
      ring(piece('carter',1.125,[.065,.049,.036]),loin?
        [[-.005,.0189],[-.0038,R],[.0035,R],[.005,.0189],[.005,.0175],[-.005,.0175]]:
        [[-.005,.0189],[-.0045,.01965],[-.0037,R],[.0031,R],[.0042,.01965],[.005,.0189],[.005,.0175],[.0037,.01735],[-.004,.01735],[-.005,.0175]]);
      ring(piece('sertissage',1.25,[.95,.44,.095]),[[.0041,.0177],[.00485,.01785],[.00515,.01755],[.0048,.0171],[.0039,.0171]]);
      prism(piece('fond',7.375,[.018,.012,.008]),hex(.0175),-.0048,-.0034);
      const r=.0173,poly=hex(r),base=Y-r*Math.sqrt(3)/2,haut=Y+r*Math.sqrt(3)/2,h=base+(haut-base)*f;
      if(h-base<.000045)return pieces;
      const limite=Math.max(base,h-.00032),vol=coupe(poly,h,true);
      if(limite-base>.000045)prism(piece('liquide',16,[.70,.265,.040]),coupe(poly,limite,true),-.0032,.0020,loin?0:.00045);
      const surface=limite-base>.000045?coupe(vol,limite,false):vol;
      prism(piece('menisque',17,[.99,.57,.17]),surface,-.0032,.00215);
      if(h-base<.0028)return pieces;
      let air;
      for(let i=0;i<(loin?2:8);i++){
        const nBulles=loin?2:8;
        const taille=(.00048+.00070*hasard())*(loin?1.18:1),phase=frac((i+.80*hasard())/nBulles+t*(.45+.32*hasard()));
        const u=hasard()*2-1, marge=taille*1.35;
        if(h-base<=2*marge)continue;
        const y=base+marge+(h-base-2*marge)*phase;
        const bord=r-Math.max(Math.abs(y-Y-marge),Math.abs(y-Y+marge))/Math.sqrt(3);
        const z=u*Math.max(0,bord-marge)*.89;
        const a=taille*(.20+.80*Math.min(1,phase*9,(1-phase)*9));
        if(!air)air=piece('bulles',1.25,[.94,.76,.39]);
        bulle(air,.00264,y,z,a,loin?5:12,loin?3:6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
