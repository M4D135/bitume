/* Le module web décide des places, de la taille et de la couleur du public.
   Quatre maillages articulés partagés entre les neuf scènes évitent de
   dupliquer les corps, même sur des gradins de plusieurs milliers de places. */
'use strict';
module.exports=function foule(B,bibliotheque){
  const modeles=new Map();
  function corps(assis,niveau){
    const cle=2*Number(assis)+niveau;
    if(modeles.has(cle))return modeles.get(cle);
    const m=B.public.maillages(),g=m.niveaux[niveau],b=new Uint8Array(m.sommets),f=new Float32Array(m.sommets);
    const points=[],indices=[],sommets=new Map();
    function transformer(p,os,vecteur){
      let [x,y,z]=p;
      const decalage=vecteur?0:1;
      function pivoter(axe,angle){
        const c=Math.cos(angle),s=Math.sin(angle);
        const d=y-axe*decalage;
        y=axe*decalage+c*d-s*z;
        z=s*d+c*z;
      }
      if(assis){
        if(os===4||os===5)pivoter(.963,-Math.PI/2);
        else if(os===16||os===17||os===20||os===21){
          y+=.44*decalage;z+=.44*decalage;
        }else if(os===18||os===19)pivoter(1.19,-1.23);
        y-=.963*decalage;
      }else if(os===18||os===19)pivoter(1.19,-.28);
      return [x,y,z];
    }
    function sommet(i){
      if(sommets.has(i))return sommets.get(i);
      const j=i*B.public.SOMMET+32;
      const os=b[j],teinte=b[j+1],os2=f[9*i+6],poids=(b[j+3]&32)?f[9*i+7]:0;
      const coordonnees=(k,vecteur)=>{
        const p=f.subarray(i*9+k,i*9+k+3),a=transformer(p,os,vecteur);
        if(!poids)return a;
        const b=transformer(p,os2,vecteur);
        return a.map((v,q)=>v+(b[q]-v)*poids);
      };
      const index=points.length;
      points.push([...coordonnees(0,false),...coordonnees(3,true),teinte|(os<<8)]);
      sommets.set(i,index);
      return index;
    }
    for(let i=g.premier;i<g.premier+g.compte;i+=3){
      const partie=b[m.indices[i]*B.public.SOMMET+34];
      if(partie!==B.public.PARTIE.CORPS&&partie!==B.public.PARTIE.CHEVEUX_DESSUS)continue;
      for(let j=0;j<3;j++)indices.push(sommet(m.indices[i+j]));
    }
    const plage=bibliotheque.ajouter(points.length,indices,i=>points[i]);
    modeles.set(cle,plage);
    return plage;
  }
  return function ajouter(c,decor,archive){
    if(!decor.gradins?.tribunes?.length)return 0;
    const foule=B.public.creer(c,decor,{qualite:'high',saison:'automne'});
    const tuiles=new Map();
    for(let i=0;i<foule.n;i++){
      const [x,y,z,cap,avance,,taille,largeur]=foule.flottants.subarray(i*8,i*8+8);
      const teinte=foule.entiers[i*8+4],assis=avance>0;
      const id=[Number(assis),Math.floor(x/12),Math.floor(z/12)].join('/');
      if(!tuiles.has(id))tuiles.set(id,{assis,poses:[]});
      const color=[16,8,0].map(d=>.018+.64*((teinte>>d)&255)/255);
      // L'origine verticale du corps assis est le bassin. La variante de
      // matière permet au geste de garder son pivot dans l'épaule.
      tuiles.get(id).poses.push({p:[x,y,z],r:[0,cap,0],s:[taille*largeur,taille,taille],mat:assis?18.125:18,color});
    }
    for(const {assis,poses} of tuiles.values()){
      const centre=[0,1,2].map(j=>poses.reduce((s,v)=>s+v.p[j],0)/poses.length);
      const rayon=2.2+Math.max(...poses.map(o=>Math.hypot(...o.p.map((p,j)=>p-centre[j]))));
      for(const niveau of [2,1])
        archive.lots.push([...centre,rayon,...corps(assis,niveau),archive.poses.length,poses.length,7-niveau]);
      archive.poses.push(...poses);
    }
    return foule.n;
  };
};
