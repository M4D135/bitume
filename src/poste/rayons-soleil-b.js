(function(B){'use strict';B.poste=B.poste||{};
  // Nappes de diffusion dans les trouées de la canopée. x avant, y haut,
  // z droite ; soleil = vecteur du sol vers l'astre, caméra en mètres.
  // position = entrée de lumière, direction = trajet des photons, largeur
  // = diamètre caractéristique (m), opacite = maximum d'un profil doux.
  const N=14, TAU=2*Math.PI, PX=56, PZ=44;
  // Trouées de tailles et espacements différents ; deux groupes denses,
  // séparés par des zones où les couronnes ne laissent rien passer.
  const TROUEES=[
    [12,-9],[29,3],[41,-15],[17,4],[22,7],[24,2],[33,9],
    [39,13],[36,-2],[37,1],[44,6],[9,16],[47,-5],[50,15]
  ];
  const fini=(v,d)=>Number.isFinite(v)?v:d;
  const borner=(v,a,b)=>Math.max(a,Math.min(b,v));
  function lisse(a,b,v){const t=borner((v-a)/(b-a),0,1);return t*t*(3-2*t);}
  function composante(v,i,d){
    if(v==null)return d;
    const n=v[i]===undefined?v[i===0?'x':i===1?'y':'z']:v[i];
    return fini(n,d);
  }
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 430;
  }
  function hasard(g,i,k){
    let h=g^Math.imul(i+1,0x9e3779b1)^Math.imul(k+1,0x85ebca6b);
    h=Math.imul(h^(h>>>16),0x7feb352d);
    h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967296;
  }
  function proche(v,c,p){return v+p*Math.floor((c-v)/p+.5);}
  function creer(){
    // Une instance par vue (jeu, rétro, capture). Le tampon est emprunté :
    // il reste valide jusqu'au prochain calcul sur cette même instance.
    const nappes=new Array(N);
    for(let i=0;i<N;i++)nappes[i]={position:[0,0,0],direction:[0,-1,0],longueur:0,largeur:0,opacite:0};
    function calculer(o){
      const s=o&&o.soleil, c=o&&o.camera;
      const v=s&&(s.direction||s);
      let sx=composante(v,0,.78),sy=composante(v,1,.32),sz=composante(v,2,.54);
      // Normalisation stable même avec des entrées finies très grandes.
      let m=Math.max(Math.abs(sx),Math.abs(sy),Math.abs(sz));
      if(m===0){sx=.78;sy=.32;sz=.54;m=.78;}
      sx/=m;sy/=m;sz/=m;
      const inv=1/Math.hypot(sx,sy,sz);sx*=inv;sy*=inv;sz*=inv;
      const p=c&&(c.position||c.oeil||c);
      const cx=borner(composante(p,0,0),-1e8,1e8),cz=borner(composante(p,2,0),-1e8,1e8);
      const regard=c&&(c.direction||c.avant);
      let ax=composante(regard,0,1),az=composante(regard,2,0);
      m=Math.hypot(ax,az);
      if(!Number.isFinite(m)||m<1e-8){ax=1;az=0;m=1;}
      const fx=cx+23*(ax/m),fz=cz+23*(az/m);
      const g=graineEntiere(o&&o.graine),t=fini(o&&o.temps,0);
      const jour=lisse(.005,.15,sy)*(1-.48*lisse(.65,1,sy));
      const decalX=4*(hasard(g,0,30)-.5),decalZ=4*(hasard(g,0,31)-.5);
      for(let i=0;i<N;i++){
        const a=nappes[i], r0=hasard(g,i,0),r1=hasard(g,i,1),r2=hasard(g,i,2),r3=hasard(g,i,3);
        const r4=hasard(g,i,4),r5=hasard(g,i,5),r6=hasard(g,i,6),r7=hasard(g,i,7);
        const phase=r5*TAU;
        const souffle=Math.sin(t*(.27+.11*r6)+phase);
        const frisson=Math.sin(t*(.57+.19*r7)+phase*1.71);
        // Le pied reste fixe dans le monde, sauf glissement lent de la trouée.
        // Quand une nappe quitte le voisinage, son alpha tombe à zéro AVANT
        // la remise en place de l'autre côté du domaine (pas de saut visible).
        // Périodes propres à chaque trouée : pas de grille répétée en bloc.
        const px=PX+5.7*r6,pz=PZ+4.3*r7;
        const x=proche(TROUEES[i][0]+decalX+(r0-.5)*3.2,fx,px);
        const z=proche(TROUEES[i][1]+decalZ+(r1-.5)*3.2,fz,pz);
        const bord=(1-lisse(.78,1,Math.abs(x-fx)/(px*.5)))*(1-lisse(.78,1,Math.abs(z-fz)/(pz*.5)));
        const bas=.38+1.35*r2,haut=9+7.5*r3;
        const longueur=Math.min(55,(haut-bas)/Math.max(.005,sy));
        const derive=.13*souffle+.045*frisson;
        a.position[0]=x+sx*longueur+derive*sz;
        a.position[1]=bas+Math.max(0,sy)*longueur;
        a.position[2]=z+sz*longueur-derive*sx;
        a.direction[0]=-sx;a.direction[1]=-sy;a.direction[2]=-sz;
        a.longueur=longueur;
        // Quelques larges nappes diffuses, beaucoup de fentes plus étroites.
        a.largeur=(.32+2.55*r4*r4)*(1+.045*souffle+.022*frisson);
        const intensite=.024+.18*r7*r7*(.60+.40*r4)+.105*r4*r4;
        // Évite le voile trop voyant sur la caméra ; les grandes nappes
        // ressortent dans le sous-bois distant, comme en contre-jour.
        const distance=.18+.82*lisse(7,22,Math.hypot(x-cx,z-cz));
        a.opacite=borner(intensite*jour*bord*distance*(.90+.075*souffle+.025*frisson),0,.24);
      }
      return nappes;
    }
    return {calculer};
  }
  const effet=creer();
  effet.creer=creer;
  B.poste['rayons-soleil-b']=effet;
})(globalThis.BITUME=globalThis.BITUME||{});
