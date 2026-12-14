(function(B){'use strict';
  B.poste=B.poste||{};
  // Directions monde : normale sortante, vue vers l'oeil, soleil vers l'astre.
  // Le moteur fournit la visibilité solaire au point (0 = ombre, 1 = plein soleil).
  // Un tampon par point, réutilisable en toutes vues. Pas de temps ni de hasard.
  const DIAMETRE = .1;
  const borner = x => Math.max(0, Math.min(1, x));
  function lisse(a,b,x) { const t=borner((x-a)/(b-a)); return t*t*(3-2*t); }
  function vecteur(v) { return v && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]); }
  // Deux alias FERRO : métal brossé et poli, lorsque l'intégration n'a pas
  // de code spécifique à l'inox / au chrome. Ne pas traiter les autres matières.
  function rugosite(mat) {
    if (mat==='chrome' || mat===1.25) return .017;
    if (mat==='inox' || mat===1.125) return .052;
    return 0;
  }
  function creer() {
    return { position:new Float64Array(3), reflet:new Float64Array(3),
      couleur:new Float32Array(3), intensite:0, flare:0, diametre:DIAMETRE, visible:false };
  }
  // Écrit exclusivement dans sortie (pas d'état temporel ni d'allocation).
  // entree = {position,normale,vue,soleil,mat,visibilite?,ombre?,puissance?}.
  // Les vecteurs peuvent être non unitaires ; puissance et visibilité sont [0,1].
  // couleur linéaire et intensite/flare normalisées, à composer en HDR additif.
  function evaluer(s,e) {
    s.intensite=0; s.flare=0; s.visible=false; s.diametre=DIAMETRE;
    s.position[0]=s.position[1]=s.position[2]=0;
    s.reflet[0]=s.reflet[1]=s.reflet[2]=0;
    s.couleur[0]=s.couleur[1]=s.couleur[2]=0;
    if (!e || !vecteur(e.position) || !vecteur(e.normale) || !vecteur(e.vue) || !vecteur(e.soleil)) return s;
    const p=e.position,n=e.normale,v=e.vue,l=e.soleil;
    s.position[0]=p[0]; s.position[1]=p[1]; s.position[2]=p[2];
    const sigma=rugosite(e.mat);
    const vis=e.visibilite===undefined?1:Number.isFinite(e.visibilite)?borner(e.visibilite):0;
    const puissance=e.puissance===undefined?1:Number.isFinite(e.puissance)?borner(e.puissance):0;
    if (!sigma || e.ombre || !vis || !puissance) return s;
    const nn=Math.hypot(n[0],n[1],n[2]), nv=Math.hypot(v[0],v[1],v[2]), nl=Math.hypot(l[0],l[1],l[2]);
    if (!(nn>0 && nv>0 && nl>0 && Number.isFinite(nn) && Number.isFinite(nv) && Number.isFinite(nl))) return s;
    const nx=n[0]/nn,ny=n[1]/nn,nz=n[2]/nn;
    const vx=v[0]/nv,vy=v[1]/nv,vz=v[2]/nv;
    const lx=l[0]/nl,ly=l[1]/nl,lz=l[2]/nl;
    const nlumi=nx*lx+ny*ly+nz*lz, nvue=nx*vx+ny*vy+nz*vz;
    if (!(ly>0 && nlumi>0 && nvue>0)) return s;
    const rx=2*nlumi*nx-lx,ry=2*nlumi*ny-ly,rz=2*nlumi*nz-lz;
    s.reflet[0]=rx; s.reflet[1]=ry; s.reflet[2]=rz;
    const delta2=(rx-vx)**2+(ry-vy)**2+(rz-vz)**2;
    const lobe=Math.exp(-delta2/(2*sigma*sigma));
    const f0=sigma<.04?.82:.48;
    const fresnel=f0+(1-f0)*(1-borner(nvue))**5;
    const soleilBas=lisse(0,.12,ly);
    const gain=vis*puissance*soleilBas*lisse(0,.035,Math.min(nlumi,nvue));
    s.intensite=borner(gain*fresnel*lobe);
    s.flare=borner(gain*lisse(.27,.75,fresnel*lobe)*(sigma<.04?1:.65));
    const haut=lisse(.025,.72,ly);
    s.couleur[0]=1; s.couleur[1]=.48+.47*haut; s.couleur[2]=.19+.71*haut;
    s.visible=s.flare>0;
    return s;
  }
  // Profil de flare dans le plan caméra, x et y en mètres depuis le point.
  // Support compact (diamètre exact 10 cm), sans texture ni sprite alloué.
  function profil(x,y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
    const u=x/(DIAMETRE*.5),v=y/(DIAMETRE*.5),r2=u*u+v*v;
    if (r2>=1) return 0;
    const bord=1-lisse(.55,1,r2);
    const aigrette=Math.exp(-90*v*v-7*u*u)+Math.exp(-90*u*u-7*v*v);
    return bord*(.70*Math.exp(-32*r2)+.20*Math.exp(-4*r2)+.05*aigrette);
  }
  B.poste['reflet-soleil']={creer,evaluer,profil,diametre:DIAMETRE};
})(globalThis.BITUME=globalThis.BITUME||{});
