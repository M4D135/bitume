(function(B){'use strict';B.poste=B.poste||{};
  // Deux profils fermés, sans dérives (poste indépendant). x avant, y haut.
  const nom = 'aileron-avant-e';
  const profil = [ // fraction de corde depuis le nez, hauteur en mètres
    [0,.016],[.003,.021],[.013,.0255],[.035,.0285],[.08,.030],
    [.16,.030],[.30,.029],[.48,.0275],[.66,.026],[.82,.0245],
    [.94,.023],[.985,.022],[1,.021],[.995,.0195],[.98,.0185],
    [.94,.016],[.82,.011],[.65,.005],[.48,.001],[.32,0],
    [.19,.001],[.10,.003],[.045,.006],[.013,.010],[.003,.013]
  ];
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => {const d=Math.hypot(...a);return a.map(v=>v/d);};
  function plan(suffixe,flap,loin) {
    const p = {nom:'poste-'+nom+'-'+suffixe,tri:[],mat:16,couleur:flap?[.70,.60,.48]:[.72,.62,.50],groupe:nom};
    const sections = loin?[-.95,-.78,0,.78,.95]:[-.95,-.91,-.82,-.68,0,.68,.82,.91,.95];
    const contour = loin?[0,1,2,4,6,9,12,13,15,17,19,21,23,24].map(i=>profil[i]):profil;
    const n=contour.length;
    const rings=sections.map(z=>contour.map(([t,h])=>{
      const bout=Math.max(0,(Math.abs(z)-.68)/.27);
      const levee=.004*bout*bout;
      return [flap?-.162-.17*t:.15-.30*t,(flap?.019+.62*h+.016*t:h)+levee,z];
    }));
    // Normale analytique au profil, à partir de tangentes unitaires de part et d'autre.
    // La tangente en envergure incorpore le léger relèvement des extrémités.
    const normals=rings.map((ring,j)=>ring.map((v,i)=>{
      const tangent=add(unit(sub(v,ring[(i+n-1)%n])),unit(sub(ring[(i+1)%n],v)));
      const span=sub(rings[Math.min(j+1,rings.length-1)][i],rings[Math.max(0,j-1)][i]);
      return unit(cross(tangent,span));
    }));
    const emit=(a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j],b=rings[j+1],u=normals[j],v=normals[j+1];
      emit(a[i],a[k],b[k],u[i],u[k],v[k]);
      emit(a[i],b[k],b[i],u[i],v[k],v[i]);
    }
    // Les bouts fermés ont un pli franc contre les dérives, sans lisser la laque vers le chant.
    for(const j of [0,rings.length-1]){
      const ring=rings[j],sens=j?1:-1,norm=[0,0,sens];
      const centre=ring.reduce((a,b)=>add(a,b),[0,0,0]).map(v=>v/n);
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(j)emit(centre,ring[i],ring[k],norm,norm,norm);
        else emit(centre,ring[k],ring[i],norm,norm,norm);
      }
    }
    return p;
  }
  B.poste[nom]={
    placement:{recul:[0,0],pas:2,souplesse:0,rayon:.97,raccord:0},
    creer(options){
      const loin=options&&options.niveau===1;
      return [plan('principal',false,loin),plan('volet',true,loin)];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
