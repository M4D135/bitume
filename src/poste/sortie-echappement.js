(function(B){'use strict';
  B.poste=B.poste||{};
  // Deux paires d'échappements latéraux. Repère voiture, mètres, x avant.
  const NOM='sortie-echappement', TAU=2*Math.PI;
  const rayon=.04, pente=Math.tan(Math.PI/12), bout=rayon+.04*pente;
  const palette={
    inox:[1.25,[.63,.66,.69]],
    paille:[1.25,[.57,.51,.43]],
    bleu:[1.25,[.47,.51,.58]],
    levre:[1.25,[.72,.74,.76]],
    gorge:[1.25,[.12,.10,.081]],
    suie:[7,[.014,.013,.012]]
  };
  const unit=(a,b)=>{const l=Math.hypot(a,b);return [a/l,b/l];};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 132;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    let h=seed(o.graine);
    function tirage(){h=(h+0x6d2b79f5)>>>0;let t=Math.imul(h^(h>>>15),1|h);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    const pieces=[], index=Object.create(null);
    function piece(k){if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];}
    // Profil fermé de la paroi, et non cylindre bouché : le trou est réel.
    // Chaque matière couvre des travées entières ; coutures communes exactes.
    // Le profil (abscisse axiale, rayon) revient par la face intérieure.
    const profil=loin?[
      [0,rayon,'inox'],[.32,rayon,'inox'],[.36,bout,'levre'],
      [.36,bout-.0034,'gorge'],[.32,rayon-.0034,'suie'],[0,rayon-.0034,'inox']
    ]:[
      [0,rayon,'inox'],[.283,rayon,'paille'],[.304,rayon,'bleu'],[.32,rayon,'inox'],
      [.36,bout,'levre'],[.3612,bout-.0009,'levre'],[.3612,bout-.0025,'levre'],
      [.36,bout-.0034,'gorge'],[.32,rayon-.0034,'gorge'],[.282,rayon-.0034,'suie'],
      [.075,rayon-.0034,'suie'],[0,rayon-.0034,'inox']
    ];
    const n=loin?6:24, m=profil.length;
    const normales=profil.map((p,i)=>{
      if(i===0)return [0,1];
      if(i===m-1)return [0,-1];
      const a=profil[(i+m-1)%m],b=profil[(i+1)%m];
      // Normale méridienne : (composante axiale, composante radiale).
      const u=unit(a[1]-p[1],p[0]-a[0]),v=unit(p[1]-b[1],b[0]-p[0]);
      return unit(u[0]+v[0],u[1]+v[1]);
    });
    for(const cote of [-1,1]){
      // Variation commune aux deux tuyaux d'un flanc, sans déformer le diamètre.
      const az=.24+.016*(tirage()-.5), dx=-Math.sin(az), dz=cote*Math.cos(az);
      const y=.168+.004*(tirage()-.5);
      for(let j=0;j<2;j++){
        const x=-.90-j*.118, z=cote*.55;
        const points=[], ns=[];
        for(let i=0;i<m;i++){
          const [t,r]=profil[i], [na,nr]=normales[i];
          for(let k=0;k<n;k++){
            const a=k*TAU/n, c=Math.cos(a), s=Math.sin(a);
            // u=(0,1,0), v=axe×u=(-dz,0,dx), donc u×v=axe.
            points.push([x+t*dx-r*s*dz,y+r*c,z+t*dz+r*s*dx]);
            ns.push([na*dx-nr*s*dz,nr*c,na*dz+nr*s*dx]);
          }
        }
        for(let i=0;i<m;i++){
          const p=piece(profil[i][2]), q=(i+1)%m;
          for(let k=0;k<n;k++){
            const a=i*n+k,b=i*n+(k+1)%n,c=q*n+(k+1)%n,d=q*n+k;
            // Coupe arrière nette : ne pas courber les normales du tube sur sa longueur.
            const cap=[-dx,0,-dz];
            const normal=i===m-1?()=>cap:k=>ns[k];
            p.tri.push([points[a],points[b],points[c],normal(a),normal(b),normal(c)],
              [points[a],points[c],points[d],normal(a),normal(c),normal(d)]);
          }
        }
      }
    }
    return pieces;
  }
  // Accessoire rigide sur la voiture : pas de déformation au vent, ni raccord.
  // La réfraction d'air chaud exige une passe du moteur, pas un volume opaque.
  B.poste[NOM]={placement:{recul:[0,0],pas:4.2,souplesse:0,rayon:1.55,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
