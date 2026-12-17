/* Pont JavaScriptCore. Le générateur et les bornes de la fenêtre sont ceux
   de BITUME. Transfert sans perte du profil de conduite et des consignes de trajectoire. */
(function(B) {
  'use strict';
  const C=B.circuit,F=B.routeSansFinFenetre,S=B.routeSansFinSeance;
  let f;
  globalThis.routeMetal=function(graine){
    if (graine!==undefined) {
      f=F.creer(graine);
    } else {
      // Préparer à l’avance la fenêtre qui sera adoptée à 1 500 m du bord.
      // Le dernier joueur réel, et non le point de visée, protège l’arrière.
      const bascule=f.sOrigine+f.c.longueur-S.REPRISE_DECOR;
      const plan=F.planifier(f,[bascule+600],bascule);
      if(!plan.change) throw Error('Fenêtre sans prolongement');
      const futur=F.construire({...plan,graine:f.graine});
      F.appliquerPrepare(f,futur);
    }
    const c=f.c, n=c.n;
    // La tangente ouverte est unilatérale aux deux bouts. Sur la route
    // continue elle doit rester centrée, même pour le dernier mètre d’une
    // fenêtre. Relire le voisin réel sans toucher au parcours des IA.
    const raccord={...c,cap:c.cap.slice(),pente:c.pente.slice()};
    const voisin=k=>B.routeSansFin.creerTrace(k,k+1,f.graine).points;
    function tangente(i,a,b){
      raccord.cap[i]=Math.atan2(b.z-a.z,b.x-a.x);
      raccord.pente[i]=(b.y-a.y)/(2*c.pas);
    }
    function xyz(i){return {x:c.x[i],y:c.y[i],z:c.z[i]};}
    const precedent=f.k0>0 ? voisin(f.k0-1) : null;
    if(precedent)tangente(0,precedent.at(-2),xyz(1));
    tangente(n-1,xyz(n-2),voisin(f.k1)[1]);
    const points=new Float32Array(10*n);
    for(let i=0;i<n;i++){
      const s=i*c.pas, droit=C.repere(raccord,s).r;
      // Dans creerTrace, le point de jonction appartient au tronçon précédent.
      const bord=i===0&&precedent?precedent.at(-1):null;
      const g=bord?.largeurG??C.largeurA(c,s,-1),d=bord?.largeurD??C.largeurA(c,s,1);
      const p=C.point(c,s,(d-g)*.5);
      const k=i*10;
      points[k]=p[0];points[k+1]=p[1];points[k+2]=p[2];
      points[k+3]=(g+d)*.5/Math.cos(c.devers[i]);
      // À dévers nul la transversale est horizontale. Écarter le résidu
      // d’orthogonalisation de l’ordre de 1e-18 sur une extrémité de tronçon.
      points[k+4]=droit[0];points[k+5]=c.devers[i]===0 ? 0 : droit[1];points[k+6]=droit[2];
      points[k+7]=s;points[k+8]=c.ligne[i];points[k+9]=c.vitesse[i];
    }
    const troncons=c.tronconsThemes.map(t=>({...S.biomeA({cPorteur:c,graine:f.graine},(t.debut+t.fin)*.5),
                                             debut:t.debut,fin:t.fin}));
    // Transporter les tableaux du circuit en double. Les points Float32
    // du dessin ont un axe recentré et ne remplacent pas le profil de jeu.
    // Deux stations devant le joueur pour l'alerte d'autonomie, y compris
    // quand le second box n'est pas encore dans la fenêtre de dessin.
    const stationsMetal=B.routeSansFin.stationsEntre(f.sOrigine,f.sOrigine+c.longueur+8000,f.graine).map(st=>{
      const stands={debut:st.debutAbs-f.sOrigine,fin:st.finAbs-f.sOrigine,
                    garage0:st.garage0-f.sOrigine,garage1:st.garage1-f.sOrigine,
                    cote:st.cote,vitesse:st.vitesse};
      C.preparerStands({...c,stands});
      return stands;
    });
    const stations=stationsMetal.filter(s=>s.debut<c.longueur);
    const infos={...c,stationsMetal}, noms=[];
    delete infos.sourceTrace;
    for(const nom of Object.keys(infos))if(ArrayBuffer.isView(c[nom])){
      if(c[nom].length!==n)throw Error('Colonne de route incompatible '+nom);
      noms.push(nom);
      delete infos[nom];
    }
    const colonnes=new Float64Array(noms.length*n);
    noms.forEach((nom,i)=>colonnes.set(c[nom],i*n));
    const description=JSON.stringify({infos,noms});
    return {points,n,troncons,stations,description,colonnes,origine:f.sOrigine,longueur:c.longueur,
            bascule:c.longueur-S.REPRISE_DECOR,checkpoint:S.PAS_CHECKPOINT};
  };
})(globalThis.BITUME);
