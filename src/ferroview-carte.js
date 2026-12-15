/* BITUME — maquettes du carrousel. Les coordonnées sont celles de la course.
   Seuls le relief de présentation et la largeur du ruban changent d'échelle.
   Un maillage indexé par circuit, statique. La rotation ne change que la vue. */
(function (B) {
  'use strict';
  const tour = 2 * Math.PI, borne = x => Math.max(0, Math.min(1, x));
  const lisse = x => (x = borne(x), x * x * (3 - 2 * x));
  const N = 128, PAS = 1.28 / N, C = N / 2, R = 128;
  const palettes = {
    foret: [[91,77,43],[46,53,22],[87,68,16]],
    baikal: [[144,154,161],[28,50,45],[104,123,128]],
    montagne: [[125,118,92],[42,62,38],[108,103,54]],
    fjord: [[93,100,78],[38,58,43],[127,98,36]],
    cote: [[157,124,80],[74,87,41],[124,127,50]],
    ovale: [[185,146,91],[59,95,52],[113,122,49]],
    asie: [[101,113,62],[40,76,45],[100,119,42]],
    sierra: [[158,90,58],[85,78,43],[144,110,37]]
  };
  function construire(circuit) {
    const c = B.menuArcade.parcoursChronometre(circuit), source = B.menuArcade.preparerTrace(circuit);
    const [cx, cy, cz] = source.centre, D = source.diametre;
    const palette = palettes[c.theme] || palettes.foret, glace = c.theme === 'baikal';
    const altitude = Math.min(5, .054 / Math.max(.001, source.relief));
    const x = new Float32Array(c.n), y = new Float32Array(c.n), z = new Float32Array(c.n);
    let graine = c.n | 1;
    const hasard = () => (graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Champ de distance et de hauteur échantillonné autour de la ligne réelle.
    // Les virages serrés et les extrémités ouvertes ne sont jamais lissés.
    const dist = new Float32Array(N*N).fill(.15*.15), haut = new Float32Array(N*N);
    const pas = Math.max(1, Math.floor(c.n / 750));
    for (let i=0; i<c.n; i++) {
      x[i]=(c.x[i]-cx)/D; z[i]=(c.z[i]-cz)/D; y[i]=((c.y?.[i] || 0)-cy)/D*altitude;
    }
    const bruit = (a,b) => Math.sin(a*33+b*9)*Math.cos(b*28-a*5)*.49+Math.sin(b*54+a*43)*.23+Math.cos(b*77-a*90)*.14+Math.sin(a*178+b*98)*.07;
    // Garder les coordonnées horizontales au mètre près. Filtrer seulement
    // les sauts très courts : leur hauteur exagérée retournait le ruban à l'écran.
    const rayonFiltre=Math.min(48,Math.max(2,Math.round(c.n*.013*D/(source.longueur||D))));
    const avant=y.slice();
    for(let i=0;i<c.n;i++){
      let total=0,somme=0;
      for(let j=-rayonFiltre;j<=rayonFiltre;j++){
        const w=rayonFiltre+1-Math.abs(j);
        const k=c.ouvert ? Math.min(c.n-1,Math.max(0,i+j)) : (i+j+c.n)%c.n;
        total+=w; somme+=w*avant[k];
      }
      y[i]=somme/total;
    }
    for (let i=0; i<c.n; i++) {
      if (i%pas && i!==c.n-1) continue;
      const a=Math.round(x[i]/PAS)+C, b=Math.round(z[i]/PAS)+C;
      for(let j=b-15;j<=b+15;j++) {
        const dz=(j-C)*PAS-z[i];
        for(let k=a-15;k<=a+15;k++) {
          const dx=(k-C)*PAS-x[i], d=dx*dx+dz*dz, n=j*N+k;
          if(d<dist[n]) { dist[n]=d; haut[n]=y[i]; }
        }
      }
    }
    const pente = c.theme==='montagne' ? .071 : c.theme==='ovale' ? .013 : .049;
    for(let i=0;i<dist.length;i++){
      const d=dist[i]=Math.sqrt(dist[i]), a=(i%N-C)*PAS,b=((i/N|0)-C)*PAS;
      haut[i]=haut[i]*(1-lisse((d-.08)/.07)) + pente*lisse((d-.018)/.058)*(.6+bruit(a,b)*.56);
    }
    function lire(t,a,b) {
      const u=a/PAS+C,v=b/PAS+C,i=u|0,j=v|0,k=j*N+i;
      return (t[k]*(i+1-u)+t[k+1]*(u-i))*(j+1-v)+(t[k+N]*(i+1-u)+t[k+N+1]*(u-i))*(v-j);
    }
    // Enveloppe convexe arrondie du parcours, y compris le premier et le
    // dernier point d'une spéciale. Débord de sécurité pour les vibreurs.
    const rayon = new Float32Array(R), cos=new Float32Array(R), sin=new Float32Array(R);
    for(let j=0;j<R;j++){
      const a=cos[j]=Math.cos(tour*j/R), b=sin[j]=Math.sin(tour*j/R);
      let r=-1;
      for(let i=0;i<c.n;i++) r=Math.max(r,x[i]*a+z[i]*b);
      rayon[j]=r+.079;
    }
    const contour=[];
    for(let i=0;i<R;i++){
      let r=.60;
      for(let j=0;j<R;j++){
        const s=cos[i]*cos[j]+sin[i]*sin[j];
        if(s>0) r=Math.min(r,rayon[j]/s);
      }
      contour.push([r*cos[i],r*sin[i]]);
    }
    for(let p=0;p<4;p++){
      const avant=contour.slice();
      for(let i=0;i<R;i++) contour[i]=avant[i].map((v,k)=>(avant[(i+R-1)%R][k]+2*v+avant[(i+1)%R][k])/4);
    }
    const sommets=[], indices=[];
    function point(a,h,b,r,g,v,genre=0,u=0,w=0){
      const i=sommets.length/9;
      sommets.push(a,h,b,r/255,g/255,v/255,genre,u,w); return i;
    }
    const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
    let anneau;
    function cercler(f) {
      const suivant=contour.map(([a,b],i)=>f(a,b,i));
      if(anneau) for(let i=0;i<R;i++){ const j=(i+1)%R; quad(anneau[i],anneau[j],suivant[j],suivant[i]); }
      anneau=suivant;
    }
    const sol=-.022;
    // Ombre de contact, tranche métallique et filet cuivré.
    for(const [e,op] of [[1.14,0],[1.06,.22],[1.014,.68],[.82,.83],[0,.84]]) cercler((a,b)=>point(a*e,sol-.012,b*e,10,5,3,5,op));
    anneau=null;
    for(const [e,h,t] of [[.991,sol-.004,12],[1,sol,32],[1.004,-.006,55],[1.004,-.003,82],[1.003,-.002,254],[1,0,136]]){
      cercler((a,b,i)=>{
        const f=.84+.26*cos[i]+.47*Math.pow(Math.max(0,sin[i]),16);
        return point(a*e,h,b*e,t*f,t*f*.72,t*f*.44,8,(h-sol+.004)/(.004-sol));
      });
    }
    // Ne pas planter un arbre sur les bords intérieurs des épingles.
    const demi=Math.max(.012,Math.min(.021,.067*D/Math.max(D,source.longueur)));
    const arbres=[], ombre=new Float32Array(N*N);
    const nb=c.theme==='ovale'?170:c.theme==='sierra'?270:620;
    for(let k=0;k<4600 && arbres.length<nb;k++){
      const u0=hasard()*R,j=u0|0,t=u0-j,e=Math.sqrt(hasard())*.966;
      const a=(contour[j][0]*(1-t)+contour[(j+1)%R][0]*t)*e;
      const b=(contour[j][1]*(1-t)+contour[(j+1)%R][1]*t)*e;
      const d=lire(dist,a,b), h=.016+hasard()*.030;
      if(d<demi+.007+h*.82 || bruit(a+.26,b)<-.35 || hasard()>.72 && d>.095) continue;
      const y0=lire(haut,a,b)*lisse((1-e)/.16);
      // Réserver une bande d'herbe devant le ruban. À la périphérie du
      // plateau les bosquets cèdent la place à des buissons plus bas.
      const taille = (.79+.21*lisse((d-demi-.012)/.072))*(1-.51*lisse((e-.76)/.19));
      arbres.push({a,b,h:h*taille,y0});
      const u=Math.round(a/PAS+C), v=Math.round(b/PAS+C);
      // L'ombre au pied est courte. L'ombre portée s'allonge avec l'arbre.
      // On les calcule une fois, dans le maillage commun aux trois vignettes.
      const portee=h*taille/PAS;
      for(let l=-3;l<=4;l++) for(let m=-10;m<=3;m++){
        const t=(v+l)*N+u+m;
        const q=((m+portee)*.77/(portee+.38))**2+(l+m*.42)**2*.46;
        const appui=Math.max(0,1-(m*m+l*l)*.42);
        if(q<1 || appui) ombre[t]=Math.min(.76,ombre[t]+.48*appui+Math.max(0,1-q)*.55*taille);
      }
    }
    const [r,g,b0]=palette[0];
    for(let j=64;j>=0;j--){
      const e=j/64;
      cercler((A,B)=>{
        const a=A*e,b=B*e, h=lire(haut,a,b)*lisse((1-e)/.16);
        const dx=(lire(haut,a+PAS,b)-lire(haut,a-PAS,b))/(2*PAS);
        const dz=(lire(haut,a,b+PAS)-lire(haut,a,b-PAS))/(2*PAS);
        const pente=Math.min(1,Math.hypot(dx,dz)), roche=lisse((pente-.45)*2.1);
        const f=(.89+.18*bruit(a,b)-.39*Math.max(-1,Math.min(1,dx-dz*.55))+.12*hasard())*(1-lire(ombre,a,b));
        return point(a,h,b,(r+(129-r)*roche)*f,(g+(111-g)*roche)*f,(b0+(94-b0)*roche)*f,1,roche,lire(ombre,a,b));
      });
    }
    // Couronnes en bouquets de petits volumes orientés vers l'œil, éclairés
    // dans le repère du terrain. Leurs ombres sont déjà inscrites dans le sol.
    function touffe(a,h,b,rx,ry,c,f,genre){
      const n=sommets.length/9;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) point(a,h,b,c[0]*f,c[1]*f,c[2]*f,genre,u*rx,v*ry);
      quad(n,n+1,n+2,n+3);
    }
    for(const {a,b,y0,h} of arbres){
      const pin=glace || hasard()<.23, ton=palette[hasard()<(glace?.16:.23)?2:1], f=.64+hasard()*.54, angle=hasard()*tour;
      touffe(a,y0+h*.21,b,h*.027,h*.32,[58,36,19],1,6);
      for(let k=0;k<6;k++){
        const t=angle+k*2.4, e=pin?.049:.24, u=h*e*Math.cos(t),v=h*e*Math.sin(t);
        const largeur=h*(pin?.36-k*.049:.240+hasard()*.087);
        touffe(a+u,y0+h*(.38+k*.102+hasard()*.10),b+v,largeur,h*(pin?.195:.241),ton,f*(.53+k*.125),2);
      }
    }
    // Une paire par échantillon de course. Aucune corde en travers d'une
    // épingle. La voie haute du huit garde la priorité au croisement.

    const dernier=c.n-1;
    // La banquette et le tablier du pont sont continus sous le ruban.
    // Les deux lèvres plongent dans le terrain, même quand son maillage
    // est trop grossier pour restituer un dévers ou la sortie d'un saut.
    const levres = [[],[]];
    // Mesurer le virage sur quelques largeurs de chaussée. Le signe indique
    // le côté intérieur et reste stable quand le joueur fait tourner le plateau.
    const recul=Math.max(2,Math.round(c.n*.026*D/(source.longueur||D)));
    const indice=k=>c.ouvert ? Math.min(dernier,Math.max(0,k)) : (k+c.n)%c.n;
    let longueur=0, voiture=0, score=-Infinity;
    for(let i=0;i<=(c.ouvert?dernier:c.n);i++){
      const j=i%c.n, p=j?j-1:c.ouvert?0:dernier, q=j<dernier?j+1:c.ouvert?j:0;
      const dx=x[q]-x[p],dz=z[q]-z[p], L=Math.hypot(dx,dz)||1;
      const amont=indice(j-recul),aval=indice(j+recul);
      const ax=x[j]-x[amont],az=z[j]-z[amont],bx=x[aval]-x[j],bz=z[aval]-z[j];
      const virage=(ax*bz-az*bx)/(Math.hypot(ax,az)*Math.hypot(bx,bz)||1);
      const incidence=.5+.5*borne(.5+(y[aval]-y[amont])*(dx-.42*dz)/L*28);
      if(i) longueur+=Math.hypot(x[j]-x[p],z[j]-z[p]);
      const n=sommets.length/9;
      for(const s of [-1,1]){
        const a=x[j]-dz/L*demi*s, b=z[j]+dx/L*demi*s;
        const f=1-.63*lire(ombre,a,b);
        // Réutiliser les canaux du ruban pour l'ombre, le vibreur et la pente.
        point(a,y[j]+.001,b,255*f,255*lisse((s*virage-.04)/.28),255*incidence,3,s,longueur);
        levres[s<0?0:1].push([a,b,y[j],-dz/L*s,dx/L*s,longueur,f]);
      }
      if(i) quad(n-2,n-1,n+1,n);
      const note=z[j]*.76-x[j]*.65-Math.abs((dz*.76-dx*.65)/L)*.24;
      if(note>score && j<dernier){score=note;voiture=j;}
    }
    for (const rive of levres) {
      // Un profil tous les dix mètres suffit au talus, les deux derniers
      // sommets coïncident avec ceux de la chaussée sur les pistes ouvertes.
      const saut=Math.max(1,Math.round(c.n*10/(source.longueur||c.n)));
      let precedent;
      for(let j=0; j<rive.length; j++){
        if(j%saut && j<rive.length-1) continue;
        const [a,b,y0,dx,dz,t,f]=rive[j], l=demi*.22;
        const n=point(a,y0+.001,b,107*f,91*f,70*f,7,0,t);
        point(a+l*dx,y0-.0018,b+l*dz,94*f,76*f,46*f,7,1,t);
        point(a+l*dx,y0-.005,b+l*dz,50*f,39*f,26*f,7,2,t);
        if(precedent!==undefined){
          quad(precedent,precedent+1,n+1,n);
          quad(precedent+1,precedent+2,n+2,n+1);
        }
        precedent=n;
      }
    }
    // Monoplace rouge et blanche. Toutes ses pièces suivent la tangente locale.
    const i=voiture, cap=Math.atan2(z[i+1]-z[i],x[i+1]-x[i]), ca=Math.cos(cap),sa=Math.sin(cap);
    // Une seule géométrie indexée avec le plateau. L’empattement épouse la
    // pente du ruban et la largeur hors tout reste dans celle de la piste.
    const echelle=Math.min(.001,demi/13);
    const penteRoute=(y[i+1]-y[i])/(Math.hypot(z[i+1]-z[i],x[i+1]-x[i])||1);
    function auto(a,h,b,c,f=1){
      return point(x[i]+echelle*(ca*a-sa*b),y[i]+.001+echelle*(h+a*penteRoute),
        z[i]+echelle*(sa*a+ca*b),c[0]*f,c[1]*f,c[2]*f,4);
    }
    const rouge=[222,44,21],noir=[31,22,18],blanc=[249,224,193];
    // Sections trapézoïdales (abscisse, demi-largeur, hauteur).
    function carene(base,c,sections){
      let precedent;
      for(const [a,w,h] of sections){
        const n=auto(a,base,-w,c,.29);
        auto(a,h,-w*.76,c,.74);auto(a,h,0,c,1.14);
        auto(a,h,w*.76,c,.88);auto(a,base,w,c,.42);
        if(precedent!==undefined){
          for(let k=0;k<4;k++) quad(precedent+k,precedent+k+1,n+k+1,n+k);
        }
        precedent=n;
      }
      for(const n of [precedent,precedent-5*(sections.length-1)]){
        quad(n,n+1,n+3,n+4);indices.push(n+1,n+2,n+3);
      }
    }
    carene(.2,noir,[[-20,8,.35],[15,9,.35]]);
    carene(1.6,rouge,[[-20,3,7],[-12,6,10],[-5,7.7,7],[5,7,6],[12,3,5]]);
    carene(1.7,blanc,[[12,3,5],[25,1.3,2.7]]);
    carene(1,blanc,[[21,11,2.6],[25,12,1.7]]);
    carene(3,noir,[[-21,1,10],[-18,1,10]]);
    carene(9,rouge,[[-24,11,12],[-19,11,10]]);
    carene(6,noir,[[-6,3.8,9],[3,3.6,8]]);
    carene(8,blanc,[[-4,1.6,10],[-2,2.6,12],[0,2,10]]);
    for(const a of [-15,15]) for(const cote of [-1,1]){
      const r=a<0?5.4:4.7;
      const centre=auto(a,r,12*cote,[119,86,59]);
      for(let j=0;j<8;j++){
        const angle=Math.PI*j/4, dx=Math.sin(angle), dy=Math.cos(angle);
        const n=auto(a+dx*r,r*(1+dy),cote*6.5,noir,.5+Math.max(0,dy));
        auto(a+dx*r,r*(1+dy),cote*11.6,noir,.68+1.6*Math.max(0,dy));
        auto(a+dx*r*.59,r*(1+.59*dy),cote*12,noir,.43);
        const m=j?n-3:centre+1+3*7;
        quad(n,m,m+1,n+1);quad(n+1,m+1,m+2,n+2);
        indices.push(centre,n+2,m+2);
      }
    }
    return { sommets:new Float32Array(sommets), indices:sommets.length/9<65536?new Uint16Array(indices):new Uint32Array(indices), contour, source,
      stats:{ points:c.n, segments:c.ouvert?dernier:c.n, ouvert:!!c.ouvert, arbres:arbres.length, triangles:indices.length/3, largeurChaussee:2*demi } };
  }
  // Projection orthographique. Limites calculées sur le contour réel, pas
  // sur la boîte englobante du monde. Le même cadrage sert aux neuf pistes.
  function cadrer(contour,angle,w,h) {
    const ca=Math.cos(angle), sa=Math.sin(angle);
    let gauche=Infinity,droite=-Infinity,haut=Infinity,bas=-Infinity;
    for(const [x,z] of contour){
      const u=x*ca+z*sa,v=z*ca-x*sa;
      gauche=Math.min(gauche,u);droite=Math.max(droite,u);haut=Math.min(haut,v);bas=Math.max(bas,v);
    }
    const amplitude=droite-gauche, profondeur=bas-haut;
    const pente=Math.max(.248,Math.min(.61,(h/w*amplitude-.094)/profondeur));
    const largeur=amplitude+.014,hauteur=profondeur*pente+.110;
    const s=Math.min(w/largeur,h/hauteur);
    return { ca,sa,pente,s,dx:-(gauche+droite)*.5,dy:(haut+bas)*pente*.5-.027,
      largeurPixels:s*largeur,hauteurPixels:s*hauteur };
  }

  const shader=`
struct Sortie {
  @builtin(position) pos: vec4f,
  @location(0) teinte: vec3f,
  @location(1) uv: vec2f,
  @location(2) monde: vec2f,
  @location(3) @interpolate(flat) genre: u32,
  @location(4) @interpolate(flat) soleil: vec2f,
}
@vertex fn vs(@location(0) p: vec3f,@location(1) rgb: vec3f,@location(2) mat: vec3f,
              @location(3) vue: vec4f,@location(4) cadre: vec4f) -> Sortie {
  var o:Sortie;
  let genre=u32(mat.x);
  let u=dot(p.xz,vue.xy);
  let v=dot(p.xz,vec2f(-vue.y,vue.x));
  var xy=vec2f(u,p.y*.91-v*vue.z);
  var profondeur=.60-v*.30-p.y*.16;
  o.uv=mat.yz;
  // Les bouquets regardent la caméra. Le soleil, lui, reste fixe sur l'île.
  o.soleil=vec2f(dot(vue.xy,vec2f(.92,-.39)),dot(vue.xy,vec2f(.39,.92)));
  if (genre==2u || genre==6u) {
    xy+=mat.yz;
    o.uv=sign(mat.yz);
  }
  // Passe de lecture de la chaussée : même en vue rasante la végétation
  // ne peut pas faire disparaître une épingle derrière un premier plan.
  if(genre==7u){profondeur-=.004;}
  if(genre==3u){profondeur=.28-p.y;}
  if(genre==4u){profondeur=.13-v*.085-p.y*.08;}
  if(genre==5u){profondeur=.96;}
  o.pos=vec4f(cadre.xy+xy*cadre.zw,profondeur,1.);
  o.teinte=rgb*vue.w; o.genre=genre; o.monde=p.xz;
  if(genre==8u){
    let face=dot(normalize(p.xz),vue.xy);
    o.uv.y=face;
  }
  if(genre==3u){o.teinte=vec3f(rgb.r*vue.w,rgb.g,rgb.b);}
  return o;
}
fn bruit(p:vec2f)->f32{
  var q=fract(vec3f(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
fn voile(p:vec2f)->f32{
  let a=floor(p);
  let q=fract(p);
  let t=q*q*(3.-2.*q);
  return mix(mix(bruit(a),bruit(a+vec2f(1.,0.)),t.x),
             mix(bruit(a+vec2f(0.,1.)),bruit(a+1.),t.x),t.y);
}
@fragment fn fs(i: Sortie) -> @location(0) vec4f{
  var rgb=i.teinte;
  let pixel=clamp(fwidth(i.uv.x)*.55,.006,.15);
  if(i.genre==5u){return vec4f(rgb*i.uv.x,i.uv.x);}
  if(i.genre==2u){
    let q=i.uv;
    let centre=fract(i.monde*193.);
    let feuille=bruit(floor((q+centre)*17.));
    let masse=bruit(floor((q+centre)*5.));
    let bosquet=bruit(floor((q+centre)*3.));
    let r=dot(q,q);
    if(r>.35+feuille*.43+masse*.24+bosquet*.18){discard;}
    // Deux lobes sur la couronne, un flanc frais et un fin liseré doré côté soleil.
    let dos=sqrt(max(0.,1.-r));
    let normale=normalize(vec3f(q+.24*(vec2f(masse,bosquet)-.5),dos+.05));
    let incidence=dot(normale,vec3f(.68*i.soleil.x,.83,-.27*i.soleil.y));
    let direct=smoothstep(-.11,.75,incidence+.37*(feuille-.5));
    let bord=smoothstep(.50,.98,r)*smoothstep(.17,.79,incidence);
    let volume=(.62+.42*feuille+.34*masse)*(.73+.38*dos);
    rgb*=volume*(.57+.56*direct);
    rgb+=vec3f(.044,.045,.011)*dos;
    rgb+=vec3f(.40,.242,.085)*direct*(.46+.47*feuille+.22*bosquet);
    rgb+=vec3f(.63,.406,.16)*bord*(.49+.51*feuille);
  }
  if(i.genre==8u){
    let h=i.uv.x;
    let spec=pow(max(0.,1.-abs(i.uv.y-.44*i.soleil.x)),9.);
    let strie=bruit(vec2f(floor(h*180.),floor(i.monde.x*9.)));
    rgb*=(.83+.18*strie)*(.7+.30*smoothstep(.1,.8,h));
    rgb+=vec3f(.35,.22,.12)*spec*(.45+.55*strie)*smoothstep(.09,.85,h);
  }
  if(i.genre==1u){
    let grain=bruit(floor(i.monde*910.))-.5;
    let herbe=bruit(floor(i.monde*324.))-.5;
    let strate=bruit(floor(i.monde*vec2f(107.,218.)+herbe*.55));
    let roche=i.uv.x;
    rgb*=(1.+grain*.34+herbe*.28+roche*(strate-.5)*.51)*(1.-.19*i.uv.y);
    rgb+=vec3f(.081,.064,.043)*roche*smoothstep(.74,.97,strate);
  }
  if(i.genre==7u){
    let u=i.uv.x;
    let gazon=bruit(floor(i.monde*510.));
    rgb*=.86+gazon*.35;
    if(u<.23){rgb=vec3f(.15,.102,.069);}
    if(u>.39 && u<.53){rgb=vec3f(.73,.57,.40);}
    if(u>.58 && u<.80){rgb=vec3f(.24,.17,.12);}
    if(u>.38 && u<1. && fract(i.uv.y*137.)<.095){rgb=vec3f(.12,.08,.05);}
  }
  if(i.genre==3u){
    let t=abs(i.uv.x);
    let s=i.uv.y;
    // Les trouées sont fixes dans la maquette. La lumière frappe les deux
    // bandes polies du bitume et les arêtes exposées des vibreurs.
    let p=vec2f(dot(i.monde,vec2f(1.,-.42)),dot(i.monde,vec2f(.42,1.)));
    let grain=bruit(floor(i.monde*1170.))-.5;
    let couvert=voile(p*vec2f(24.,65.))*.72+voile(p*vec2f(85.,190.))*.28;
    let trouee=smoothstep(.32,.68,couvert+.06*grain);
    let soleil=i.teinte.b*(.32+.68*trouee)*(.47+.79*smoothstep(-.39,.33,p.x));
    let poli=1.-smoothstep(.035,.22,abs(t-.38));
    rgb=vec3f(.225,.196,.198)+grain*.066-poli*.029;
    rgb+=soleil*(vec3f(.36,.242,.14)+poli*vec3f(.069,.052,.044));
    rgb+=vec3f(.12,.078,.043)*smoothstep(.59,.8,t);
    let vibreur=select(vec3f(.75,.172,.074),vec3f(.97,.83,.68),fract(s*54.)>.5);
    let bord=mix(vec3f(.39,.30,.24),vibreur,.15+.85*i.teinte.g)*(.79+.31*soleil);
    rgb=mix(rgb,bord,smoothstep(.78-pixel,.78+pixel,t));
    let filet=1.-smoothstep(.014,.028+pixel,abs(t-.745));
    rgb=mix(rgb,vec3f(.87,.73,.57),filet*(.55+.33*soleil));
    rgb=mix(rgb,vec3f(.17,.117,.086),smoothstep(.927,.988,t));
    rgb*=i.teinte.r;
    if(s<.0045 && t<.7){rgb=mix(vec3f(.12),vec3f(.95,.87,.74),step(.5,fract((i.uv.x+1.)*3.+floor(s*480.)*.5)));}
  }
  return vec4f(rgb,1.);
}`;

  function creer(gpu,source,doc) {
    if(!gpu?.device || !source?.parentElement || !doc?.createElement) return null;
    const {device,canvasFormat:format}=gpu;
    const toile=doc.createElement('canvas'), ctx=toile.getContext('webgpu');
    if(!ctx || !format) return null;
    toile.id='fv-maquettes'; toile.setAttribute('aria-hidden','true');
    ctx.configure({device,format,alphaMode:'premultiplied'});
    const module=device.createShaderModule({label:'Maquettes de circuits',code:shader});
    const pipeline=device.createRenderPipeline({label:'Carrousel des circuits', layout:'auto',
      vertex:{module,entryPoint:'vs',buffers:[
        {arrayStride:36,attributes:[0,1,2].map(j=>({shaderLocation:j,offset:j*12,format:'float32x3'}))},
        {stepMode:'instance',arrayStride:32,attributes:[3,4].map(j=>({shaderLocation:j,offset:(j-3)*16,format:'float32x4'}))}]},
      fragment:{module,entryPoint:'fs',targets:[{format}]},primitive:{topology:'triangle-list'},
      multisample:{count:4},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}});
    const cache=new Map(),poses=new Float32Array(24);
    const vues=device.createBuffer({size:poses.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
    source.parentElement.insertBefore(toile,source.nextSibling);
    let couleur,profondeur, precedent,images=0,uploads=0,derniere=null,complet=false;
    function tampon(valeurs,usage) {
      const t=device.createBuffer({size:Math.ceil(valeurs.byteLength/4)*4,usage,mappedAtCreation:true});
      new valeurs.constructor(t.getMappedRange()).set(valeurs); t.unmap(); return t;
    }
    function charger(circuit) {
      let m=cache.get(circuit);
      if(!m){
        const {sommets,indices,contour,source,stats}=circuit.carte || construire(circuit);
        m={s:tampon(sommets,GPUBufferUsage.VERTEX),i:tampon(indices,GPUBufferUsage.INDEX),n:indices.length,format:indices.BYTES_PER_ELEMENT===2?'uint16':'uint32',contour,source,stats};
        uploads++;
      }
      cache.delete(circuit); cache.set(circuit,m);
      return m;
    }
    function purger(max) {
      while(cache.size>max){
        const [c,m]=cache.entries().next().value;
        m.s.destroy();m.i.destroy();cache.delete(c);
      }
    }
    function dessiner(etat,p,v,angle,circuit) {
      const ratio=globalThis.devicePixelRatio || 1, W=v.width, H=p.height*1.04;
      const l=Math.round(W*ratio),h=Math.round(H*ratio);
      const cle=[p.x,p.y,p.width,p.height,v.x,v.y,l,h,angle,etat.circuitIndex].join('|');
      if(complet && derniere===etat.circuit && precedent===cle) return null;
      if (toile.hidden) toile.hidden=false;
      const haut=(p.y-v.y)+'px', hauteur=H+'px';
      if (toile.style.top!==haut) toile.style.top=haut;
      if (toile.style.height!==hauteur) toile.style.height=hauteur;
      if(!couleur || toile.width!==l || toile.height!==h){
        couleur?.destroy();profondeur?.destroy();
        toile.width=l;toile.height=h;
        const creerCible=format=>device.createTexture({size:[l,h],format,sampleCount:4,usage:GPUTextureUsage.RENDER_ATTACHMENT});
        couleur=creerCible(format);profondeur=creerCible('depth24plus');
      }
      const m=charger(etat.circuit), liste=[m], total=etat.catalogue?.length;
      const cadre=cadrer(m.contour,angle,p.width*.98,p.height*.927);
      function poser(j,f,x,y,lumiere){
        poses.set([f.ca,f.sa,f.pente,lumiere,2*(x+f.dx*f.s)/W-1,1-2*(y-f.dy*f.s)/H,2*f.s/W,2*f.s/H],j*8);
      }
      poser(0,cadre,p.x-v.x+p.width*.496,p.height*.526,1);
      if(total>1 && circuit) for(const cote of [-1,1]){
        const index=(Number(etat.circuitIndex)+total+cote)%total;
        const piste=circuit(index,true);
        if(!piste) continue;
        const voisin=charger(piste), f=cadrer(voisin.contour,cote*.76,p.width*.56,p.height*.433);
        poser(liste.length,f,W*(.5+cote*.553),p.height*.45,.77);liste.push(voisin);
      }
      complet=liste.length===3 || !circuit || !(total>1);
      purger(4);
      device.queue.writeBuffer(vues,0,poses);
      const cmd=device.createCommandEncoder();
      const passe=cmd.beginRenderPass({colorAttachments:[{view:couleur.createView(),resolveTarget:ctx.getCurrentTexture().createView(),
        clearValue:[0,0,0,0],loadOp:'clear',storeOp:'discard'}],
        depthStencilAttachment:{view:profondeur.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
      passe.setPipeline(pipeline);passe.setVertexBuffer(1,vues);
      for(let j=0;j<liste.length;j++){
        const a=liste[j];
        passe.setVertexBuffer(0,a.s);passe.setIndexBuffer(a.i,a.format);passe.drawIndexed(a.n,1,0,0,j);
      }
      passe.end();device.queue.submit([cmd.finish()]);
      precedent=cle;derniere=etat.circuit;images++;
      return {source:m.source,presentation:m.stats,cadragePresentation:cadre,cache:cache.size,images,uploads};
    }
    function masquer() {
      toile.hidden=true;precedent=derniere=null;
      couleur?.destroy();profondeur?.destroy();couleur=profondeur=null;
    }
    function detruire(){masquer();purger(0);vues.destroy();ctx.unconfigure();toile.remove();}
    return {dessiner,masquer,detruire};
  }
  // Un seul Worker local pour le catalogue. Le circuit de course reste privé
  // au jeu : seuls la fiche chronométrée et les tampons graphiques reviennent.
  function preparer(doc, fabrique, catalogue, ordre, recevoir, termine) {
    if (!globalThis.Worker || !globalThis.URL?.createObjectURL) return;
    const noms = new Set(['circuit.js','couverts.js','circuit-raccords-data.js','circuit-raccords.js',
      'destinations.js','marseille.js','route-des-cimes.js','menu-arcade.js','ferroview-carte.js']);
    const morceaux = ['globalThis.BITUME = {};\n'];
    for (const script of doc.scripts) {
      const texte = script.textContent || '', nom = texte.match(/^\s*\/\/ ---- ([^\n]+) ----\s*\n/)?.[1];
      if (noms.delete(nom)) morceaux.push(texte,'\n');
    }
    if (noms.size) return;
    morceaux.push(`const B = globalThis.BITUME, circuits = [];
      self.onmessage = ({ data: { CATALOGUE, ordre } }) => {
        const creer = (${fabrique.toString()});
        for (const i of ordre) {
          const c = creer(i), carte = B.ferroviewCarte.construire(c);
          const {x,y,z,cap,courbure,n,theme,ouvert,depart,arrivee,pas,longueur,ligneDroite} = c;
          self.postMessage({i, piste:{x,y,z,cap,courbure,n,theme,ouvert,depart,arrivee,pas,longueur,ligneDroite},carte},
            [carte.sommets.buffer,carte.indices.buffer]);
          circuits[i] = null;
        }
        self.postMessage(null);
      };`);
    let url, worker;
    const fermer = () => {
      worker?.terminate(); worker = null;
      if (url) URL.revokeObjectURL(url);
      url = null; termine();
    };
    try {
      url = URL.createObjectURL(new Blob(morceaux,{type:'text/javascript'}));
      worker = new Worker(url,{name:'bitume-cartes'});
      worker.onmessage = e => { if (!e.data) fermer(); else recevoir(e.data); };
      worker.onerror = e => { console.warn('Préparation des tracés interrompue', e.message); fermer(); };
      worker.postMessage({CATALOGUE:catalogue,ordre});
      return fermer;
    } catch (e) { fermer(); console.warn('Cartes préparées à la demande',e); }
  }
  B.ferroviewCarte={construire,cadrer,creer,preparer};
})(globalThis.BITUME=globalThis.BITUME||{});
