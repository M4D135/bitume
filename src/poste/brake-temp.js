(function(B){'use strict';B.poste=B.poste||{};
  // Vue de dessus, +x avant, +z droite ; dimensions en mètres.
  const TAU=2*Math.PI, DEMI=.0065;
  const DEFAUT=[.36,.62,.86,.97], ROUES=['avg','avd','arg','ard'];
  const clamp=(v,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):d;
  const positif=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,v):0;
  const unit=(r,y)=>{const l=Math.hypot(r,y);return [r/l,y/l];};
  const normale=(n,a)=>[n[0]*Math.cos(a),n[1],n[0]*Math.sin(a)];
  const moyenne=(a,b)=>a[0]*b[0]+a[1]*b[1]>.25?unit(a[0]+b[0],a[1]+b[1]):b;

  // Solide de révolution : anneaux montants, bouchons plans ou coniques.
  // Les plis des bouchons restent nets ; les flancs et le dôme sont lissés.
  function disque(p,x,z,n,anneaux,bas,haut){
    const angles=Array.from({length:n},(_,i)=>TAU*i/n);
    const points=anneaux.map(([r,y])=>angles.map(a=>[x+r*Math.cos(a),y,z+r*Math.sin(a)]));
    const profils=anneaux.slice(1).map(([r,y],i)=>unit(y-anneaux[i][1],anneaux[i][0]-r));
    const premier=anneaux[0], dernier=anneaux[anneaux.length-1];
    const nb=bas===null?[0,-1]:unit(premier[1]-bas,-premier[0]);
    const nh=haut===null?[0,1]:unit(haut-dernier[1],dernier[0]);
    const add=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let k=0;k<profils.length;k++){
      const a=points[k],b=points[k+1],f=profils[k];
      const g=k?moyenne(profils[k-1],f):f;
      const h=k+1<profils.length?moyenne(profils[k+1],f):haut!==null?moyenne(nh,f):f;
      for(let i=0;i<n;i++){
        const j=(i+1)%n, gi=normale(g,angles[i]),gj=normale(g,angles[j]);
        const hi=normale(h,angles[i]),hj=normale(h,angles[j]);
        add(a[i],b[i],b[j],gi,hi,hj);add(a[i],b[j],a[j],gi,hj,gj);
      }
    }
    function cap(estHaut,y,nr){
      const a=estHaut?points[points.length-1]:points[0], vertical=[0,estHaut?1:-1,0];
      if(y===null){
        for(let i=1;i<n-1;i++){
          if(estHaut)add(a[0],a[i+1],a[i],vertical,vertical,vertical);
          else add(a[0],a[i],a[i+1],vertical,vertical,vertical);
        }
      }else{
        const centre=[x,y,z];
        const bord=estHaut&&profils.length?moyenne(profils[profils.length-1],nr):nr;
        for(let i=0;i<n;i++){
          const j=(i+1)%n,ni=normale(bord,angles[i]),nj=normale(bord,angles[j]);
          if(estHaut)add(centre,a[j],a[i],vertical,nj,ni);
          else add(centre,a[i],a[j],vertical,ni,nj);
        }
      }
    }
    cap(false,bas,nb);cap(true,haut,nh);
  }
  B.poste['brake-temp']={
    placement:{recul:[0,0],pas:.032,souplesse:0,rayon:.016,raccord:0},
    // temperatures : [avant gauche, avant droite, arrière gauche, arrière droite], 0..1.
    // temps : secondes écoulées depuis cette mesure, sans réchauffement.
    // Recalcul pur ; la constante de refroidissement est 35 s.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?8:32;
      const entree=Array.isArray(o.temperatures)?o.temperatures:DEFAUT;
      const decay=Math.exp(-positif(o.temps)/35),pieces=[],parNom=Object.create(null);
      const piece=(nom,mat,couleur)=>parNom[nom]||(pieces.push(parNom[nom]={nom:'poste-brake-temp-'+nom,tri:[],mat,couleur,groupe:'brake-temp'}),parNom[nom]);
      const corps=piece('corps',1.125,[.058,.039,.026]);
      for(let i=0;i<4;i++){
        const x=i<2?DEMI:-DEMI,z=i%2?DEMI:-DEMI;
        const t=clamp(entree[i],DEFAUT[i])*decay;
        disque(corps,x,z,n,loin?[[.005,.00072]]:[[.00465,0],[.005,.00028],[.00479,.00072]],loin?0:null,null);
        disque(piece('fond',7,[.012,.009,.007]),x,z,loin?8:24,[[.00455,.00082]],.00063,null);
        if(t>=1e-5){
          const q=clamp((t-.35)/.6,0), m=q*q*(3-2*q);
          const r=.00428*Math.sqrt(t), c=[.98,.47-.445*m,.018-.012*m];
          disque(piece('remplissage-'+ROUES[i],17,c),x,z,n,loin?[[r,.00098]]:[[r,.00094],[r*.65,.00118]],loin?.00065:.00076,loin?null:.00132);
        }
        if(t>.8){
          const h=(t-.8)/.2;
          // Deux couronnes opaques en dégradé discret : aucun shader imposé.
          disque(piece('halo-externe',7,[.075,.010,.003]),x,z,n,[[.005+.00105*h,.00012]],0,null);
          if(!loin)disque(piece('halo-interne',17,[.62,.052,.006]),x,z,n,[[.005+.00050*h,.00021]],0,null);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
