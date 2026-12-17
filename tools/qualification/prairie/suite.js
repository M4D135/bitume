// Choisir sur le vrai circuit des segments à accotements herbeux en ligne droite et en courbe.
// La pose suit le cap et le relief. Une recherche de corde fixe le déplacement horizontal entre dessins.
window.__parcoursPrairie=async trajectoire=>{
  const J=BITUME_JEU,B=BITUME,M=window.__prairie,r=J.rendu,c=J.session.course.c,decor=J.scene.decor;
  if(!M)throw Error('WebGPU absent');
  const pose=s=>B.circuit.echantillon(c,s);
  function choix(){
    let droit,virage;
    for(let s=0;s<c.longueur;s+=30){
      let angle=0,herbe=0;
      for(let d=0;d<=360;d+=15){
        const p=pose(s+d);
        angle+=Math.abs(p.courbure)*15;
        for(const lateral of [-14,-9,9,14]){
          const x=p.x-Math.sin(p.cap)*lateral,z=p.z+Math.cos(p.cap)*lateral;
          if(decor.surfaceHerbe(x,z,{}))herbe++;
        }
      }
      const q=herbe/100,ad=q-angle*.52,av=q+Math.min(3,angle)*.18;
      if(!droit||droit.ad<ad)droit={s,herbe,angle,ad};
      if(!virage||virage.av<av)virage={s,herbe,angle,av};
    }
    const suite=[];
    const plein=(d,n)=>Array(n).fill(d);
    function serie(id,s,ds){
      let avant;
      for(const d of [0,...ds]){
        if(avant&&d){
          let lo=0,hi=d*1.35;
          for(let k=0;k<22;k++){
            const mid=(lo+hi)/2,p=pose(s+mid);
            if(Math.hypot(p.x-avant.x,p.z-avant.z)<d)lo=mid;else hi=mid;
          }
          s+=(lo+hi)*.5;
        }
        const p=pose(s);
        if(avant&&Math.abs(Math.hypot(p.x-avant.x,p.z-avant.z)-d)>.0005)throw Error('Corde non atteinte');
        suite.push({id,d,s,x:p.x,y:p.y+1.15,z:p.z,yaw:p.cap+Math.PI/2,pitch:Math.atan(p.pente)-.045});
        avant=p;
      }
    }
    serie('324a7',droit.s,plein(90/7,26));
    serie('13m',droit.s,plein(13,26));
    serie('11m',droit.s,plein(11,26));
    serie('reprise',droit.s,[...plein(13,8),8,4,1,...plein(0,12),.5,2,4,6,8,11,...plein(13,11)]);
    serie('virages',virage.s,[...plein(90/7,13),...plein(11,8),...plein(13,7)]);
    return {droit,virage,longueur:c.longueur,suite};
  }
  const route=trajectoire||choix();
  if(Math.abs(route.longueur-c.longueur)>.001)throw Error('Circuit différent du témoin');
  const poses=route.suite;
  const dessin=r.draw;
  M.active=true;
  const stats=()=>({backend:r.stats.backend,largeur:r.stats.width,hauteur:r.stats.height,msaa:r.stats.msaa,erreurs:r.stats.errorEvents?.length,herbe:J.reglages.vegetation,sansReduction:J.reglages.sansReduction,allegement:J.reglages.allegement,mouillage:J.session.meteo.mouille,grille:J.session.course.voitures.length});
  const debut=stats();
  J.camera=()=>{
    const p=poses[Math.min(M.image,poses.length-1)];
    return {pos:[p.x,p.y,p.z],yaw:p.yaw,pitch:p.pitch,roll:0,fov:58};
  };
  r.draw=function(cam,o,opt){
    if(M.image>=poses.length)return dessin.call(this,cam,o,opt);
    const i=M.image;
    const rep=dessin.call(this,cam,o,{...opt,time:100+i/7});
    if(!M.vues[i])M.erreurs.push('Semis absent à '+i);
    M.image++;
    if(M.image>=poses.length)M.active=false;
    return rep;
  };
  try{
    for(let i=0;i<poses.length*5+150&&M.image<poses.length&&!M.erreurs.length;i++)await new Promise(requestAnimationFrame);
  }finally{r.draw=dessin;J.camera=null;M.active=false}
  await r.gpu.device.queue.onSubmittedWorkDone();
  await Promise.all(M.travaux);
  const fin=stats();
  if(M.erreurs.length||M.image!==poses.length||M.travaux.length!==poses.length)throw Error('Images '+M.image+', lectures '+M.travaux.length+' / '+poses.length+' '+M.erreurs.slice(0,5).join(' — '));
  M.route=route;
  return {route,debut,fin,structure:M.structure,seuil:M.seuil,lectures:M.travaux.length};
};
