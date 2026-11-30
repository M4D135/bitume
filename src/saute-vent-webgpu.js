/* BITUME — polycarbonate galbé dans les passes 3D FERRO. Les gouttes sont en mètres
   sur la peau du saute-vent et persistent quand la voiture ou la caméra tournent. */
(function(B) {
  'use strict';
  const shader = `
struct Vue {
  clip: mat4x4f,
  oeil: vec4f,
  soleil: vec4f,
  lumiere: vec4f,
  ciel: vec4f,
  horizon: vec4f,
  ambiance: vec4f,
  brume: vec4f,
  rendu: vec4f,
};
@group(0) @binding(0) var<uniform> vue: Vue;
@group(1) @binding(0) var scene:texture_2d<f32>;
@group(1) @binding(1) var bilineaire:sampler;
struct V {
  @builtin(position) clip: vec4f,
  @location(0) position: vec3f,
  @location(1) normale: vec3f,
  @location(2) uv: vec2f,
  @location(3) tangent: vec3f,
  @location(4) @interpolate(flat) eau: vec4f,
  @location(5) @interpolate(flat) abri: f32,
  @location(6) @interpolate(flat) neige: f32,
  @location(7) balai: vec3f,
};
@vertex fn sommet(
  @location(0) point: vec3f, @location(1) normale: vec3f,
  @location(2) axeX: vec4f, @location(3) axeY: vec4f, @location(4) axeZ: vec4f,
  @location(5) position: vec4f, @location(6) echelle: vec4f, @location(7) meteo: vec4f
)->V {
  let r=mat3x3f(axeX.xyz,axeY.xyz,axeZ.xyz);
  let p=r*(point*echelle.xyz)+position.xyz;
  var clip=vue.clip*vec4f(p,1);
  clip.z=(clip.z+clip.w)*.5;
  // Une coordonnée suit l'arc du bouclier, l'autre parcourt sa hauteur inclinée.
  let uv=vec2f(asin(clamp(point.z*1.72,-.98,.98))*echelle.z/1.72,
                point.y*echelle.y-point.x*echelle.x*.72);
  return V(clip,p,normalize(r*(normale/echelle.xyz)),uv,axeZ.xyz,
           vec4f(axeX.w,axeY.w,axeZ.w,echelle.w),position.w,meteo.x,
           vec3f(point.x*echelle.x+meteo.z,point.z*echelle.z+meteo.w,meteo.y));
}
// Temps depuis le dernier passage sur ce point du pare-brise, à l’aller ou au retour.
fn retentionBalai(z:f32, hauteur:f32, cycle:f32, balai:vec3f)->f32 {
  let d=vec2f(z-balai.x,hauteur);
  let rayon=length(d);
  if (rayon<balai.y || rayon>balai.z) { return 1.; }
  let course=(atan2(d.y,d.x)-.10)/1.72;
  if (course<0. || course>1.) { return 1.; }
  let aller=acos(1.-2.*course)/6.2831853;
  if (cycle<aller) { return 1.; }
  var age=fract(cycle-aller);
  if(cycle>=1.-aller) { age=min(age,fract(cycle-(1.-aller))); }
  return .025+.91*smoothstep(.025,.84,age);
}
fn filmRestant(point:vec3f)->f32 {
  if(point.z<=0.) { return 1.; }
  let u=point.y/.69;
  let v=(.765+.024*(1.-u*u)-point.x)/.590;
  let hauteur=(v-.065)*.73;
  return min(retentionBalai(point.y,hauteur,point.z,vec3f(-.3421,.135,.535)),
             retentionBalai(point.y,hauteur,point.z,vec3f(.2565,.102,.421)));
}
fn h(p:vec2f)->vec3f {
  var q=fract(vec3f(p.xyx)*vec3f(.1031,.1030,.0973));
  q+=vec3f(dot(q,q.yzx+33.33));
  return fract((q.xxy+q.yzz)*q.zyx);
}
// Relief de la calotte, du sillon et du ménisque sur une seule cellule. Une marge
// garde toute empreinte dans sa cellule. Le filtrage disparaît avant le sous-pixel.
fn goutte(p:vec2f, graine:f32, eau:f32, air:f32, phase:f32, filtre:f32)->vec4f {
  let cellule=floor(p);
  let hasard=h(cellule+graine);
  let apparition=smoothstep(hasard.z*.88,hasard.z*.88+.12,eau);
  let rayon=mix(.085,.225,hasard.y);
  let centre=vec2f(.28+.44*hasard.x,.38+.22*hasard.y);
  let local=fract(p)-centre;
  let allonge=1.+air*.29;
  let q=local/vec2f(rayon,rayon*allonge);
  let d=length(q);
  let aa=clamp(filtre/rayon,.045,.55);
  let masque=(1.-smoothstep(1.-aa,1.+aa,d))*apparition;
  let bord=exp(-19.*abs(d-.84))*masque;
  let decal=local.x/(rayon*.22);
  let longueur=rayon*(.65+.65*air);
  let sillon=(1.-smoothstep(.75,1.35,abs(decal)))*smoothstep(.28*rayon,.85*rayon,-local.y)*
      (1.-smoothstep(.74*longueur,1.5*longueur,-local.y))*apparition*air;
  let vivant=.83+.17*sin(phase+hasard.z*6.28);
  return vec4f((q*masque*.78+vec2f(decal*.17,0)*sillon)*vivant,masque+sillon*.45,bord);
}
fn environnement(dir:vec3f,abri:f32)->vec3f {
  let ciel=mix(vue.horizon.rgb,vue.ciel.rgb,smoothstep(0.,.86,dir.y));
  // La chaussée et l'infield renvoient le niveau ambiant de la scène, y compris au crépuscule.
  let sol=mix(vue.ambiance.rgb*.43,vue.horizon.rgb*.42,smoothstep(-.78,.06,dir.y));
  let dehors=mix(sol,ciel,smoothstep(-.12,.08,dir.y));
  return mix(dehors,vue.ambiance.rgb*(.18+.18*max(dir.y,0.)),abri);
}
// FERRO 0.3.39 : la scène est en radiance linéaire et post.wgsl applique seul la courbe d'affichage, après son
// exposition (vue.rendu.y). Le verre reste réglé à l'œil en valeurs affichées, comme en 0.3.38 ; affiche et radiance
// sont la courbe de post.wgsl et son inverse exact. vue.rendu.x choisit la courbe : 0 pour ferro, c/(c+0,76) puis
// gamma 1/2,2 (0,98 affiché au plus, soit une radiance de 16,7), 1 pour AgX, avec les matrices, l'encodage sur
// 16,5 IL et la sigmoïde de tonemapAgx (FERRO 0.3.40). ACES n'est pas suivi : BITUME ne s'en sert pas.
const AGX_ENTREE=mat3x3f(
  vec3f(.842479062253094,.0423282422610123,.0423756549057051),
  vec3f(.0784335999999992,.878468636469772,.0784336),
  vec3f(.0792237451477643,.0791661274605434,.879142973793104));
// Matrice de sortie de FERRO, inverse exacte de celle d'entrée : chacune défait l'autre dans radiance.
const AGX_SORTIE=mat3x3f(
  vec3f(1.19687900512017,-.0528968517574562,-.0529716355144438),
  vec3f(-.0980208811401368,1.15190312990417,-.0980434501171241),
  vec3f(-.0990297440797205,-.0989611768448433,1.15107367264116));
const AGX_MIN=-12.47393;
const AGX_MAX=4.026069;
fn agxCourbe(v:vec3f)->vec3f {
  let v2=v*v;
  let v4=v2*v2;
  return 15.5*v4*v2-40.14*v4*v+31.96*v4-6.868*v2*v+.4298*v2+.1191*v-.00232;
}
fn agxPente(v:vec3f)->vec3f {
  let v2=v*v;
  let v4=v2*v2;
  return 93.*v4*v-200.7*v4+127.84*v2*v-20.604*v2+.8596*v+.1191;
}
fn affiche(r:vec3f)->vec3f {
  let x=max(r,vec3f(0.))*vue.rendu.y;
  if(vue.rendu.x>.5) {
    let v=(clamp(log2(max(AGX_ENTREE*x,vec3f(1e-10))),vec3f(AGX_MIN),vec3f(AGX_MAX))-AGX_MIN)/(AGX_MAX-AGX_MIN);
    return clamp(AGX_SORTIE*agxCourbe(v),vec3f(0.),vec3f(1.));
  }
  return pow(x/(x+vec3f(.76)),vec3f(1./2.2));
}
// La sigmoïde d'AgX croît sur tout [0, 1] (pente de 0,107 au moins) : quatre pas de Newton depuis 0,3 + 0,7·y la
// retournent à 0,001 IL près. 0,9985 affiché au plus, soit une radiance de 18,7.
fn radiance(d:vec3f)->vec3f {
  if(vue.rendu.x>.5) {
    let y=clamp(AGX_ENTREE*d,vec3f(-.00232),vec3f(.9985));
    var v=.3+.7*y;
    for(var i=0;i<4;i++) { v=clamp(v-(agxCourbe(v)-y)/agxPente(v),vec3f(0.),vec3f(1.)); }
    return max(AGX_SORTIE*exp2(AGX_MIN+v*(AGX_MAX-AGX_MIN)),vec3f(0.))/vue.rendu.y;
  }
  let u=pow(clamp(d,vec3f(0.),vec3f(.98)),vec3f(2.2));
  return .76*u/(1.-u)/vue.rendu.y;
}
// 0.3.38 mélangeait le verre en valeurs affichées : sortie = c + k·fond. Mélangé en radiance par « src-alpha,
// one-minus-src-alpha », le même verre éclaircissait les fonds sombres d'un voile laiteux (capotage, route : jusqu'à
// +0,4 affiché). La cible ne se lit pas ; le mélange matériel « one, src-alpha » donne a + m·fond en radiance, et a, m
// sont ajustés pour que l'image affichée soit exacte sous des fonds affichés de 0,1 et 0,6 (radiances d'ancrage
// ci-dessous, à l'exposition 1, pour ferro puis pour AgX) : écart de 0,04 au plus entre 0,03 et 0,6 avec l'une
// comme avec l'autre courbe, l'excès restant sur les fonds très clairs. m est borné à 4 quand un reflet solaire
// sature la cible.
fn ancres()->vec2f {
  return select(vec2f(.00482572,.365988),vec2f(.0103024,.319638),vue.rendu.x>.5)/vue.rendu.y;
}
fn melange(c:vec3f,k:f32)->vec4f {
  let fonds=ancres();
  let f1=radiance(c+vec3f(k*.1));
  let f2=radiance(c+vec3f(k*.6));
  let m=clamp(dot((f2-f1)/(fonds.y-fonds.x),vec3f(.2126,.7152,.0722)),0.,4.);
  return vec4f(max(f1-vec3f(m*fonds.x),vec3f(0.)),m);
}
struct Aspect { couleur:vec4f, deviation:vec3f, refraction:f32 };
fn aspect(f:V)->Aspect {
  let versOeil=vue.oeil.xyz-f.position;
  let distance=max(length(versOeil),.0001);
  let v=versOeil/distance;
  let brut=normalize(f.normale);
  let n=select(-brut,brut,dot(brut,v)>=0.);
  let retention=filmRestant(f.balai);
  let mouillage=f.eau.x*retention;
  let vitesse=f.eau.y;
  let phase=f.eau.z;
  let id=f.eau.w;
  let empreinte=max(length(dpdx(f.uv)),length(dpdy(f.uv)));
  let fin=1.-smoothstep(.24,.86,empreinte*88.);
  let gros=1.-smoothstep(.24,.86,empreinte*34.);
  var gouttes=vec4f(0);
  if(mouillage>0. && gros>0.) {
    // Translation continue avec la distance parcourue. À l'arrêt, la gravité
    // fait descendre les perles ; en vitesse le film remonte sur le galbe.
    let p=f.uv+vec2f(0.,phase);
    gouttes=goutte(p*34.,id*19.71,mouillage,vitesse,vue.oeil.w,.5*empreinte*34.)*gros;
    if(fin>0.) {
      gouttes+=.58*goutte((f.uv+vec2f(0.,phase*.43))*88.,id*23.63+9.,mouillage,
        vitesse,vue.oeil.w+.7,.5*empreinte*88.)*fin;
    }
  }
  let tangente=f.tangent-n*dot(f.tangent,n);
  let t=tangente*inverseSqrt(max(dot(tangente,tangente),1e-8));
  let b=cross(n,t);
  let face=select(-1.,1.,dot(brut,v)>=0.);
  let normalEau=normalize(n+t*gouttes.x*.62+b*gouttes.y*.62*face);
  let incidence=clamp(dot(v,normalEau),0.,1.);
  // Schlick : réflexion normale du polycarbonate (~4 %) et reflet rasant.
  let fresnel=.041+.959*pow(1.-incidence,5.);
  let reflet=reflect(-v,normalEau);
  let transmission=refract(-v,normalEau,1./1.49);
  let lumiere=vue.lumiere.rgb*(1.-f.abri);
  let cosSoleil=max(dot(reflet,normalize(vue.soleil.xyz)),0.);
  let refletSolaire=pow(cosSoleil,238.)*1.25+pow(cosSoleil,34.)*.10;
  let absorption=.020+.036*(1.-incidence);
  let relief=clamp(gouttes.z,0.,1.);
  let alpha=clamp(absorption+fresnel*.87+relief*.19+gouttes.w*.06,0.,.91);
  let teint=mix(vue.horizon.rgb,vue.ambiance.rgb,.31+.64*f.abri)*vec3f(.89,.97,1.);
  let refracte=environnement(transmission,f.abri);
  let couleur=(environnement(reflet,f.abri)*fresnel*.87+teint*absorption+
      refracte*relief*.19+lumiere*(refletSolaire*(.10+.56*fresnel)+gouttes.w*.085)) / max(alpha,.001);
  let brume=1.-exp(-distance*max(vue.brume.w,0.)*.65);
  let deviation=(normalEau-n)*.013+(transmission+v)*.0018;
  // Cristaux fixés au verre en coordonnées locales. La distance et les dérivées
  // filtrent les petits grains ; le dépôt fond en eau lorsque l'averse cesse.
  let cellule=f.uv*64.+id*.39;
  let grain=h(floor(cellule));
  let centre=fract(cellule)-(.23+.54*grain.xy);
  let rayon=.09+.22*grain.x;
  let flocon=(1.-smoothstep(rayon*.65,rayon+min(.19,empreinte*45.),length(centre)))*
      smoothstep(grain.z*.93,grain.z*.93+.07,f.neige*retention)*gros;
  let blanc=mix(vec3f(.48,.55,.61),vec3f(.91,.95,.98),grain.y)*(1.-.45*f.abri);
  let depot=flocon*.85;
  let finalAlpha=alpha+(1.-alpha)*depot;
  let teinte=mix(couleur*alpha,blanc,depot)/max(finalAlpha,.001);
  return Aspect(vec4f(mix(teinte,vue.brume.rgb,brume),finalAlpha),deviation,(.10+relief*.72)*(1.-fresnel));
}
@fragment fn verre(f:V)->@location(0) vec4f {
  let c=aspect(f).couleur;
  return melange(c.rgb*c.a,1.-c.a);
}
@fragment fn verreRefractant(f:V)->@location(0) vec4f {
  let a=aspect(f);
  let cible=vue.clip*vec4f(f.position+a.deviation,1.);
  let dim=vec2f(textureDimensions(scene));
  let uv=f.clip.xy/dim;
  let projetee=cible.xy/max(cible.w,.0001)*vec2f(.5,-.5)+.5;
  let delta=clamp(projetee-uv,-10./dim,10./dim);
  let lecture=uv+delta;
  let bord=min(lecture,1.-lecture)*dim;
  let poids=a.refraction*smoothstep(.5,2.,min(bord.x,bord.y))*smoothstep(.0,.45,length(delta*dim));
  let fond=textureSampleLevel(scene,bilineaire,clamp(lecture,.5/dim,1.-.5/dim),0.).rgb;
  let part=(1.-a.couleur.a)*poids;
  // Le fond réfracté est lu en radiance dans la copie de la scène : il revient en valeur affichée pour le mélange.
  return melange(a.couleur.rgb*a.couleur.a+affiche(fond)*part,1.-a.couleur.a-part);
}`;
  function sommetUnique(gpu, triangles) {
    const donnees=new Float32Array(triangles.length*18);
    let offset=0;
    for(const t of triangles)for(let k=0;k<3;k++){
      donnees.set(t[k],offset);donnees.set(t[k+3],offset+3);offset+=6;
    }
    const buffer=gpu.device.createBuffer({label:'BITUME · géométrie saute-vent',size:donnees.byteLength,
      usage:GPUBufferUsage.VERTEX,mappedAtCreation:true});
    new Float32Array(buffer.getMappedRange()).set(donnees);buffer.unmap();
    return buffer;
  }
  const bornes=(v,a,b)=>Math.max(a,Math.min(b,v));
  function defilement(vitesse,averse) {
    return .0038-bornes((vitesse||0)/72,-1,1)*(.020+.011*bornes(averse||0,0,1));
  }
  // État de la voiture, avancé une seule fois quel que soit le nombre de vues et de rétros.
  function avancer(verre,dt,vitesse,averse,abri) {
    if(!verre)return;
    const pas=Number.isFinite(dt)&&dt>0?dt:0;
    verre.phase=(verre.phase||0)+pas*defilement(vitesse,averse);
    const ombre=abri?1:0;
    if (!Number.isFinite(verre.ombre)) verre.ombre=ombre;
    else if (verre.ombre!==ombre) verre.ombre+=(ombre-verre.ombre)*-Math.expm1(-pas/.18);
    verre.abri=!!abri;
  }
  function signalerPerte(etat){etat.perdu=true;}
  // rendu : le moteur FERRO de la vue, dont le verre suit la courbe d'affichage et l'exposition (stats).
  function creer(gpu, triangles, rendu, pareBrise) {
    if(!gpu?.device || !triangles?.length)return null;
    const device=gpu.device, nombre=triangles.length*3;
    const geometrie=sommetUnique(gpu,triangles), module=device.createShaderModule({label:'BITUME · verre de la monoplace',code:shader});
    const vitre205=pareBrise?.length ? sommetUnique(gpu,pareBrise) : null;
    const layout=device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:'uniform'}}]});
    const layoutScene=device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:'float'}},
      {binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{type:'filtering'}}]});
    const filtre=device.createSampler({minFilter:'linear',magFilter:'linear'});
    const pipelineLayouts=[[layout],[layout,layoutScene]].map(bindGroupLayouts=>device.createPipelineLayout({bindGroupLayouts}));
    const pipelines=new Map(), histoire=new Map(), zero=[0,0,0], blanc=[1,1,1], soleil=[.4,.8,.3];
    let temps=0, pluie=0, etape=0, libere=false;
    const appareil={perdu:false};
    const vues=[0,1].map(()=>{
      const camera=device.createBuffer({size:192,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      const groupe=device.createBindGroup({layout,entries:[{binding:0,resource:{buffer:camera}}]});
      return {elements:[],ordre:[],vueScene:null,groupeScene:null,n:0,donnees:new Float32Array(24*16),buffer:null,camera,groupe,uniformes:new Float32Array(48)};
    });
    device.lost.then(signalerPerte.bind(null,appareil));
    function pipeline(vue,avecScene){
      const cle=vue.format+'/'+vue.depthFormat+'/'+vue.samples+'/'+(avecScene?1:0);
      let p=pipelines.get(cle);
      if(!p){
        p=device.createRenderPipeline({label:'BITUME · saute-vent '+cle,layout:pipelineLayouts[Number(avecScene)],
          vertex:{module,entryPoint:'sommet',buffers:[{arrayStride:24,attributes:[
            {shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'}]},
            {arrayStride:96,stepMode:'instance',attributes:[...Array.from({length:5},(_,i)=>({shaderLocation:2+i,offset:i*16,format:'float32x4'})),{shaderLocation:7,offset:80,format:'float32x4'}]}]},
          // Couleur : a + m·fond (voir `melange`). Alpha : la scène y porte le poids des reflets d'écran de la surface
          // vue derrière le verre ; le verre n'y touche plus, sans quoi FERRO 0.3.39 mélangerait en radiance des
          // reflets de la route sous toute la glace.
          fragment:{module,entryPoint:avecScene?'verreRefractant':'verre',targets:[{format:vue.format,blend:{
            color:{srcFactor:'one',dstFactor:'src-alpha'},alpha:{srcFactor:'zero',dstFactor:'one'}}}]},
          primitive:{topology:'triangle-list',cullMode:'none'},depthStencil:{format:vue.depthFormat,depthCompare:'less-equal',depthWriteEnabled:false},
          multisample:{count:vue.samples}});
        pipelines.set(cle,p);
      }
      return p;
    }
    function commencer(t,averse){
      temps=Number.isFinite(t)?t:0;pluie=bornes(averse||0,0,1);etape++;
      for(const vue of vues)vue.n=0;
    }
    function ajouter(mesh,vitesse,id,overlay,mouillage,phaseVoiture,ombre=0){
      if(libere||appareil.perdu||!mesh?.p)return false;
      const eau=bornes(Number.isFinite(mouillage)?mouillage:pluie,0,1), air=bornes(Math.abs(vitesse||0)/72,0,1);
      const cle=id??mesh;
      let h=histoire.get(cle);
      if(!h){h={phase:0,dernier:temps,codes:[-1,-1],indice:[0,0]};histoire.set(cle,h);}
      const dt=bornes(temps-h.dernier,0,.2);
      if(temps<h.dernier)h.phase=0;
      h.phase=Number.isFinite(phaseVoiture)?phaseVoiture:h.phase+dt*defilement(vitesse,pluie);h.dernier=temps;
      const l=overlay?1:0, vue=vues[l];
      let i=h.indice[l];
      if(h.codes[l]!==etape){h.codes[l]=etape;i=h.indice[l]=vue.n++;}
      const e=vue.elements[i]||(vue.elements[i]={});
      e.mesh=mesh;e.eau=eau;e.air=air;e.phase=h.phase;e.ombre=bornes(ombre,0,1);e.id=Number.isFinite(id)?id:0;
      return true;
    }
    function collecter(mesh){
      const e=mesh?.surfaceVerre;
      return !!e && (!e.pareBrise || !!vitre205) && ajouter(mesh,e.vitesse,e.id,!!mesh.overlay,e.mouillage,e.phase,e.ombre??Number(!!e.abri));
    }
    function dessiner(pass,v,overlay){
      const vue=vues[overlay?1:0],n=vue.n;
      if(!n||libere||appareil.perdu)return null;
      const u=vue.uniformes, o=v.origine||zero, oeil=v.oeil;
      u.set(v.vp);for(let k=0;k<3;k++)u[16+k]=oeil[k]-o[k];
      u[19]=temps%8192;u.set(v.soleil||soleil,20);u.set(v.couleurSoleil||blanc,24);
      u.set(v.ciel||blanc,28);u.set(v.horizon||blanc,32);u.set(v.ambiance||zero,36);
      u.set(v.brouillard||zero,40);u[43]=v.densite||0;
      const reglage=rendu?.stats;u[44]=reglage?.tonemap==='agx'?1:0;
      u[45]=Number.isFinite(reglage?.exposure)&&reglage.exposure>0?reglage.exposure:1;
      device.queue.writeBuffer(vue.camera,0,u);
      if(vue.donnees.length<n*24 || !vue.buffer){
        if(vue.donnees.length<n*24)vue.donnees=new Float32Array(24*2**Math.ceil(Math.log2(n)));
        vue.buffer?.destroy();
        vue.buffer=device.createBuffer({label:'BITUME · instances saute-vent',size:vue.donnees.byteLength,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.VERTEX});
      }
      // Ordre fond puis avant pour les vitres qui se recouvrent. La profondeur du châssis,
      // du pilote, des roues et des autres opaques est celle de cette même passe.
      for(let i=0;i<n;i++){
        const e=vue.elements[i],p=e.mesh.p;
        e.distance=(p[0]-oeil[0])**2+(p[1]-oeil[1])**2+(p[2]-oeil[2])**2;
        let j=i;
        while(j>0 && vue.ordre[j-1].distance<e.distance){vue.ordre[j]=vue.ordre[j-1];j--;}
        vue.ordre[j]=e;
      }
      const m=vue.donnees;
      for(let i=0;i<n;i++){
        const e=vue.ordre[i],mesh=e.mesh, r=mesh.r||zero,s=mesh.s||blanc,p=mesh.p,k=i*24;
        // Colonnes Euler Z·Y·X comme le poseur FERRO, normales par l'inverse transposée.
        const cx=Math.cos(r[0]),sx=Math.sin(r[0]),cy=Math.cos(r[1]),sy=Math.sin(r[1]),cz=Math.cos(r[2]),sz=Math.sin(r[2]);
        m[k]=cz*cy;m[k+1]=sz*cy;m[k+2]=-sy;m[k+3]=e.eau;
        m[k+4]=cz*sy*sx-sz*cx;m[k+5]=sz*sy*sx+cz*cx;m[k+6]=cy*sx;m[k+7]=e.air;
        m[k+8]=cz*sy*cx+sz*sx;m[k+9]=sz*sy*cx-cz*sx;m[k+10]=cy*cx;m[k+11]=e.phase;
        m[k+12]=p[0]-o[0];m[k+13]=p[1]-o[1];m[k+14]=p[2]-o[2];m[k+15]=e.ombre;
        m[k+16]=s[0];m[k+17]=s[1];m[k+18]=s[2];m[k+19]=e.id;const verre=mesh.surfaceVerre, centre=verre?.pareBrise && B.voiture205?.pareBrise?.centre;
        m[k+20]=verre?.neige||0;m[k+21]=centre ? (verre.cycleBalais||0) : -1;
        m[k+22]=centre ? centre[0] : 0;m[k+23]=centre ? centre[2] : 0;
      }
      device.queue.writeBuffer(vue.buffer,0,m,0,n*24);
      const avecScene=!!v.sceneCouleur;
      pass.setPipeline(pipeline(v,avecScene));pass.setBindGroup(0,vue.groupe);
      // FERRO n'expose que la couleur du monde déjà résolue dans une texture distincte.
      if(avecScene){
        if(vue.vueScene!==v.sceneCouleur){
          vue.vueScene=v.sceneCouleur;vue.groupeScene=device.createBindGroup({layout:layoutScene,entries:[
            {binding:0,resource:v.sceneCouleur},{binding:1,resource:filtre}]});
        }
        pass.setBindGroup(1,vue.groupeScene);
      }else{vue.vueScene=vue.groupeScene=null;}
      pass.setVertexBuffer(1,vue.buffer);
      let drawCalls=0, triangles=0;
      for(let debut=0;debut<n;) {
        const avant205=!!vue.ordre[debut].mesh.surfaceVerre?.pareBrise;
        let fin=debut+1;
        while(fin<n && !!vue.ordre[fin].mesh.surfaceVerre?.pareBrise===avant205) fin++;
        const sommets=avant205 ? pareBrise.length*3 : nombre;
        pass.setVertexBuffer(0,avant205 ? vitre205 : geometrie);
        pass.draw(sommets,fin-debut,0,debut); drawCalls++; triangles+=(fin-debut)*sommets/3;
        debut=fin;
      }
      return {drawCalls,instances:n,triangles};
    }
    function liberer(){
      if(libere)return;libere=true;geometrie.destroy();vitre205?.destroy();
      for(const vue of vues){vue.camera.destroy();vue.buffer?.destroy();vue.elements.length=vue.ordre.length=0;vue.vueScene=vue.groupeScene=null;vue.n=0;}
      histoire.clear();pipelines.clear();
    }
    return {commencer,ajouter,collecter,dessiner,liberer};
  }
  // Le backend WebGL2 dessine les dépôts en un lot par matière, à la même pose
  // que la vitre. Chaque empreinte reste dans un triangle de la peau du verre.
  const peauxPreparees = new Set(), instancesVerre = new WeakMap();
  // Découpage construit une seule fois. La monoplace conserve son lot unique.
  const secteursGL = [[],[]];
  function phaseBalai(x,z) {
    const hauteur=((.765+.024*(1-(z/.69)**2)-x)/.590-.065)*.73;
    for(const [pivot,interieur,exterieur] of B.voiture205.BALAIS) {
      const dz=z-pivot, rayon=Math.hypot(dz,hauteur);
      const t=(Math.atan2(hauteur,dz)-B.voiture205.DEPART_BALAI)/B.voiture205.COURSE_BALAI;
      if (rayon>=interieur && rayon<=exterieur && t>=0 && t<=1)
        return Math.min(7,Math.floor(8*Math.acos(1-2*t)/Math.PI));
    }
    return -1;
  }
  function retentionGL(secteur,cycle) {
    const aller=(secteur+.5)/16;
    if(secteur<0 || cycle<aller) return 1;
    let age=(cycle-aller)%1;
    if(cycle>=1-aller) age=Math.min(age,(cycle-1+aller)%1);
    const t=Math.max(0,Math.min(1,(age-.025)/.815));
    return .025+.91*t*t*(3-2*t);
  }
  const pluieGL = [.62,.77,.87], neigeGL = [.91,.95,.99];
  function preparerWebGL() {
    const formes = [B.voiture?.FORMES.bulle, B.voiture205?.pareBrise];
    for (const [index, forme] of formes.entries()) {
      if (!forme || peauxPreparees.has(index)) continue;
      const faces = index ? forme.tri.filter(t => t[3][0]+t[4][0]+t[5][0] > 0) : forme.tri.slice(0,forme.tri.length/2);
      const aires = []; let total = 0, seed = 808;
      const hasard = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      for (const [a,b,c] of faces) {
        const u = b.map((v,j)=>v-a[j]), v = c.map((x,j)=>x-a[j]);
        total += Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]); aires.push(total);
      }
      if (!total) continue;
      for (const neige of [false,true]) {
        const empreintes = [], secteurs = new Map();
        for (let i=0;i<(neige?135:90);i++) {
          const cible=hasard()*total, t=faces[aires.findIndex(a=>a>=cible)];
          const u=Math.sqrt(hasard())*.94+.03, v=.02+hasard()*.96;
          const poids=[1-u,u*(1-v),u*v], n=t[3];
          const centre=t[0].map((_,k)=>poids.reduce((a,w,j)=>a+w*t[j][k],0)-n[k]*.0018);
          // Les côtés sont des combinaisons convexes avec les sommets du triangle :
          // aucune empreinte ne déborde sur les montants ou la route.
          const extremites=t.slice(0,3).map(p=>{
            const long=Math.hypot(...p.map((x,k)=>(x-centre[k])*(forme.taille?.[k]||1)));
            const f=Math.min(.5,(neige?.004:.0025)*(1+hasard())/Math.max(.0001,long));
            return p.map((x,k)=>centre[k]+f*(x-centre[k]));
          });
          const envers=n.map(x=>-x);
          const face=[extremites[0],extremites[2],extremites[1],envers,envers,envers], dos=[extremites[0],extremites[1],extremites[2],n,n,n];
          empreintes.push(face,dos);
          if(index) {
            const secteur=phaseBalai(centre[0]*forme.taille[0]+forme.centre[0],centre[2]*forme.taille[2]+forme.centre[2]);
            if(!secteurs.has(secteur)) secteurs.set(secteur,[]);
            secteurs.get(secteur).push(face,dos);
          }
        }
        for(const [secteur,tri] of secteurs) {
          const shape='bitume-verre-1-'+Number(neige)+'-s'+secteur;
          globalThis.FRender.forme(shape,tri);secteursGL[Number(neige)].push({shape,secteur});
        }
        globalThis.FRender.forme('bitume-verre-'+index+'-'+Number(neige),empreintes);
      }
      peauxPreparees.add(index);
    }
  }
  function ajouterWebGL(sortie, etat) {
    if (!etat || !(etat.mouillage>.008 || etat.neige>.008)) return;
    const index=Number(!!etat.pareBrise);
    if (!peauxPreparees.has(index)) return;
    const vitre=sortie.find(o=>o.surfaceVerre===etat);
    if (!vitre) return;
    let couches=instancesVerre.get(etat);
    if (!couches) {
      couches=[pluieGL,neigeGL].map((color,i)=>({shape:'bitume-verre-'+index+'-'+i,color,
        mat:i?7:19,fx:true,alpha:0,overlay:false,fxPriority:'hazard'}));
      if(index) for(let i=0;i<2;i++) couches[i].secteurs=secteursGL[i].map(s=>({...couches[i],...s}));
      instancesVerre.set(etat,couches);
    }
    for (let i=0;i<2;i++) {
      const quantite=i?etat.neige:etat.mouillage;
      if (!(quantite>.008)) continue;
      const couche=couches[i], subdivise=index && etat.cycleBalais>0, n=subdivise?couche.secteurs.length:1;
      for(let j=0;j<n;j++) {
        const o=subdivise?couche.secteurs[j]:couche;
        o.p=vitre.p;o.r=vitre.r;o.s=vitre.s;o.overlay=vitre.overlay;
        o.alpha=Math.min(1,quantite*(i?1:.83))*(subdivise?retentionGL(o.secteur,etat.cycleBalais):1);
        if(o.alpha>.008) sortie.push(o);
      }
    }
  }
  B.sauteVentWebGPU={creer,avancer,preparerWebGL,ajouterWebGL};
})(globalThis.BITUME=globalThis.BITUME||{});
