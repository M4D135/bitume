// Sonde du vrai draw des miroirs utilisée par reflets-arbres.mjs --portee.
export function observerPortee(){
  let ferro;const vus=new WeakSet();window.relevesPortee=[];
  Object.defineProperty(globalThis,'FRender',{configurable:true,get:()=>ferro,set(api){
    ferro=api;
    if(vus.has(api))return;vus.add(api);
    const creer=api.create;
    api.create=function(toile,...options){
      const rendu=creer.call(this,toile,...options);
      if(toile.id!=='retro-rendu')return rendu;
      const draw=rendu.draw;
      rendu.draw=function(cam,objets,...options){
        if(window.ciblesMiroir){
          const S=BITUME_JEU.session,ensemble=new Set(objets);
          const cp=Math.cos(cam.pitch),axe=[Math.sin(cam.yaw)*cp,Math.sin(cam.pitch),-Math.cos(cam.yaw)*cp];
          const cibles=window.ciblesMiroir.map(({id,recul})=>{
            const p=S.cour[id],m=S.modeles[id].objetsRendu;
            const dx=p.x-cam.pos[0],dy=p.y-cam.pos[1],dz=p.z-cam.pos[2];
            const pieces=new Set();
            for(const table of m?.tables||[])for(const o of table?.objets||[])if(ensemble.has(o))pieces.add(o);
            return {id,recul,distance:Math.hypot(dx,dy,dz),profondeur:dx*axe[0]+dy*axe[1]+dz*axe[2],piecesSoumises:pieces.size};
          });
          window.relevesPortee.push({far:cam.far,oeil:[...cam.pos],cibles});
          if(window.relevesPortee.length>4)window.relevesPortee.shift();
        }
        return draw.call(this,cam,objets,...options);
      };
      return rendu;
    };
  }});
}

export function placerPoursuivants(){
  const J=BITUME_JEU,B=BITUME,S=J.session,co=S.course,c=S.c,rec=[28,165,196,245],positions=[];
  // Chercher dans le vrai tracé un secteur où l'axe à 245 m derrière la F1 est encore dans le prolongement de la route.
  for(let s=275;s<c.longueur-10;s+=5){
    const p=B.circuit.echantillon(c,s),q=B.circuit.echantillon(c,s-rec.at(-1));
    const dx=p.x-q.x,dz=p.z-q.z,dist=Math.hypot(dx,dz),tx=Math.cos(p.cap),tz=Math.sin(p.cap);
    if(dist<200)continue;
    const erreur=Math.abs(dx*tz-dz*tx)/dist+Math.max(0,1-(dx*tx+dz*tz)/dist)+Math.abs(q.y-p.y)/dist;
    positions.push({s,erreur});
  }
  positions.sort((a,b)=>a.erreur-b.erreur);const depart=positions[0].s;
  const autres=co.voitures.filter(v=>v!==co.joueur);
  globalThis.ciblesMiroir=rec.map((recul,i)=>({id:autres[i].id,recul}));
  for(const [i,v] of [co.joueur,...autres].entries()){
    const recul=i===0?0:i<=rec.length?rec[i-1]:-30-i*12,e=v.etat;
    e.s=depart-recul;e.d=i===1?-.7:i===2?.7:0;e.v=e.psi=e.beta=e.omega=0;
    co.sAvant[v.id]=e.s;
  }
  B.physique.repositionner(co);
  return {depart,ecartsSurRoute:rec};
}
