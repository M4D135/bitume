// Ce code agit uniquement dans le document local de l'essai. Pas de modification du shader du jeu.
// Après chaque passe dédiée au semis, un second calcul lit sa sortie, avant toute réutilisation.
// Une hauteur nulle indique que le brin est absent, même si sa largeur précédente reste en mémoire.
(() => {
  'use strict';
  if (!globalThis.GPUQueue) return;
  const uniformes = new WeakMap(), listes = new WeakMap(), groupes = new WeakMap(), passes = new WeakMap();
  const attentes = new WeakMap(), commandes = new WeakMap(), programmes = new WeakMap();
  const sonde = window.__prairie = { active:false, image:0, vues:[], travaux:[], erreurs:[] };
  function apres(proto,nom,f) {
    const avant=proto[nom];
    proto[nom]=function(...args) {
      const r=Reflect.apply(avant,this,args);
      f(this,r,...args);
      return r;
    };
  }
  apres(GPUDevice.prototype,'createShaderModule',(d,m,o)=>{
    if(o.label==='Brins de prairie'){
      const lame=o.code.match(/struct Lame\s*\{[^}]+\}/)?.[0].replace(/\s/g,'') || '';
      sonde.structure=lame;
      sonde.seuil=o.code.match(/if\(fade[^)]{1,35}\)/)?.[0]||'non reconnu';
      if(!lame.startsWith('structLame{racine:vec3f,hauteur:f32,normale:vec3f,lumiere:f32,pigment:vec3f,largeur:f32,'))sonde.erreurs.push('Structure Lame inattendue');
    }
  });
  apres(GPUDevice.prototype,'createBindGroup',(d,g,o)=>{
    if(!Array.isArray(o.entries))return;
    const tampon=k=>o.entries.find(e=>e.binding===k)?.resource?.buffer;
    const brins=tampon(5);
    if(brins?.label==='Brins préparés')groupes.set(g,{d,brins,u:tampon(0),l:tampon(3)});
  });
  apres(GPUQueue.prototype,'writeBuffer',(q,r,b,off,src,debut=0,n=src.length)=>{
    if(!sonde.active || off!==0)return;
    if(src instanceof Int32Array && src.length>=4096 && n%4===0)listes.set(b,src.slice(debut,debut+n));
    if(src instanceof Float32Array && n>=194 && n<=320)uniformes.set(b,src.slice(debut,debut+n));
  });
  apres(GPUCommandEncoder.prototype,'beginComputePass',(e,p,o)=>{
    if(sonde.active&&o?.label==='Semis prairie')passes.set(p,{e,i:sonde.image});
  });
  apres(GPUComputePassEncoder.prototype,'setBindGroup',(p,_,idx,g)=>{
    const a=passes.get(p);
    if(a&&idx===0)a.groupe=groupes.get(g);
  });
  apres(GPUComputePassEncoder.prototype,'dispatchWorkgroups',(p,_,n)=>{
    const a=passes.get(p);
    if(a)a.n=n*64;
  });
  apres(GPUComputePassEncoder.prototype,'end',p=>{
    const a=passes.get(p);
    if(!a)return;
    if(!a.groupe){sonde.erreurs.push('Groupe de semis non reconnu');return}
    const {d,brins,u,l}=a.groupe,donnees=uniformes.get(u),liste=listes.get(l);
    if(!liste||!donnees||liste.length*64!==a.n||a.n*80>brins.size){sonde.erreurs.push('Taille de semis inconnue');return}
    let pipeline=programmes.get(d);
    if(!pipeline){
      const module=d.createShaderModule({label:'Sonde de largeur',code:`
        @group(0) @binding(0) var<storage, read> semis:array<vec4f>;
        @group(0) @binding(1) var<storage, read_write> mesure:array<f32>;
        @compute @workgroup_size(64)
        fn lire(@builtin(global_invocation_id) index:vec3u){
          let i=index.x;
          let b=i*5u;
          mesure[i]=select(0.,semis[b+2u].w,semis[b].w>0.);
        }`});
      pipeline=d.createComputePipeline({label:'Sonde de largeur',layout:'auto',compute:{module,entryPoint:'lire'}});
      programmes.set(d,pipeline);
    }
    const size=a.n*4;
    const temporaire=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const lecture=d.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const groupe=d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
      {binding:0,resource:{buffer:brins}},{binding:1,resource:{buffer:temporaire}}]});
    const passe=a.e.beginComputePass({label:'Lire les largeurs de prairie'});
    passe.setPipeline(pipeline);passe.setBindGroup(0,groupe);passe.dispatchWorkgroups(a.n/64);passe.end();
    a.e.copyBufferToBuffer(temporaire,0,lecture,0,size);
    const vue={i:a.i,u:donnees,l:liste,n:a.n,limite:l.size/16,tampon:brins.size/80};
    if(sonde.vues[a.i])sonde.erreurs.push('Double semis '+a.i);
    sonde.vues[a.i]=vue;
    attentes.set(a.e,{vue,lecture,temporaire});
  });
  apres(GPUCommandEncoder.prototype,'finish',(e,c)=>{
    if(attentes.has(e))commandes.set(c,attentes.get(e));
  });
  apres(GPUQueue.prototype,'submit',(q,_,liste)=>{
    for(const c of liste){
      const a=commandes.get(c);if(!a)continue;
      const t=a.lecture.mapAsync(GPUMapMode.READ).then(()=>{
        a.vue.largeurs=new Float32Array(a.lecture.getMappedRange().slice(0));
        a.lecture.unmap();
      }).catch(e=>sonde.erreurs.push(String(e))).finally(()=>{a.lecture.destroy();a.temporaire.destroy()});
      sonde.travaux.push(t);
    }
  });
})();
