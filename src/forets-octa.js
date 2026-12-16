/* BITUME T3. Imposteurs des houppiers lointains. Chaque case de l'atlas est une projection orthographique du
   houppier d'un modèle du lot distant, cuite par le GPU au premier affichage du décor selon une grille
   hémi-octaédrique : du zénith à l'horizon, une vue plus basse reprend celle de l'horizon. Seules les essences
   du décor sont cuites. L'atlas A garde la normale et la couverture ; l'atlas B le bruit de pigment des
   feuilles, la profondeur et la hauteur locale, prémultipliés par la couverture. L'affichage mêle les trois
   vues voisines recalées par leur profondeur sans resserrer l'écart de leurs normales, ombre le houppier par sa vue cuite la plus proche du
   soleil et éclaire comme le feuillage de FERRO (matière 27, recette 7). Un « séisme de feuilles » procédural
   (deux bruits de valeur décalés par arbre, amplitude abattue quand le grain passerait sous trois pixels)
   rend au houppier cuit la granularité d'ombre que les niveaux réduits lissent, sans toucher à la géométrie
   ni à la couverture : le maillage la garde par ses triangles, l'imposteur la prend par le bruit. */
(function (B) {
  'use strict';
  // État du relais maillage → imposteurs (mission du 6 décembre 2026) : facteurRelais est le coefficient de la
  // distance bascule projetée, 170 la valeur historique du jeu ; 420 en Fine, posé par src/jeu.js selon le palier.
  const etat = { facteurRelais: 170, relaisInterieur: .6 };
  const grille = 9, casePx = 64, dimension = grille * casePx, niveaux = 4;
  // Chaque arbre a un rang permanent. Le maillage et son imposteur se partagent les pixels pendant son relais.
  const flottantsInstance = 12;
  const bases = `
const CASE=${casePx}.;
fn hemiDecoder(e:vec2f)->vec3f {
  let p=vec2f(e.x+e.y,e.x-e.y)*.5;
  return normalize(vec3f(p.x,max(0.,1.-abs(p.x)-abs(p.y)),p.y));
}
fn hemiEncoder(d:vec3f)->vec2f {
  let h=vec3f(d.x,max(d.y,0.),d.z);
  let p=h.xz/max(abs(h.x)+h.y+abs(h.z),.00001);
  return vec2f(p.x+p.y,p.x-p.y);
}
fn repere(n:vec3f)->mat3x3f {
  var r=vec3f(1.,0.,0.);
  if(dot(n.xz,n.xz)>.00001){r=normalize(vec3f(n.z,0.,-n.x));}
  return mat3x3f(r,cross(n,r),n);
}
fn hachage(p:vec2f)->f32 { var p3=fract(vec3f(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
fn bruit(p:vec2f)->f32 {
  let a=floor(p); var b=fract(p); b=b*b*(3.-2.*b);
  return mix(mix(hachage(a),hachage(a+vec2f(1.,0.)),b.x),mix(hachage(a+vec2f(0.,1.)),hachage(a+vec2f(1.,1.)),b.x),b.y);
}`;
  // Bruit de valeur de FERRO (hash, noise) : le pigment d'une feuille suit surfaceNoise(leafUV, 3.2).
  const cuisson = bases + `
struct Cuisson { dims:vec4f };
@group(0) @binding(0) var<uniform> c:Cuisson;
struct Sortie { @builtin(position) pos:vec4f, @location(0) normale:vec3f, @location(1) local:vec3f, @location(2) prof:f32 };
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@builtin(instance_index) i:u32)->Sortie{
  let tile=vec2f(f32(i%9u),f32(i/9u));let base=repere(hemiDecoder(tile*.25-1.));
  let q=transpose(base)*p/(2.*c.dims.w); let uv=(tile+.5+q.xy*vec2f(1.,-1.))/9.;
  var o:Sortie;o.pos=vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),.5-q.z,1.);o.normale=n;o.local=p;o.prof=.5+q.z;return o;
}
struct Cibles { @location(0) a:vec4f, @location(1) b:vec4f };
@fragment fn fs(v:Sortie)->Cibles{
  let n=normalize(v.normale); let an=abs(n); let plante=v.local*c.dims.xyz;
  var feuille=plante.xy; if(an.y>.65){feuille=plante.xz;} else if(an.x>an.z){feuille=plante.zy;}
  var o:Cibles; o.a=vec4f(n*.5+.5,1.); o.b=vec4f(bruit(feuille*3.2),v.prof,clamp(v.local.y+.5,0.,1.),1.); return o;
}`;
  const reduction = `
@group(0) @binding(0) var src:texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(vec2f(f32((i<<1u)&2u),f32(i&2u))*2.-1.,0.,1.);
}
@fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f {
  let q=vec2i(p.xy)*2;
  return .25*(textureLoad(src,q,0)+textureLoad(src,q+vec2i(1,0),0)+textureLoad(src,q+vec2i(0,1),0)+textureLoad(src,q+1,0));
}`;
  const affichage = bases + `
struct Vue {vp:mat4x4f,oeil:vec4f,soleil:vec4f,direct:vec4f,c0:vec4f,brume:vec4f,c1:vec4f,c2:vec4f,ambiance:vec4f,cielHaut:vec4f,cielBas:vec4f};
@group(0) @binding(0) var<uniform> u:Vue;
@group(0) @binding(1) var atlasA:texture_2d_array<f32>;
@group(0) @binding(2) var atlasB:texture_2d_array<f32>;
@group(0) @binding(3) var filtre:sampler;
struct V { @builtin(position) pos:vec4f,@location(0) local:vec3f,@location(1) @interpolate(flat) grille:vec2f,
  @location(2) @interpolate(flat) pigment:vec4f,@location(3) @interpolate(flat) rotation:vec4f,
  @location(4) @interpolate(flat) rayon:vec4f,@location(5) @interpolate(flat) vue:vec3f,@location(6) @interpolate(flat) demi:f32,
  @location(7) @interpolate(flat) graine:vec2f };
@vertex fn vs(@builtin(vertex_index) j:u32,@location(0) centre:vec4f,@location(1) forme:vec4f,@location(2) couleur:vec4f)->V {
  let sens=u.oeil.xyz-centre.xyz;let c=forme.y;let s=forme.z;
  let dir=normalize(vec3f(c*sens.x-s*sens.z,sens.y*centre.w/forme.x,s*sens.x+c*sens.z));
  // Quadrilatère et case à la mesure de la sphère englobante du houppier (couleur.w), pas du cube entier.
  let base=repere(dir);let xy=(vec2f(f32(j&1u),f32(j>>1u))*2.-1.)*couleur.w;
  let p=base[0]*xy.x+base[1]*xy.y;
  var monde=centre.xyz+vec3f((c*p.x+s*p.z)*centre.w,p.y*forme.x,(-s*p.x+c*p.z)*centre.w);
  // Balancement du fût FERRO (matières 26 et 27) : même phase et même amplitude que le bois dessiné.
  let phase=u.oeil.w*.85+dot(centre.xz,vec2f(.37,.21));
  let racine=clamp(p.y+.5,0.,1.);let vent=racine*racine*u.soleil.w*.062*clamp(forme.x,.25,4.);
  monde.x+=sin(phase)*vent;monde.z+=cos(phase*.73)*vent*.65;
  // Grand vent (FERRO 0.3.73) : même front de rafale que les arbres dessinés devant. La carte ne porte que le houppier :
  // il file sous le vent comme la moyenne de ses branches, au-dessus d'un fût qui reste droit.
  let force=u.cielBas.w*(.45+.55*u.cielBas.w);
  if(force>0.){
    let sensVent=vec2f(u.ambiance.w,u.cielHaut.w);let t=u.oeil.w;
    let long=dot(centre.xz,sensVent);let travers=dot(centre.xz,vec2f(-sensVent.y,sensVent.x));
    let rafale=clamp(.5+.34*sin(long*.052-t*.95+1.4*sin(travers*.031+t*.11))+.22*sin(long*.121-t*2.1+travers*.067),0.,1.);
    let haut=clamp((p.y+.5)*forme.x,0.,22.);
    let pousse=.08+.92*rafale*rafale+.20*sin(t*2.4+centre.x*.61+centre.z*.47);
    let penche=(.80*min(haut*.35,1.)+.15*max(haut-7.,0.))*force*pousse;
    monde=vec3f(monde.x+sensVent.x*penche,monde.y-penche*penche*.045,monde.z+sensVent.y*penche);
  }
  var v:V;v.pos=u.vp*vec4f(monde,1.);v.pos.z=(v.pos.z+v.pos.w)*.5;
  let distance=length(sens);
  v.local=p;v.grille=(hemiEncoder(dir)+1.)*4.;v.pigment=vec4f(couleur.rgb,forme.w);v.demi=couleur.w;
  v.rotation=vec4f(c,s,distance,centre.w/forme.x);v.vue=sens/max(distance,.001);
  // Bruit de pigment intégré vers sa moyenne comme surfaceNoise (empan d'un pixel en mètres à cette distance) ;
  // le signe retourne le motif d'un arbre sur deux pour que les voisins de même modèle diffèrent.
  let detail=1.-smoothstep(.35,.9,distance*u.c2.w*3.2);
  let retourne=fract(sin(dot(centre.xz,vec2f(12.9898,78.233)))*43758.5453)>.5;
  // Graine du séisme de feuilles : la position de l'arbre décale son motif de bruit, comme leafUV+vAnchor.xz
  // chez FERRO. Deux arbres voisins ne montrent jamais la même agitation de houppier.
  let g1=fract(sin(dot(centre.xz,vec2f(93.989,67.345)))*28001.987);
  let g2=fract(sin(dot(centre.xz,vec2f(12.578,41.236)))*19642.349);
  v.graine=vec2f(g1,g2);
  // Rotation propre à l'arbre de la lecture de l'atlas autour de l'axe du billboard
  // (arbres-suite2) : deux voisins de même variante ne montrent plus la même couronne
  // cuite. Le quadrilatère, la position monde et le balancement restent en place ;
  // seule la lecture tourne, et le recalage par profondeur suit la lecture tournée.
  let tour=g1*6.2831853;let ct=cos(tour);let st=sin(tour);
  v.local=base[0]*(ct*xy.x-st*xy.y)+base[1]*(st*xy.x+ct*xy.y);
  v.rayon=vec4f(dir,select(detail,-detail,retourne));return v;
}
fn fresnelSchlick(cosinus:f32,f0:vec3f)->vec3f { let q=1.-clamp(cosinus,0.,1.); let q2=q*q; return f0+(1.-f0)*q2*q2*q; }
fn reflet(n:vec3f,vue:vec3f,l:vec3f,r:f32,f0:vec3f)->vec3f {
  let h=normalize(vue+l);
  let nv=max(dot(n,vue),.001); let nl=max(dot(n,l),0.); let nh=max(dot(n,h),0.);
  let a=max(.055,r*r); let a2=a*a; let d=nh*nh*(a2-1.)+1.;
  let distribution=a2/max(3.141593*d*d,.00001); let k=(r+1.)*(r+1.)*.125;
  let visibilite=1./max(4.*(nv*(1.-k)+k)*(nl*(1.-k)+k),.001);
  return fresnelSchlick(max(dot(vue,h),0.),f0)*min(distribution*visibilite,12.)*nl;
}
@fragment fn fs(v:V)->@location(0) vec4f {
  // Partie fractionnaire de la couche : part réservée au maillage FERRO au même pixel.
  let resteProche=round(fract(v.pigment.w)*32.)*.1;
  let cellule=fract(52.9829189*fract(dot(floor(v.pos.xy),vec2f(.06711056,.00583715))));
  if(resteProche>0. && cellule<resteProche){discard;}
  let g=v.grille;let a0=min(floor(g),vec2f(7.));let f=g-a0;let milieu=select(vec2f(0.,1.),vec2f(1.,0.),f.x>=f.y);
  let poids=vec3f(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y));
  let couche=i32(v.pigment.w);
  let cote=2.*v.demi;
  let texels=max(length(dpdx(v.local)),length(dpdy(v.local)))*CASE/cote;
  // Flou du lointain (David, 12/12) : au-delà d'un texel par pixel, le niveau de l'atlas monte plus vite que
  // l'empan du pixel. Le houppier lointain s'adoucit à l'intérieur ; son étendue reste celle de la case cuite.
  let niveau=clamp(log2(texels)+.75*smoothstep(1.,6.,texels),0.,3.);let marge=.5*exp2(niveau)/CASE;
  var A=vec4f(0.);var Bc=vec4f(0.);var dominant=vec2f(0.);var domUV=vec2f(0.);var plus=0.;var avancee=0.;
  for(var k=0;k<3;k++){
    let t=select(select(a0+1.,a0+milieu,k==1),a0,k==0);
    let base=transpose(repere(hemiDecoder(t*.25-1.)));
    let q=base*v.local;let r=base*v.rayon.xyz;
    let uv0=clamp(.5+q.xy*vec2f(1.,-1.)/cote,vec2f(marge),vec2f(1.-marge));
    let b0=textureSampleLevel(atlasB,filtre,(t+uv0)/9.,couche,niveau);
    // Recalage : le rayon de l'œil rejoint la surface vue dans cette direction cuite.
    let avance=select(0.,((b0.g/max(b0.a,.0001)-.5)*cote-q.z)/max(r.z,.2),b0.a>.02);
    let uv=clamp(.5+(q.xy+r.xy*avance)*vec2f(1.,-1.)/cote,vec2f(marge),vec2f(1.-marge));
    A+=poids[k]*textureSampleLevel(atlasA,filtre,(t+uv)/9.,couche,niveau);
    Bc+=poids[k]*textureSampleLevel(atlasB,filtre,(t+uv)/9.,couche,niveau);
    avancee+=poids[k]*avance;
    if(poids[k]>plus){plus=poids[k];dominant=(t+uv)/9.;domUV=uv;}
  }
  // Bord net quand la case est agrandie (test alpha antialiasé), couverture moyenne quand elle est réduite.
  let couverture=A.a;
  let net=clamp((couverture-.5)/max(fwidth(couverture),.0001)+.5,0.,1.);
  let alpha=mix(net,couverture,clamp(log2(max(texels,.0001))+.5,0.,1.));
  if(alpha<.008){discard;}
  let inverse=1./max(couverture,.0001);
  // Trois vues voisines montrent des feuilles différentes : leur moyenne resserre les normales et le pigment
  // (plus clair de face, plus terne à contre-jour). On garde leur écart autour de la normale d'un niveau
  // plus grossier de la vue dominante, comme un mélange qui conserve la variance.
  let etale=1./sqrt(dot(poids,poids));
  let grossier=textureSampleLevel(atlasA,filtre,dominant,couche,min(niveau+2.,3.));
  let melange=A.rgb*(2.*inverse)-1.;
  // Sans couverture grossière dans la vue dominante, garder la normale mélangée.
  let mu=select(melange,grossier.rgb/max(grossier.a,.0001)*2.-1.,grossier.a>.01);
  let nCube=mu+(melange-mu)*etale;
  let pigBrut=.5+(Bc.r*inverse-.5)*etale;
  let accord=min(1.,length(nCube));
  let rot=v.rotation;
  let axe=vec3f(rot.x*nCube.x+rot.y*nCube.z,nCube.y*rot.w,-rot.y*nCube.x+rot.x*nCube.z);
  // Séisme de feuilles : deux bruits de valeur à l'échelle d'une grappe (une demi-douzaine de texels de case),
  // décalés par arbre et par position de surface. Le maillage garde cette texture par ses triangles ; les
  // niveaux réduits de l'atlas lissent le houppier cuit, on le lui rend sans toucher à la géométrie.
  let np=domUV*20.+v.graine*61.7;
  let p1=bruit(np)-.5;
  let p2=bruit(np+vec2f(23.17,9.43))-.5;
  // Le grain ne doit jamais passer sous 3 pixels : au-delà, on abat l'amplitude (lointain = houppier petit,
  // agitation fine = scintillement). La position reste fixée à la surface, seule l'amplitude varie.
  let dnp=max(length(dpdx(np)),length(dpdy(np)));
  let seisme=.30*clamp(.30/max(dnp,.0001),0.,1.);
  let n=normalize(axe/max(length(axe),.0001)+vec3f(p1,p2,p1*.37-p2*.61)*seisme);
  let vue=v.vue;let soleil=u.soleil.xyz;
  // Ombre propre du houppier, à la place de l'ombre lointaine de FERRO que reçoit le maillage : la vue cuite la
  // plus proche du soleil sert de carte d'ombre, lue au niveau 1 de l'atlas. Le point vu, trouvé par le recalage,
  // avance d'un dixième de case le long de sa normale comme le décalage normal de FERRO.
  let sc=normalize(vec3f(rot.x*soleil.x-rot.y*soleil.z,max(soleil.y,0.)*rot.w,rot.y*soleil.x+rot.x*soleil.z));
  let ts=clamp(round((hemiEncoder(sc)+1.)*4.),vec2f(0.),vec2f(8.));
  let bs=transpose(repere(hemiDecoder(ts*.25-1.)));
  let ps=bs*(v.local+v.rayon.xyz*avancee+nCube/max(accord,.0001)*.1);
  let uvs=clamp(.5+ps.xy*vec2f(1.,-1.)/cote,vec2f(4./CASE),vec2f(1.-4./CASE));
  let carte=textureSampleLevel(atlasB,filtre,(ts+uvs)/9.,couche,1.);
  let derriere=(carte.g/max(carte.a,.0001)-.5)*cote-ps.z;
  let eclaire=1.-carte.a*smoothstep(0.,.1,derriere);
  // Feuillage FERRO : pigment, sommet du houppier, pluie, cavité et transmission.
  let top=clamp(smoothstep(0.,.9,clamp(Bc.b*inverse,0.,1.))+p2*.15,0.,1.);
  let pigment=.5+(pigBrut-.5)*v.rayon.w;
  let mouille=clamp(u.direct.w,0.,1.)*(.24+.76*max(n.y,0.));
  // Marbrure par arbre (arbres-suite2) : bruit basse fréquence de la même graine que le
  // séisme, décalé d'une octave et de phase ; moyenne nulle (±8 %), il casse les
  // taches de couleur uniforme de la couronne cuite entre deux voisins sans faire
  // dériver la luminance moyenne de la forêt.
  let tache=bruit(vec2f(np*.21+13.84)+v.graine*37.1)-.5;
  let base=v.pigment.rgb*mix(vec3f(.72,.85,.61),vec3f(1.1,1.07,.77),pigment)*(.83+.17*top)*(1.-mouille*.12)*(1.+.16*tache);
  let rugosite=mix(.735,.32,mouille*.78);
  let transmission=(.26+.16*pigment)*(.65+.35*top)*(1.+p1*.30);
  var ciel=u.ambiance.rgb*(.72+.28*max(n.y,0.));
  if(u.c0.w>0.){ciel=max(vec3f(0.),u.c0.rgb+n.y*u.c1.rgb+(1.5*n.y*n.y-.5)*u.c2.rgb);}
  var lumiere=ciel*(.79+.21*top)+u.direct.rgb*max(dot(n,soleil),0.)*eclaire;
  lumiere+=u.direct.rgb*vec3f(.65,1.,.38)*transmission*max(dot(-n,soleil),0.)*eclaire*(.55+.45*pow(max(dot(-vue,soleil),0.),4.));
  let f0=vec3f(.04);
  var couleur=base*lumiere+u.direct.rgb*reflet(n,vue,soleil,rugosite,f0)*accord*eclaire;
  // Reflet analytique du ciel et du sol, comme le monde FERRO à l'extérieur.
  let refl=reflect(-vue,n);
  let dehors=mix(u.ambiance.rgb*.2,mix(u.cielBas.rgb,u.cielHaut.rgb,smoothstep(0.,1.,refl.y)),smoothstep(-.16,.18,refl.y));
  let env=mix(dehors,u.ambiance.rgb*.85,rugosite*rugosite*.8);
  let fresnel=f0+(max(vec3f(1.-rugosite),f0)-f0)*pow(1.-max(dot(n,vue),0.),5.);
  couleur+=env*fresnel*(.18+1.3*(1.-rugosite)*(1.-rugosite))*.5;
  if(u.c1.w>.5){
    let glint=pow(max(dot(n,normalize(vue+soleil)),0.),mix(240.,28.,rugosite))*mix(1.,.12,rugosite);
    couleur+=u.direct.rgb*glint*1.5*accord*eclaire;
    couleur+=mix(vec3f(.10,.085,.06),u.ambiance.rgb*.5,.5)*fresnel*(1.-smoothstep(-.4,.12,refl.y))*(.3+.7*(1.-rugosite));
    couleur+=env*fresnel*(1.-rugosite)*(1.-rugosite)*.5;
  }
  return vec4f(mix(couleur,u.brume.rgb,min(.86,1.-exp(-rot.z*u.brume.w))),alpha);
}`;
  const ressources = new WeakMap();
  function materiel(gpu) {
    const {device, format, depthFormat} = gpu;
    if (ressources.has(device)) return ressources.get(device);
    const module = device.createShaderModule({label: 'T3 • silhouettes', code: affichage});
    const layout = device.createBindGroupLayout({entries: [{binding: 0, visibility: 3, buffer: {}},
      {binding: 1, visibility: 2, texture: {viewDimension: '2d-array'}}, {binding: 2, visibility: 2, texture: {viewDimension: '2d-array'}},
      {binding: 3, visibility: 2, sampler: {}}]});
    const pipelines = new Map(), sampler = device.createSampler({minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear'});
    const moduleCuisson = device.createShaderModule({label: 'T3 • cuisson', code: cuisson});
    const cuire = device.createRenderPipeline({layout: 'auto', vertex: {module: moduleCuisson, entryPoint: 'vs', buffers: [{arrayStride: 24, attributes: [
      {shaderLocation: 0, offset: 0, format: 'float32x3'}, {shaderLocation: 1, offset: 12, format: 'float32x3'}]}]},
      fragment: {module: moduleCuisson, entryPoint: 'fs', targets: [{format: 'rgba8unorm'}, {format: 'rgba8unorm'}]}, primitive: {cullMode: 'back'},
      depthStencil: {format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less'}, multisample: {count: 4}});
    const moduleReduction = device.createShaderModule({label: 'T3 • réduction', code: reduction});
    const reduire = device.createRenderPipeline({layout: 'auto', vertex: {module: moduleReduction, entryPoint: 'vs'},
      fragment: {module: moduleReduction, entryPoint: 'fs', targets: [{format: 'rgba8unorm'}]}});
    const m = {layout, sampler, cuire, reduire, pipeline(count) {
      if (!pipelines.has(count)) pipelines.set(count, device.createRenderPipeline({layout: device.createPipelineLayout({bindGroupLayouts: [layout]}),
        vertex: {module, entryPoint: 'vs', buffers: [{arrayStride: 48, stepMode: 'instance', attributes: [0, 1, 2].map(i => ({shaderLocation: i, offset: i * 16, format: 'float32x4'}))}]},
        // L'alpha du fragment choisit les échantillons couverts. L'alpha de la
        // cible FERRO sert de réflectivité SSR : une feuille sèche y est sous le seuil.
        fragment: {module, entryPoint: 'fs', targets: [{format, blend: {
          color: {srcFactor: count === 1 ? 'src-alpha' : 'one', dstFactor: count === 1 ? 'one-minus-src-alpha' : 'zero'},
          alpha: {srcFactor: 'zero', dstFactor: count === 1 ? 'one-minus-src-alpha' : 'zero'}}}]},
        primitive: {topology: 'triangle-strip'}, multisample: {count, alphaToCoverageEnabled: count > 1},
        depthStencil: {format: depthFormat, depthWriteEnabled: count > 1, depthCompare: 'less-equal'}}));
      return pipelines.get(count);
    }};
    ressources.set(device, m); return m;
  }
  // Mélèze et palmier (arbres-suite2) : une seule couche d'atlas par variante au lieu
  // de deux, cuite depuis la forme « lisiere », la plus riche des deux. L'imposteur
  // garde la couronne fine sans ajouter de mémoire : le nombre de couches de ces
  // essences est divisé par deux, les autres essences sont inchangées.
  const couche = lot => lot.typeForet * 6 + lot.varianteForet * 2 + (lot.typeForet >= 4 ? 0 : Number(lot.lisiere));
  const nomCouche = c => {
    const t = Math.floor(c / 6);
    return 'futaie-' + ['feuillu', 'pin', 'sapin', 'bouleau', 'meleze', 'palmier'][t] + '-' +
      (Math.floor(c / 2) % 3) + '-' + (t >= 4 || c % 2 ? 'lisiere' : 'loin');
  };
  // Atlas d'un décor : seules ses essences, une couche par modèle, partagé par les vues de la même scène.
  const atlasDecors = new WeakMap();
  function atlasDecor(gpu, decor) {
    const deja = atlasDecors.get(decor);
    if (deja && deja.device === gpu.device) { deja.vues++; return deja; }
    const {device} = gpu, m = materiel(gpu), tailles = new Map();
    for (const lot of decor.lots) {
      if (!lot.foret || lot.nu || tailles.has(couche(lot))) continue;
      const s = lot.preparerLoin().filter(o => o.mat === 27).map(o => o.s).sort((a, b) => a[1] - b[1]);
      if (s.length) tailles.set(couche(lot), s[s.length >> 1]);
    }
    const liste = [...tailles.keys()].sort((a, b) => a - b), places = new Map(liste.map((c, i) => [c, i]));
    const n = Math.max(1, liste.length), usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    const atlas = nom => device.createTexture({label: 'T3 • atlas ' + nom, size: [dimension, dimension, n], mipLevelCount: niveaux, format: 'rgba8unorm', usage});
    const A = atlas('normales'), Bt = atlas('pigment et profondeur');
    const cible = format => device.createTexture({size: [dimension, dimension], format, sampleCount: 4, usage: GPUTextureUsage.RENDER_ATTACHMENT});
    const cibleA = cible('rgba8unorm'), cibleB = cible('rgba8unorm'), profondeur = cible('depth24plus');
    const encoder = device.createCommandEncoder({label: 'T3 • cuisson'}), jetables = [];
    const vueCouche = (t, i, niveau = 0) => t.createView({dimension: '2d', baseMipLevel: niveau, mipLevelCount: 1, baseArrayLayer: i, arrayLayerCount: 1});
    const rayons = new Map();
    for (const [i, c] of liste.entries()) {
      const sommets = []; let rayon = 0;
      for (const tri of FRender.shared.shapes.get(nomCouche(c))) for (let j = 0; j < 3; j++) {
        sommets.push(...tri[j], ...tri[j + 3]); rayon = Math.max(rayon, Math.hypot(...tri[j]));
      }
      // Marge d'un texel et demi pour le filtrage ; jamais plus que la demi-diagonale du cube.
      rayon = Math.min(Math.sqrt(3) / 2, rayon * (1 + 3 / casePx)); rayons.set(c, rayon);
      const tampon = device.createBuffer({size: sommets.length * 4, usage: GPUBufferUsage.VERTEX, mappedAtCreation: true});
      new Float32Array(tampon.getMappedRange()).set(sommets); tampon.unmap();
      const dims = device.createBuffer({size: 16, usage: GPUBufferUsage.UNIFORM, mappedAtCreation: true});
      new Float32Array(dims.getMappedRange()).set([...tailles.get(c), rayon]); dims.unmap(); jetables.push(tampon, dims);
      const passe = encoder.beginRenderPass({colorAttachments: [
        {view: cibleA.createView(), resolveTarget: vueCouche(A, i), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'discard'},
        {view: cibleB.createView(), resolveTarget: vueCouche(Bt, i), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'discard'}],
        depthStencilAttachment: {view: profondeur.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard'}});
      passe.setPipeline(m.cuire); passe.setBindGroup(0, device.createBindGroup({layout: m.cuire.getBindGroupLayout(0), entries: [{binding: 0, resource: {buffer: dims}}]}));
      passe.setVertexBuffer(0, tampon); passe.draw(sommets.length / 6, grille * grille); passe.end();
    }
    // Niveaux réduits : moyenne prémultipliée par la couverture. 64 est divisible par 8 :
    // aucune réduction ne mélange deux directions voisines.
    for (const t of [A, Bt]) for (let i = 0; i < liste.length; i++) for (let niveau = 1; niveau < niveaux; niveau++) {
      const passe = encoder.beginRenderPass({colorAttachments: [{view: vueCouche(t, i, niveau), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store'}]});
      passe.setPipeline(m.reduire); passe.setBindGroup(0, device.createBindGroup({layout: m.reduire.getBindGroupLayout(0), entries: [{binding: 0, resource: vueCouche(t, i, niveau - 1)}]}));
      passe.draw(3); passe.end();
    }
    device.queue.submit([encoder.finish()]);
    for (const t of jetables) t.destroy(); cibleA.destroy(); cibleB.destroy(); profondeur.destroy();
    const resultat = {device, places, rayons, vues: 1, A, B: Bt, vueA: A.createView({dimension: '2d-array'}), vueB: Bt.createView({dimension: '2d-array'}),
      octets: 2 * dimension * dimension * n * 4 * 4 / 3,
      liberer() { if (--this.vues > 0) return; A.destroy(); Bt.destroy(); atlasDecors.delete(decor); }};
    atlasDecors.set(decor, resultat); return resultat;
  }
  function empreinte(position, graine) {
    let h = graine;
    for (let k = 0; k < 3; k++) h = Math.imul(h ^ Math.round(position[k] * 1000), 16777619);
    h = Math.imul(h ^ (h >>> 16), 2246822519);
    return (h ^ (h >>> 13)) >>> 0;
  }
  function preparerLot(lot, places, rayons) {
    const arbres = lot.preparerLoin().filter(o => o.mat === 27), instances = new Float32Array(flottantsInstance * arbres.length);
    const place = places.get(couche(lot)), rayon = rayons.get(couche(lot));
    arbres.forEach((o, i) => instances.set([...o.p, o.s[0], o.s[1], Math.cos(o.r[1]), Math.sin(o.r[1]), place, ...o.color, rayon], flottantsInstance * i));
    // Une permutation stable répartit les relais sur toute la bande, sans paquets de seuils voisins.
    // La phase distingue les parcelles. Les coordonnées seules fixent l'ordre, jamais la caméra ni le temps.
    const graine = 2166136261 ^ couche(lot), cles = arbres.map(o => empreinte(o.p, graine));
    const ordre = Array.from({length: arbres.length}, (_, i) => i).sort((a, b) => cles[a] - cles[b] || a - b);
    const phase = .25 + .5 * empreinte(lot.centre, graine) / 4294967296, rangs = new Float32Array(arbres.length);
    ordre.forEach((i, rang) => { rangs[i] = (rang + phase) / arbres.length; });
    return {instances, rangs, selection: new Uint8Array(arbres.length), maillage: null, ordreMaillage: null};
  }
  function preparerMaillage(bloc, lot, environnement) {
    if (bloc.maillage) return;
    const arbres = lot.preparerLoin().filter(o => o.mat === 27), parForme = new Map();
    arbres.forEach((o, i) => {
      let indices = parForme.get(o.shape);
      if (!indices) parForme.set(o.shape, indices = []);
      indices.push(i);
    });
    // Le packer regroupe les formes : rattacher ses rangs à ceux des arbres, même si plusieurs formes coexistent.
    bloc.maillage = FRender.shared.pack(arbres, environnement);
    bloc.ordreMaillage = new Uint32Array(bloc.maillage.values.length / 16);
    for (const groupe of bloc.maillage.groups) bloc.ordreMaillage.set(parForme.get(groupe.name), groupe.offset / 64);
  }
  // Le bois conserve le matériau 26, le vent et les profondeurs de FERRO.
  // Les indices historiques restent ceux de la prairie et du masque d'occlusion.
  const scenes = new WeakMap();
  function lotsPrincipaux(decor, originaux) {
    const precedent = scenes.get(decor);
    if (precedent?.originaux === originaux) return precedent.lots;
    const lots = originaux.slice(), couronnes = new Map();
    for (let i = 0; i < decor.lots.length; i++) {
      const lot = originaux[i];
      if (!lot.foret || lot.nu) continue;
      const bois = () => lot.preparerLoin().filter(o => Math.floor(o.mat) === 26);
      const feuilles = () => lot.preparerLoin().filter(o => o.mat === 27);
      // Au premier plan, garder le lot composé, dans son ordre d'origine.
      lots[i] = {...lot, preparerLoin: bois, objetsOmbreLointaine: bois,
        preparerDetail: () => ({objets: lot.preparerDetail().objets, loin: bois()})};
      couronnes.set(i, lots.length);
      lots.push({...lot, preparerLoin: feuilles, objetsOmbreLointaine: feuilles,
        preparerDetail: () => ({objets: [], loin: feuilles()})});
    }
    scenes.set(decor, {originaux, lots, couronnes, detail: 1}); return lots;
  }
  function creer(rendu) {
    const {device} = rendu.gpu, m = materiel(rendu.gpu), u = new Float32Array(56);
    const uniform = device.createBuffer({size: u.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
    const shared = FRender.shared, index = shared.lotViewState(), rang = new WeakMap(), retenus = [];
    let instances = new WeakMap(), ancien, atlas, groupe, lots, masque, precedent, taille = 0, donnees, tampon, conditions, meteo, forceVent, photo, environnement;
    let generation = 0, image = 0, debutModifie = Infinity, finModifiee = 0;
    const raccords = [], groupesRaccord = [], lotsTransition = [];
    const paquetRaccord = {values: new Float32Array(0), groups: [], version: 0};
    let donneesRaccord = new Float32Array(0);
    const base = {};
    const mesure = {lots: 0, arbres: 0, triangles: 0, couches: 0, octets: 0, lotsTransition: 0, arbresTransition: 0};
    const fx = {
      lotsTransition,
      gpuShadow(p, v) { return precedent?.gpuShadow?.(p, v); },
      gpuPrepare(p, v) { precedent?.gpuPrepare?.(p, v); },
      gpuColor(p, v) {
        const autre = precedent?.gpuColor?.(p, v); if (!mesure.arbres) return autre;
        Object.assign(base, {skyTop: v.cielHaut, skyBottom: v.cielBas, ambient: v.ambiance, sunColor: v.couleurSoleil,
          fog: v.brouillard, fogDensity: v.densiteBrouillard, wind: ancien.atmosphere.wind});
        meteo = shared.bitumeWeather(base, conditions, v.temps, meteo);
        const ciel = shared.skyIrradiance(meteo);
        u.set(v.vp); u.set(v.oeil, 16); u[19] = v.temps; u.set(v.soleil, 20); u[23] = meteo.wind * forceVent;
        u.set(meteo.sunColor, 24); u[27] = meteo.values[0]; u.set(ciel.c0, 28); u.set(meteo.fog, 32); u[35] = meteo.fogDensity;
        u.set(ciel.c1, 36); u[39] = photo; u.set(ciel.c2, 40); u[43] = 1 / Math.max(1, v.focale);
        u.set(meteo.ambient, 44); u.set(meteo.skyTop, 48); u.set(meteo.skyBottom, 52);
        u[47] = meteo.gale?.[0] || 0; u[51] = meteo.gale?.[1] || 0; u[55] = meteo.gale?.[2] || 0;
        device.queue.writeBuffer(uniform, 0, u);
        if (finModifiee > debutModifie) {
          device.queue.writeBuffer(tampon, debutModifie * 4, donnees, debutModifie, finModifiee - debutModifie);
          debutModifie = Infinity; finModifiee = 0;
        }
        p.setPipeline(m.pipeline(v.msaa || 1)); p.setBindGroup(0, groupe); p.setVertexBuffer(0, tampon); p.draw(4, mesure.arbres);
        return {appels: (autre?.appels || 0) + 1, triangles: (autre?.triangles || 0) + mesure.triangles, instances: (autre?.instances || 0) + mesure.arbres};
      }
    };
    return {mesure, fx, preparer(decor, cam, largeur, hauteur, entree, pub, ambiance, vent, halo) {
      precedent = pub; conditions = ambiance; forceVent = vent ?? 1; photo = halo ? 1 : 0;
      raccords.length = lotsTransition.length = 0; mesure.lotsTransition = mesure.arbresTransition = 0;
      if (ancien !== decor) {
        ancien = decor; lots = decor.lots.filter((l, i) => { if (!l.foret || l.nu) return false; rang.set(l, i); return true; });
        environnement = shared.environmentInfo(decor.atmosphere);
        index.reset(lots, true);
        atlas?.liberer(); atlas = atlasDecor(rendu.gpu, decor); instances = new WeakMap();
        groupe = device.createBindGroup({layout: m.layout, entries: [{binding: 0, resource: {buffer: uniform}},
          {binding: 1, resource: atlas.vueA}, {binding: 2, resource: atlas.vueB}, {binding: 3, resource: m.sampler}]});
        mesure.couches = atlas.places.size; mesure.octets = Math.round(atlas.octets); mesure.rayons = [...atlas.rayons.values()].map(r => +r.toFixed(3));
      }
      const division = scenes.get(decor), n = division.lots.length;
      // Les deux lots FERRO d'un même bosquet doivent changer de maillage ensemble.
      // Seules les copies de dessin changent de seuil. La scène et ses collisions restent partagées.
      const detail = Math.min(1, B.budgetTriangles?.facteur() || 1);
      if (division.detail !== detail) {
        for (const [i, couronne] of division.couronnes) {
          const seuil = (division.originaux[i].bascule || 240) * detail;
          division.lots[i].bascule = division.lots[couronne].bascule = seuil;
        }
        division.detail = detail;
      }
      if (masque?.length !== n) masque = new Uint8Array(n);
      masque.fill(0);
      if (entree) {
        masque.set(entree);
        for (const [parent, couronne] of division.couronnes) masque[couronne] = masque[parent];
      }
      // Diagnostic du banc A/B (outil de qualification seulement) : « maillage » rend les houppiers
      // lointains comme le témoin, « sans-couronnes » les retire, « sans-foret » retire toute la forêt.
      const mode = B.foretsOcta.mode;
      if (mode === 'maillage' || mode === 'sans-foret') {
        if (mode === 'sans-foret') {
          decor.lots.forEach((l, i) => { if (l.foret) masque[i] = 1; });
          for (const couronne of division.couronnes.values()) masque[couronne] = 1;
        }
        mesure.lots = mesure.arbres = mesure.triangles = 0; return masque;
      }
      const v = Math.tan((cam.fov || 60) * Math.PI / 360), h = v * largeur / hauteur, axes = shared.cameraAxes(cam), far = cam.far || 180;
      // Recul massif de la bascule maillage → imposteurs (mission du 6 décembre 2026) : le facteur passe de 170 à
      // 420 en Fine, posé par src/jeu.js selon le palier ; le gouverneur de triangles (src/budget-triangles.js)
      // peut le redescendre sous surcharge. Le repli 170 garde la bascule projetée des témoins gélés.
      const seuil = Math.max(135, etat.facteurRelais * hauteur / 1080 * Math.tan(Math.PI / 6) / v);
      // La largeur est proportionnelle à la distance projetée. Même au téléobjectif, le bosquet
      // se transforme arbre par arbre sur une bande suffisamment longue pour être parcourue en roulant.
      // Lots intérieurs (au-delà de 70 m de la route) : l'imposteur, cuit depuis la même couronne que le maillage
      // de lisière, porte le contour exact pour deux triangles. Il relaie l'horizon maillé plus tôt (David, 12/12 :
      // « tu peux flouter encore plus au loin, faut encore économiser »). La lisière garde son relais.
      const seuilInterieur = Math.max(135, seuil * etat.relaisInterieur);
      index.prepare(lots, cam.pos, v, hauteur); retenus.length = 0; let compte = 0;
      for (const e of index.candidates(null, axes, h, v, far)) {
        const l = e.lot, i = rang.get(l), seuilLot = l.lisiere ? seuil : seuilInterieur;
        const largeurRelais = Math.max(48, Math.min(120, seuilLot * .28));
        const debut = Math.max(seuilLot + 8 * l.varianteForet - largeurRelais / 2, shared.lotDetailDistance(division.lots[i], v, hauteur) * 1.35);
        if (masque[i] || e.distance <= debut || e.distance > Math.min(far, e.range) || !shared.visible(e.bounds, cam.pos, axes, h, v, far)) continue;
        let bloc = instances.get(l); if (!bloc) { bloc = preparerLot(l, atlas.places, atlas.rayons); instances.set(l, bloc); }
        const t = Math.min(1, (e.distance - debut) / largeurRelais), n = bloc.rangs.length;
        // Les rangs sont attachés aux arbres. Seule une fraction du bosquet occupe les deux flux.
        e.nombreOcta = t === 1 ? n : 0;
        e.nombreNatif = 0;
        let change = false;
        if (t < 1) for (let j = 0; j < n; j++) {
          const debutArbre = .78 * bloc.rangs[j];
          const poids = l.lodBlend ? Math.max(0, Math.min(10, Math.round((t-debutArbre)*10/.22))) : (t >= bloc.rangs[j] ? 10 : 0);
          if (bloc.selection[j] !== poids) { bloc.selection[j] = poids; change = true; }
          if (poids) e.nombreOcta++;
          if (poids < 10) e.nombreNatif++;
        }
        if (t === 1 && !bloc.complet) { bloc.selection.fill(10); change = true; }
        bloc.complet = t === 1;
        if (change) bloc.revision = (bloc.revision || 0) + 1;
        if (!e.nombreOcta) continue;
        // Quand le diamètre du tronc lointain est inférieur à un pixel, le
        // houppier atlas porte toute la silhouette. Les lots sont décalés entre eux.
        if (l.lodBlend && !e.nombreNatif && detail < .85) {
          const troncProjete = .45 * hauteur / (2 * v * Math.max(1,e.distance));
          const rangTronc = bloc.rangs[0] || 0;
          if (troncProjete < (.85-detail) * 4 * (.85 + .3*rangTronc)) masque[i] = 1;
        }
        masque[division.couronnes.get(i)] = 1; e.bloc = bloc; retenus.push(e); compte += e.nombreOcta * flottantsInstance;
        if (e.nombreNatif && mode !== 'sans-couronnes') {
          // N'ouvrir le flux maillage que pour un lot réellement partagé entre les deux représentations.
          preparerMaillage(bloc, l, environnement); raccords.push(e);
        }
      }
      if (compte > taille) {
        generation++; debutModifie = Infinity; finModifiee = 0;
        taille = 2 ** Math.ceil(Math.log2(compte)); donnees = new Float32Array(taille); tampon?.destroy();
        tampon = device.createBuffer({size: donnees.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST});
      }
      // Sous MSAA les houppiers écrivent la profondeur : du plus proche au plus loin, le test de profondeur
      // écarte les fragments cachés. En mono-échantillon, le mélange alpha veut l'ordre inverse.
      const msaa = (rendu.gpu.samples || 1) > 1;
      retenus.sort((a, b) => msaa ? a.distance - b.distance : b.distance - a.distance);
      image++;
      let offset = 0;
      for (const e of retenus) {
        const bloc = e.bloc;
        const fin = offset + e.nombreOcta * flottantsInstance;
        // Les rangs sont permanents : à nombre égal, les mêmes arbres occupent les
        // mêmes places. Le vent, le soleil et la caméra passent par les uniformes.
        const present = bloc.image === image - 1 && bloc.generation === generation &&
          bloc.offset === offset && bloc.nombre === e.nombreOcta && bloc.revisionEnvoyee === bloc.revision;
        bloc.image = image;
        if (present) { offset = fin; continue; }
        bloc.revisionEnvoyee = bloc.revision; bloc.generation = generation; bloc.offset = offset; bloc.nombre = e.nombreOcta;
        debutModifie = Math.min(debutModifie, offset); finModifiee = Math.max(finModifiee, fin);
        if (e.nombreNatif === 0) { donnees.set(bloc.instances, offset); offset += bloc.instances.length; }
        else for (let i = 0; i < bloc.rangs.length; i++) if (bloc.selection[i]) {
          const position = offset;
          for (let k = 0; k < flottantsInstance; k++) donnees[offset++] = bloc.instances[i * flottantsInstance + k];
          donnees[position + 7] += (10 - bloc.selection[i]) / 32;
        }
      }
      // Seuls les arbres en cours de fondu partagent la couverture de leur silhouette.
      // Au-delà du raccord, une seule représentation subsiste.
      // Les lots d'origine continuent de projeter l'ombre entière de chaque arbre, indépendamment de ce relais.
      const nombre = raccords.reduce((n, e) => n + e.nombreNatif * 16, 0);
      if (nombre) {
        if (nombre > donneesRaccord.length) donneesRaccord = new Float32Array(2 ** Math.ceil(Math.log2(nombre)));
        let at = 0, g = 0;
        for (const e of raccords) {
          const bloc = e.bloc, p = bloc.maillage;
          for (const origine of p.groups) {
            const debut = at;
            for (let i = origine.offset / 64; i < origine.offset / 64 + origine.count; i++) if (bloc.selection[bloc.ordreMaillage[i]] < 10) {
              for (let k = 0; k < 16; k++) donneesRaccord[at++] = p.values[i * 16 + k];
              const poids = bloc.selection[bloc.ordreMaillage[i]];
              if (poids) donneesRaccord[at-1] = (p.values[i*16+15] === 0 ? -1 : 1) * (4 + (10-poids)/10);
            }
            if (at === debut) continue;
            const groupe = groupesRaccord[g] ||= {name: '', offset: 0, count: 0};
            groupe.name = origine.name; groupe.offset = debut * 4; groupe.count = (at - debut) / 16;
            paquetRaccord.groups[g++] = groupe;
          }
        }
        paquetRaccord.groups.length = g;
        if (paquetRaccord.values.buffer !== donneesRaccord.buffer || paquetRaccord.values.length !== nombre) paquetRaccord.values = donneesRaccord.subarray(0, nombre);
        paquetRaccord.version++; lotsTransition.push(paquetRaccord);
        mesure.lotsTransition = raccords.length; mesure.arbresTransition = nombre / 16;
      }
      mesure.lots = retenus.length; mesure.arbres = mode === 'sans-couronnes' ? 0 : compte / flottantsInstance; mesure.triangles = 2 * mesure.arbres;
      return masque;
    }, liberer() { tampon?.destroy(); uniform.destroy(); atlas?.liberer(); atlas = null; ancien = null; }};
  }
  B.foretsOcta = {creer, lotsPrincipaux, mode: 'octa', etat};
})(globalThis.BITUME = globalThis.BITUME || {});
