// À injecter au démarrage depuis prairie-max.cjs. Les transferts ne sont ni modifiés ni rejoués dans la file GPU.
// Le témoin hors ligne est la surface de la course, jamais la seule présence de touffes dans la liste GPU.
(() => {
  'use strict';
  if (!globalThis.GPUQueue) return;
  const vues=new WeakMap(), liaisons=new WeakMap(), images=[];
  function observer(proto,nom,f) {
    const original=proto[nom];
    proto[nom]=function(...args) {
      const resultat=Reflect.apply(original,this,args);
      f(this,resultat,...args);
      return resultat;
    };
  }
  let variante;
  observer(GPUDevice.prototype,'createShaderModule',(_,v,{label,code})=>{
    if(label!=='Brins de prairie')return;
    if(/let[ ]+plateau[ ]*=/.test(code)&&code.includes('26.4'))variante=524;
    else if(/let[ ]+corps[ ]*=/.test(code)&&!code.includes('plateau'))variante=523;
    else throw Error('Fondu non reconnu');
  });
  observer(GPUTexture.prototype,'createView',(texture,vue)=>{
    if (texture.label==='Herbier toroïdal') vues.set(vue,texture);
  });
  const textures=new WeakMap();
  function journal(texture) {
    if (!textures.has(texture)) textures.set(texture,[]);
    return textures.get(texture);
  }
  observer(GPUDevice.prototype,'createBindGroup',(_,g,{entries})=>{
    if (!Array.isArray(entries) || entries.length<4) return;
    const vue=entries.find(x=>x.binding===1)?.resource;
    const texture=vues.get(vue);
    if (!texture) return;
    const uniform=entries.find(x=>x.binding===0)?.resource?.buffer;
    const tuiles=entries.find(x=>x.binding===3)?.resource?.buffer;
    if (uniform && tuiles) liaisons.set(uniform,{tuiles,logs:journal(texture)});
  });
  observer(GPUQueue.prototype,'writeTexture',(_,v,dst,data,layout,taille)=>{
    if (dst.texture.label!=='Herbier toroïdal') return;
    const [x,z]=dst.origin,[largeur,h]=taille,w=largeur/2;
    if (layout.bytesPerRow!==32*w || !(data instanceof Float32Array)) throw Error('Format herbier modifié');
    // Densité + altitude envoyées dans les texels. Garder les écritures de chauffe, utiles au premier relevé.
    const relevé=new Float32Array(w*h*2);
    for(let i=0;i<w*h;i++){relevé[i*2]=data[i*8+7];relevé[i*2+1]=data[i*8]}
    journal(dst.texture).push({x:x/2,z,w,h,relevé});
  });
  // averse rétablit r.draw avant de vider la file GPU. Ne compter que les écritures
  // faites par sa fonction chronométrée. Les dessins pendant le drainage n'en font pas partie.
  let attente,chronometre;
  observer(GPUQueue.prototype,'writeBuffer',(_,v,b,off,src,debut=0,taille=src.length)=>{
    if (!window.collect) return;
    if (src instanceof Int32Array && src.length===32768 && b.size===131072)
      attente={b,l:src.slice(debut,debut+taille)};
    else if (attente && src instanceof Float32Array && src.length===196 && b.size===784) {
      const lien=liaisons.get(b);
      if (lien?.tuiles!==attente.b) return;
      const dessin=window.BITUME_JEU.rendu.draw;
      chronometre??=dessin;
      if(dessin!==chronometre){attente=null;return}
      images.push({u:src.slice(),liste:attente.l,journal:lien.logs,fin:lien.logs.length});
      attente=null;
    }
  });
  const graine=(x,z)=>{
    let h=Math.imul(x,0x9e3779b1)^Math.imul(z,0x85ebca77);
    h=Math.imul(h^h>>>16,0x7feb352d);return(h^h>>>15)>>>0;
  };
  const xAleatoire=g=>((g&255)+.5)/256,zAleatoire=g=>(((g>>>8)&255)+.5)/256;
  const clamp=x=>Math.max(0,Math.min(1,x)),lisse=x=>{const t=clamp(x);return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const dimensions=[512,256,236,226],bandes=[0,1,3,4];
  const rayons=[[512,354,233,212],[128,123,118,113],[118,113,109,106],[113,109,106,106]];
  // Recopie scalaire .521-.524 de preparerLame. Évaluer le fondu de la distance pour le même brin mondial.
  function largeur(a,dist,b,k,hasard,pas) {
    const limite=dimensions[b]*.215;
    const portee=limite*rayons[b][k]/rayons[b][0]*(.90+.10*xAleatoire(hasard));
    const debut=Math.max(portee,.60*portee+a);
    const entree=mix(debut,Math.max(limite,.60*limite+a),.98+.02*zAleatoire(hasard));
    const pleine=Math.max(22,.6*portee),r=dist-pleine,corps=entree-pleine-16;
    const pointe=clamp((r-corps)/16),q=clamp(r/corps);
    const proche=.95-.125*(pleine-22);
    const plateau=pleine+6*Math.max(0,proche);
    const rampe=1-clamp((dist-plateau)/(entree-plateau));
    if(variante===524&&pas<=26.4)return rampe;
    const ease=Math.max(.54,proche)*clamp((40-corps)/16);
    const charge=mix(1-mix(q,q*q*(1.5-.5*q),ease),1-pointe,mix(.35,.245,clamp((a-36)/12)));
    return variante===524?mix(rampe,charge,clamp((pas-26.4)/3.6)):charge;
  }
  const visible=(u,x,y,z)=>{
    const w=u[3]*x+u[7]*y+u[11]*z+u[15];
    return w>2 && Math.abs(u[0]*x+u[4]*y+u[8]*z+u[12])<.98*w &&
                      Math.abs(u[1]*x+u[5]*y+u[9]*z+u[13])<.98*w;
  };
  window.etude=()=>{
    const decor=window.BITUME_JEU.scene.decor;
    if(!variante)throw Error('Aucun shader de prairie observé');
    const tranche=()=>({images:0,comparaisons:0,hausses20:0,maxHausse:0});
    const s={variante,petit:tranche(),raccord:tranche(),grand:tranche(),images:images.length,parcours:0,coupes:0,pasMax:0,tuilesMax:0,lectures:0,horsMax:0,
      proches:0,horsCarte:0,couchesManquantes:0,ecartsTerrain:0,fonduProche:0,
      comparaisons:0,comparaisonsProches:0,apparitions35:0,hausses20:0,maxHausse:0,maxHausseProche:0,exemples:[]};
    const exemple=(image,x,z,motif)=>{if(s.exemples.length<8)s.exemples.push({image,x,z,motif})};
    const carte=new Float32Array(2*512*512),masque=new Uint8Array(64*64);
    const memo=new Map(),etat={},habitat={};
    function sonde(x,z){
      const cle=x*1048576+z;
      if (memo.has(cle)) return memo.get(cle);
      const g=graine(x,z),X=(x+xAleatoire(g))*.45,Z=(z+zAleatoire(g))*.45;
      const sol=decor.surfaceHerbe(X,Z,etat);
      let pied=null;
      if(sol){
        let densite=decor.ecologie?decor.ecologie.echantillonner(X,Z,habitat).herbe:1;
        if(sol.type==='accotement')densite=Math.max(.26,densite);
        if(densite>.001) pied={X,Z,Y:sol.y,densite};
      }
      memo.set(cle,pied);return pied;
    }
    let ancien,dernier,cursor=0;
    for(let image=0;image<images.length;image++){
      const {u,liste,journal,fin}=images[image],ox=u[32],oz=u[34];
      if(dernier!==journal){dernier=journal;cursor=0;carte.fill(NaN)}
      for(;cursor<fin;cursor++){
        const {x,z,w,h,relevé}=journal[cursor];
        for(let i=0;i<h;i++)carte.set(relevé.subarray(2*w*i,2*w*(i+1)),2*((z+i)*512+x));
        s.lectures+=w*h;
      }
      masque.fill(0);
      if(u[193]!==1||u[63]!==40 || Math.round(1/u[60])!==3420 || Math.round(1/u[61])!==2146) s.horsMax++;
      for(let j=0;j<liste.length;j+=4){
        const b=bandes.indexOf(liste[j+2]&255);
        if(b<0||liste[j+3]!==dimensions[b]) s.horsMax++;
        else masque[((liste[j+1]>>3)&63)*64+((liste[j]>>3)&63)]|=1<<b;
      }
      s.tuilesMax=Math.max(s.tuilesMax,liste.length/4);
      const plage=Math.max(u[192],u[194])-u[195];
      if(ancien){
        const pas=Math.hypot(ox-ancien.ox,oz-ancien.oz);
        s.parcours+=pas;s.pasMax=Math.max(s.pasMax,pas);
        if(pas>=30){s.coupes++;ancien=null}
      }
      const maxi=Math.max(u[192],ancien?.pas||0);
      const groupe=maxi<=26.40001?s.petit:maxi<30?s.raccord:s.grand;
      if(ancien)groupe.images++;
      const pieds=new Map(),cx=Math.floor(ox/.45),cz=Math.floor(oz/.45);
      // Toutes les racines à 24 m. Plus loin, une maille fixe de 1,80 m jusqu'à 80 m.
      for(let z=cz-179;z<=cz+179;z++)for(let x=cx-179;x<=cx+179;x++){
        if(((x|z)&3)&&((x-cx)**2+(z-cz)**2)>56**2)continue;
        const p=sonde(x,z);
        if(!p||!visible(u,p.X,p.Y,p.Z))continue;
        const dist=Math.hypot(p.X-ox,p.Y-u[33],p.Z-oz);
        if(dist>80)continue;
        const bord=Math.min(x+.5-u[52],z+.5-u[53],u[54]-x-.5,u[55]-z-.5);
        const t=masque[((z>>3)&63)*64+((x>>3)&63)],idx=2*((z&511)*512+(x&511));
        const texture=Math.abs(carte[idx]-p.densite)<.00001 && Math.abs(carte[idx+1]-p.Y)<.001;
        if(dist<=24){
          s.proches++;
          if(bord<=0){s.horsCarte++;exemple(image,x,z,'hors carte')}
          if(t!==15){s.couchesManquantes++;exemple(image,x,z,'couche manquante')}
          if(!texture){s.ecartsTerrain++;exemple(image,x,z,'terrain différent')}
          if(bord<40){s.fonduProche++;exemple(image,x,z,'fondu au premier plan')}
        }
        // Échantillon apparié, indépendant du déplacement de la caméra. Centre de la touffe, hors décalage des feuilles.
        if((x|z)&3)continue;
        const cle=x*1048576+z,poids=texture?lisse(bord/u[63])*lisse(p.densite/.32):0;
        pieds.set(cle,{dist,poids,t});
        const a=ancien?.pieds.get(cle);
        if(!a)continue;
        for(let b=0;b<4;b++)for(let k=0;k<4;k++){
          const h=graine(x+(bandes[b]*4+k)*139+17,z+43+k*67);
          const avant=a.t&(1<<b)?a.poids*largeur(ancien.plage,a.dist,b,k,h,ancien.pas):0;
          const apres=t&(1<<b)?poids*largeur(plage,dist,b,k,h,u[192]):0;
          const variation=apres-avant;s.comparaisons++;s.maxHausse=Math.max(s.maxHausse,variation);
          if(dist<=24){s.comparaisonsProches++;s.maxHausseProche=Math.max(s.maxHausseProche,variation)}
          groupe.comparaisons++;groupe.maxHausse=Math.max(groupe.maxHausse,variation);
          if(variation>.2){s.hausses20++;groupe.hausses20++}
          if(avant<.05&&apres>=.35){s.apparitions35++;exemple(image,x,z,'apparition 5–35')}
        }
      }
      ancien={ox,oz,plage,pieds,pas:u[192]};
    }
    return s;
  };
})();
